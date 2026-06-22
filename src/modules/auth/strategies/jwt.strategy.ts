import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from '../../users/user.entity';
import { Workspace } from '../../workspaces/workspace.entity';
import { JwtPayload } from '../../../common/decorators/current-user.decorator';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(
    private configService: ConfigService,
    @InjectRepository(User)
    private userRepository: Repository<User>,
    @InjectRepository(Workspace)
    private workspaceRepository: Repository<Workspace>,
  ) {
    super({
        jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
        ignoreExpiration: false,
        secretOrKey: configService.get<string>('jwt.accessSecret')!,
        });
  }

  async validate(payload: JwtPayload) {
  const user = await this.userRepository.findOne({
    where: { id: payload.sub, isActive: true },
  });

  if (!user) {
    throw new UnauthorizedException('User not found or deactivated');
  }

  // User has no workspace yet — still in onboarding
  if (!user.workspaceId) {
    return {
      sub: user.id,
      workspaceId: null,
      role: user.role,
      workspaceActive: false,
      subscriptionStatus: null,
    };
  }

  const workspace = await this.workspaceRepository.findOne({
    where: { id: user.workspaceId },
  });

  if (!workspace) {
    throw new UnauthorizedException('Workspace not found');
  }

  return {
    sub: user.id,
    workspaceId: workspace.id,
    role: user.role,
    workspaceActive: workspace.isActive,
    subscriptionStatus: null,
  };
}
}