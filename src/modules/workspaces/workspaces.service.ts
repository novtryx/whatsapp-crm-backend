import {
  Injectable,
  ConflictException,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Workspace } from './workspace.entity';
import { User } from '../users/user.entity';
import { CreateWorkspaceDto } from './dto/create-workspace.dto';
import { UpdateWorkspaceDto } from './dto/update-workspace.dto';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class WorkspacesService {
  constructor(
    @InjectRepository(Workspace)
  private workspaceRepository: Repository<Workspace>,

  @InjectRepository(User)
  private userRepository: Repository<User>,

  private jwtService: JwtService,
  private configService: ConfigService,
  ) {}

  // ── Helpers ────────────────────────────────────────────────────────────

  private generateSlug(name: string): string {
    return name
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9\s-]/g, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .substring(0, 100);
  }

  private async ensureUniqueSlug(base: string): Promise<string> {
    let slug = base;
    let count = 0;
    while (await this.workspaceRepository.findOne({ where: { slug } })) {
      count++;
      slug = `${base}-${count}`;
    }
    return slug;
  }

  private generateAccessToken(user: User, workspace: Workspace): string {
  const payload = {
    sub: user.id,
    workspaceId: workspace.id,
    role: user.role,
    workspaceActive: workspace.isActive,
    subscriptionStatus: null as null,
  };

  const secret = this.configService.get<string>('jwt.accessSecret')!;

  return this.jwtService.sign(payload, { secret });
}

  // ── Create Workspace ───────────────────────────────────────────────────

  async create(userId: string, dto: CreateWorkspaceDto) {
  const user = await this.userRepository.findOne({
    where: { id: userId },
  });

  if (!user) {
    throw new NotFoundException('User not found');
  }

  if (user.workspaceId) {
    throw new BadRequestException('You already have a workspace');
  }

  const slug = await this.ensureUniqueSlug(this.generateSlug(dto.name));

  const workspace = this.workspaceRepository.create({
  name: dto.name,
  slug,
  region: dto.region,
  operationalBase: dto.operationalBase,
  timezone: dto.timezone ?? 'Africa/Lagos',
  isActive: true,
  plan: 'starter',
  seatsTotal: 2,
  channelsTotal: 1,
  trialEndsAt: (() => {
    const d = new Date();
    d.setDate(d.getDate() + 14);
    return d;
  })(),
});

  const savedWorkspace = await this.workspaceRepository.save(workspace);

  await this.userRepository.update(userId, {
    workspaceId: savedWorkspace.id,
  });

  // Generate new access token with workspaceId included
  const accessToken = this.generateAccessToken(user, savedWorkspace);

  return {
    workspace: savedWorkspace,
    accessToken,
  };
}

  // ── Get Current Workspace ──────────────────────────────────────────────

  async findOne(workspaceId: string): Promise<Workspace> {
    const workspace = await this.workspaceRepository.findOne({
      where: { id: workspaceId },
    });

    if (!workspace) {
      throw new NotFoundException('Workspace not found');
    }

    return workspace;
  }

  // ── Update Workspace ───────────────────────────────────────────────────

  async update(
    workspaceId: string,
    dto: UpdateWorkspaceDto,
  ): Promise<Workspace> {
    const workspace = await this.findOne(workspaceId);

    // If name is changing, regenerate slug
    if (dto.name && dto.name !== workspace.name) {
      const slug = await this.ensureUniqueSlug(this.generateSlug(dto.name));
      await this.workspaceRepository.update(workspaceId, { ...dto, slug });
    } else {
      await this.workspaceRepository.update(workspaceId, dto);
    }

    return this.findOne(workspaceId);
  }

  // ── Onboarding Status ──────────────────────────────────────────────────

  async getOnboardingStatus(userId: string, workspaceId: string | null) {
    const user = await this.userRepository.findOne({
      where: { id: userId },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    // Step 1 — workspace created
    const hasWorkspace = !!workspaceId;

    if (!hasWorkspace) {
      return {
        currentStep: 1,
        steps: {
          company: false,
          whatsapp: false,
          team: false,
          billing: false,
        },
        isComplete: false,
      };
    }

    const workspace = await this.workspaceRepository.findOne({
      where: { id: workspaceId },
    });

    if (!workspace) {
      throw new NotFoundException('Workspace not found');
    }

    // Step 2 — WhatsApp channel connected (checked in Phase 2)
    const hasWhatsApp = false; // populated when WhatsApp module is built

    // Step 3 — team has more than 1 member (checked in Phase 2)
    const hasTeam = false; // populated when Users module is built

    // Step 4 — workspace is active (billing complete)
    const hasBilling = workspace.isActive;

    const steps = {
      company: hasWorkspace,
      whatsapp: hasWhatsApp,
      team: hasTeam,
      billing: hasBilling,
    };

    const currentStep = !hasWorkspace
      ? 1
      : !hasWhatsApp
        ? 2
        : !hasTeam
          ? 3
          : !hasBilling
            ? 4
            : 4;

    return {
      currentStep,
      steps,
      isComplete: hasBilling,
    };
  }
}