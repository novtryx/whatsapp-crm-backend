import {
  Injectable,
  ConflictException,
  UnauthorizedException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource, IsNull } from 'typeorm';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';
import { User } from '../users/user.entity';
import { Workspace } from '../workspaces/workspace.entity';
import { RefreshToken } from './refresh-token.entity';
import { PasswordResetToken } from './password-reset-token.entity';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';
import { v4 as uuidv4 } from 'uuid';

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User)
  private userRepository: Repository<User>,

  @InjectRepository(Workspace)
  private workspaceRepository: Repository<Workspace>,

  @InjectRepository(RefreshToken)
  private refreshTokenRepository: Repository<RefreshToken>,

  @InjectRepository(PasswordResetToken)
  private passwordResetTokenRepository: Repository<PasswordResetToken>,

  @InjectRedis()
  private readonly redis: Redis,

  private jwtService: JwtService,
  private configService: ConfigService,
  private dataSource: DataSource,
  ) {}

  // ── Helpers ────────────────────────────────────────────────────────────

  private generateAccessToken(user: User, workspace?: Workspace) {
    const payload = {
      sub: user.id,
      workspaceId: workspace?.id ?? null,
      role: user.role,
      workspaceActive: workspace?.isActive ?? false,
      subscriptionStatus: null as null,
    };

    const secret = this.configService.get<string>('jwt.accessSecret')!;

    return this.jwtService.sign(payload, { secret });
  }

  private async generateTokens(user: User, workspace?: Workspace) {
    const accessToken = this.generateAccessToken(user, workspace);

    const refreshToken = crypto.randomBytes(64).toString('hex');
    const refreshTokenHash = await bcrypt.hash(refreshToken, 10);

    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 30);

    await this.refreshTokenRepository.save({
      userId: user.id,
      tokenHash: refreshTokenHash,
      expiresAt,
    });

    return { accessToken, refreshToken };
  }
    private resolveRedirectIntent(user: User): string {
  // Invited agent — has a workspace but didn't register themselves
  // They were created by UsersService.acceptInvite()
  // Their workspace exists and is active — send straight to dashboard
  if (user.workspaceId && user.workspace?.isActive && user.role !== 'admin') {
    return 'dashboard';
  }

  // Admin with a fully set up active workspace
  if (user.workspaceId && user.workspace?.isActive) {
    return 'dashboard';
  }

  // Admin with a workspace but not yet active (billing pending)
  if (user.workspaceId && !user.workspace?.isActive) {
    return 'onboarding_billing';
  }

  // No workspace at all
  return 'onboarding_company';
}

  // ── Register ───────────────────────────────────────────────────────────
  // Creates user account only — workspace is created separately in onboarding

  async register(dto: RegisterDto) {
    const existingUser = await this.userRepository.findOne({
      where: { email: dto.email },
    });

    if (existingUser) {
      throw new ConflictException('An account with this email already exists');
    }

    const passwordHash = await bcrypt.hash(dto.password, 12);

    const user = this.userRepository.create({
      name: dto.name,
      email: dto.email,
      passwordHash,
      phone: dto.phone,
      role: 'admin',
      isActive: true,
    });

    const savedUser = await this.userRepository.save(user);

    const tokens = await this.generateTokens(savedUser);

    return {
      user: {
        id: savedUser.id,
        name: savedUser.name,
        email: savedUser.email,
        role: savedUser.role,
      },
      ...tokens,
    };
  }

  // ── Login ──────────────────────────────────────────────────────────────

  async login(dto: LoginDto) {
    const user = await this.userRepository.findOne({
      where: { email: dto.email, isActive: true },
      relations: { workspace: true },
    });

    if (!user) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const passwordMatch = await bcrypt.compare(dto.password, user.passwordHash);

    if (!passwordMatch) {
      throw new UnauthorizedException('Invalid email or password');
    }

    await this.userRepository.update(user.id, {
      lastActiveAt: new Date(),
    });

    const tokens = await this.generateTokens(user, user.workspace ?? undefined);

   return {
  user: {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
  },
  workspace: user.workspace
    ? {
        id: user.workspace.id,
        name: user.workspace.name,
        slug: user.workspace.slug,
        isActive: user.workspace.isActive,
      }
    : null,
  ...tokens,
  redirectIntent: this.resolveRedirectIntent(user),
};
  }

  // ── Refresh Token ──────────────────────────────────────────────────────

  async refreshTokens(token: string) {
    const allTokens = await this.refreshTokenRepository.find({
      where: { revokedAt: IsNull() },
      relations: { user: { workspace: true } },
    });

    let matchedToken: RefreshToken | null = null;

    for (const stored of allTokens) {
      const isMatch = await bcrypt.compare(token, stored.tokenHash);
      if (isMatch) {
        matchedToken = stored;
        break;
      }
    }

    if (!matchedToken) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    if (matchedToken.expiresAt < new Date()) {
      throw new UnauthorizedException('Refresh token expired');
    }

    await this.refreshTokenRepository.update(matchedToken.id, {
      revokedAt: new Date(),
    });

    const user = matchedToken.user;

    return this.generateTokens(user, user.workspace ?? undefined);
  }

  // ── Logout ─────────────────────────────────────────────────────────────

  async logout(token: string) {
    const allTokens = await this.refreshTokenRepository.find({
      where: { revokedAt: IsNull() },
    });

    for (const stored of allTokens) {
      const isMatch = await bcrypt.compare(token, stored.tokenHash);
      if (isMatch) {
        await this.refreshTokenRepository.update(stored.id, {
          revokedAt: new Date(),
        });
        break;
      }
    }

    return { message: 'Logged out successfully' };
  }

  // ── Forgot Password ────────────────────────────────────────────────────

  async forgotPassword(email: string) {
    const user = await this.userRepository.findOne({ where: { email } });

    if (user) {
      const token = crypto.randomBytes(32).toString('hex');
      const tokenHash = await bcrypt.hash(token, 10);

      const expiresAt = new Date();
      expiresAt.setHours(expiresAt.getHours() + 1);

      await this.passwordResetTokenRepository.save({
        userId: user.id,
        tokenHash,
        expiresAt,
      });

      // TODO: send email via NotificationsService in Phase 3
      console.log(`[DEV] Password reset token for ${email}: ${token}`);
    }

    return {
      message:
        'If an account with that email exists, a reset link has been sent',
    };
  }

  // ── Reset Password ─────────────────────────────────────────────────────

  async resetPassword(token: string, newPassword: string) {
    const allTokens = await this.passwordResetTokenRepository.find({
      where: { usedAt: IsNull() },
      relations: { user: true },
    });

    let matchedToken: PasswordResetToken | null = null;

    for (const stored of allTokens) {
      const isMatch = await bcrypt.compare(token, stored.tokenHash);
      if (isMatch) {
        matchedToken = stored;
        break;
      }
    }

    if (!matchedToken) {
      throw new BadRequestException('Invalid or expired reset token');
    }

    if (matchedToken.expiresAt < new Date()) {
      throw new BadRequestException('Reset token has expired');
    }

    const passwordHash = await bcrypt.hash(newPassword, 12);

    await this.userRepository.update(matchedToken.userId, { passwordHash });

    await this.passwordResetTokenRepository.update(matchedToken.id, {
      usedAt: new Date(),
    });

    return { message: 'Password reset successfully' };
  }

  // ── Google OAuth ───────────────────────────────────────────────────────




  async googleAuth(googleUser: {
  googleId: string;
  email: string;
  name: string;
  avatarUrl?: string;
}) {
  let user = await this.userRepository.findOne({
    where: { email: googleUser.email },
    relations: { workspace: true },
  });

  if (user) {
    // Link Google ID if not already linked
    if (!user.googleId) {
      await this.userRepository.update(user.id, {
        googleId: googleUser.googleId,
      });
    }

    await this.userRepository.update(user.id, {
      lastActiveAt: new Date(),
    });

    const tokens = await this.generateTokens(user, user.workspace ?? undefined);

    return {
      ...tokens,
      redirectIntent: this.resolveRedirectIntent(user),
    };
  }

  // New user — account only, workspace created in onboarding
  const newUser = this.userRepository.create({
    name: googleUser.name,
    email: googleUser.email,
    googleId: googleUser.googleId,
    avatarUrl: googleUser.avatarUrl,
    passwordHash: '',
    role: 'admin',
    isActive: true,
  });

  const savedUser = await this.userRepository.save(newUser);
  const tokens = await this.generateTokens(savedUser);

  return {
    ...tokens,
    redirectIntent: 'onboarding_company',
  };
}

  // ── Generate One-Time Google Auth Code ─────────────────────────────────
// Stores tokens in Redis for 60 seconds under a random code.
// The frontend exchanges this code for real tokens via POST /auth/google/exchange.

async generateGoogleAuthCode(payload: {
  accessToken: string;
  refreshToken: string;
  redirectIntent: string;
}): Promise<string> {
  const code = uuidv4().replace(/-/g, '');
  await this.redis.set(
    `google_auth_code:${code}`,
    JSON.stringify(payload),
    'EX',
    60,
  );
  return code;
}

// ── Exchange One-Time Code for Real Tokens ──────────────────────────────

async exchangeGoogleAuthCode(code: string): Promise<{
  accessToken: string;
  refreshToken: string;
  redirectIntent: string;
}> {
  const raw = await this.redis.get(`google_auth_code:${code}`);

  if (!raw) {
    throw new BadRequestException(
      'Invalid or expired code. Please sign in with Google again.',
    );
  }

  await this.redis.del(`google_auth_code:${code}`);

  return JSON.parse(raw);
}
}