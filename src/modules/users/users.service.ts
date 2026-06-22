import {
  Injectable,
  NotFoundException,
  ConflictException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';
import { User } from './user.entity';
import { Invitation } from './invitation.entity';
import { Workspace } from '../workspaces/workspace.entity';
import { InviteUserDto } from './dto/invite-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { AcceptInviteDto } from './dto/accept-invite.dto';
import { PaginationDto, paginate } from '../../common/dto/pagination.dto';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private userRepository: Repository<User>,

    @InjectRepository(Invitation)
    private invitationRepository: Repository<Invitation>,

    @InjectRepository(Workspace)
    private workspaceRepository: Repository<Workspace>,
  ) {}

  // ── List Users ─────────────────────────────────────────────────────────

  async findAll(workspaceId: string, pagination: PaginationDto) {
    const [items, total] = await this.userRepository.findAndCount({
      where: { workspaceId, isActive: true },
      order: { createdAt: 'DESC' },
      take: pagination.limit,
      skip: pagination.skip,
    });

    return paginate(items, total, pagination);
  }

  // ── Get Single User ────────────────────────────────────────────────────

  async findOne(workspaceId: string, userId: string) {
    const user = await this.userRepository.findOne({
      where: { id: userId, workspaceId },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return user;
  }

  // ── Update User ────────────────────────────────────────────────────────

  async update(workspaceId: string, userId: string, dto: UpdateUserDto) {
    const user = await this.findOne(workspaceId, userId);

    await this.userRepository.update(user.id, dto);

    return this.findOne(workspaceId, userId);
  }

  // ── Deactivate User ────────────────────────────────────────────────────

  async deactivate(workspaceId: string, userId: string, requesterId: string) {
    if (userId === requesterId) {
      throw new ForbiddenException('You cannot deactivate your own account');
    }

    const user = await this.findOne(workspaceId, userId);

    await this.userRepository.update(user.id, { isActive: false });

    return { message: 'User deactivated successfully' };
  }

  // ── Invite User ────────────────────────────────────────────────────────

  async invite(workspaceId: string, invitedById: string, dto: InviteUserDto) {
    // Check seat limit
    const workspace = await this.workspaceRepository.findOne({
      where: { id: workspaceId },
    });

    if (!workspace) {
      throw new NotFoundException('Workspace not found');
    }

    const activeUserCount = await this.userRepository.count({
      where: { workspaceId, isActive: true },
    });

    if (activeUserCount >= workspace.seatsTotal) {
      throw new ForbiddenException(
        `Seat limit reached. Your plan allows ${workspace.seatsTotal} seats.`,
      );
    }

    // Check if user already exists in workspace
    const existingUser = await this.userRepository.findOne({
      where: { email: dto.email, workspaceId },
    });

    if (existingUser) {
      throw new ConflictException('User already exists in this workspace');
    }

    // Check if invitation already sent
   const existingInvite = await this.invitationRepository.findOne({
  where: { email: dto.email, workspaceId, acceptedAt: IsNull() },
});

    if (existingInvite && existingInvite.expiresAt > new Date()) {
      throw new ConflictException(
        'An active invitation has already been sent to this email',
      );
    }

    const token = crypto.randomBytes(32).toString('hex');
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7); // 7 days

    const invitation = this.invitationRepository.create({
      workspaceId,
      invitedById,
      email: dto.email,
      role: dto.role,
      token,
      expiresAt,
    });

    await this.invitationRepository.save(invitation);

    // TODO: send invitation email via NotificationsService in Phase 3
    console.log(
      `[DEV] Invitation link for ${dto.email}: /auth/invite/accept/${token}`,
    );

    return {
      message: `Invitation sent to ${dto.email}`,
      token, // remove this in production — for dev testing only
    };
  }

  // ── Accept Invite ──────────────────────────────────────────────────────

  async acceptInvite(token: string, dto: AcceptInviteDto) {
    const invitation = await this.invitationRepository.findOne({
      where: { token },
      relations: { workspace: true },
    });

    if (!invitation) {
      throw new NotFoundException('Invitation not found');
    }

    if (invitation.acceptedAt) {
      throw new BadRequestException('Invitation has already been accepted');
    }

    if (invitation.expiresAt < new Date()) {
      throw new BadRequestException('Invitation has expired');
    }

    // Check if email already has an account
    const existingUser = await this.userRepository.findOne({
      where: { email: invitation.email },
    });

    if (existingUser) {
      // Link existing user to workspace
      await this.userRepository.update(existingUser.id, {
        workspaceId: invitation.workspaceId,
        role: invitation.role,
      });
    } else {
      // Create new user
      const passwordHash = await bcrypt.hash(dto.password, 12);

      const user = this.userRepository.create({
        workspaceId: invitation.workspaceId,
        name: dto.name,
        email: invitation.email,
        passwordHash,
        role: invitation.role,
        isActive: true,
      });

      await this.userRepository.save(user);
    }

    // Mark invitation as accepted
    await this.invitationRepository.update(invitation.id, {
      acceptedAt: new Date(),
    });

    return { message: 'Invitation accepted. You can now log in.' };
  }
}