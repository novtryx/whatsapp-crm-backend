import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { UsersService } from './users.service';
import { InviteUserDto } from './dto/invite-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { AcceptInviteDto } from './dto/accept-invite.dto';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { JwtPayload } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { Public } from '../../common/decorators/public.decorator';

@ApiTags('Users')
@ApiBearerAuth('access-token')
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  // ── List Users ─────────────────────────────────────────────────────────

  @Get()
  @ApiOperation({ summary: 'List all workspace members' })
  async findAll(
    @CurrentUser() user: JwtPayload,
    @Query() pagination: PaginationDto,
  ) {
    return this.usersService.findAll(user.workspaceId, pagination);
  }

  // ── Get Single User ────────────────────────────────────────────────────

  @Get(':id')
  @ApiOperation({ summary: 'Get a single workspace member' })
  async findOne(@CurrentUser() user: JwtPayload, @Param('id') id: string) {
    return this.usersService.findOne(user.workspaceId, id);
  }

  // ── Update User ────────────────────────────────────────────────────────

  @Patch(':id')
  @Roles('admin', 'manager')
  @ApiOperation({ summary: 'Update user role or name' })
  async update(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body() dto: UpdateUserDto,
  ) {
    return this.usersService.update(user.workspaceId, id, dto);
  }

  // ── Deactivate User ────────────────────────────────────────────────────

  @Delete(':id')
  @Roles('admin')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Deactivate a workspace member' })
  async deactivate(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
  ) {
    return this.usersService.deactivate(user.workspaceId, id, user.sub);
  }

  // ── Invite User ────────────────────────────────────────────────────────

  @Post('invite')
  @Roles('admin', 'manager')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Invite a new agent or manager' })
  async invite(
    @CurrentUser() user: JwtPayload,
    @Body() dto: InviteUserDto,
  ) {
    return this.usersService.invite(user.workspaceId, user.sub, dto);
  }

  // ── Accept Invite ──────────────────────────────────────────────────────

  @Public()
  @Post('invite/accept/:token')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Accept a workspace invitation' })
  async acceptInvite(
    @Param('token') token: string,
    @Body() dto: AcceptInviteDto,
  ) {
    return this.usersService.acceptInvite(token, dto);
  }
}