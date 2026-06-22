import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { WorkspacesService } from './workspaces.service';
import { CreateWorkspaceDto } from './dto/create-workspace.dto';
import { UpdateWorkspaceDto } from './dto/update-workspace.dto';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { JwtPayload } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';

@ApiTags('Workspace')
@ApiBearerAuth('access-token')
@Controller('workspace')
export class WorkspacesController {
  constructor(private readonly workspacesService: WorkspacesService) {}

  // ── Create Workspace ───────────────────────────────────────────────────

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @Roles('admin')
  @ApiOperation({ summary: 'Create workspace — onboarding step 1' })
  async create(
    @CurrentUser() user: JwtPayload,
    @Body() dto: CreateWorkspaceDto,
  ) {
    return this.workspacesService.create(user.sub, dto);
  }

  // ── Get Current Workspace ──────────────────────────────────────────────

  @Get()
  @ApiOperation({ summary: 'Get current workspace details' })
  async findOne(@CurrentUser() user: JwtPayload) {
    return this.workspacesService.findOne(user.workspaceId);
  }

  // ── Update Workspace ───────────────────────────────────────────────────

  @Patch()
  @Roles('admin')
  @ApiOperation({ summary: 'Update workspace details' })
  async update(
    @CurrentUser() user: JwtPayload,
    @Body() dto: UpdateWorkspaceDto,
  ) {
    return this.workspacesService.update(user.workspaceId, dto);
  }

  // ── Onboarding Status ──────────────────────────────────────────────────

  @Get('onboarding-status')
  @ApiOperation({ summary: 'Get onboarding completion status' })
  async onboardingStatus(@CurrentUser() user: JwtPayload) {
    return this.workspacesService.getOnboardingStatus(
      user.sub,
      user.workspaceId,
    );
  }
}