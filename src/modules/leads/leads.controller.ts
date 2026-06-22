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
import { LeadsService } from './leads.service';
import { CreateLeadDto } from './dto/create-lead.dto';
import { UpdateLeadDto } from './dto/update-lead.dto';
import { CreateLeadNoteDto } from './dto/create-lead-note.dto';
import { LeadsQueryDto } from './dto/leads-query.dto';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { JwtPayload } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';

@ApiTags('Leads')
@ApiBearerAuth('access-token')
@Controller('leads')
export class LeadsController {
  constructor(private readonly leadsService: LeadsService) {}

  // ── Create Lead ────────────────────────────────────────────────────────

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a new lead' })
  async create(
    @CurrentUser() user: JwtPayload,
    @Body() dto: CreateLeadDto,
  ) {
    return this.leadsService.create(user.workspaceId, dto);
  }

  // ── List Leads ─────────────────────────────────────────────────────────

  @Get()
  @ApiOperation({ summary: 'List all leads with filters and pagination' })
  async findAll(
    @CurrentUser() user: JwtPayload,
    @Query() query: LeadsQueryDto,
  ) {
    return this.leadsService.findAll(user.workspaceId, query);
  }

  // ── Get Single Lead ────────────────────────────────────────────────────

  @Get(':id')
  @ApiOperation({ summary: 'Get a single lead with notes and status history' })
  async findOne(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
  ) {
    return this.leadsService.findOne(user.workspaceId, id);
  }

  // ── Update Lead ────────────────────────────────────────────────────────

  @Patch(':id')
  @ApiOperation({ summary: 'Update lead details' })
  async update(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body() dto: UpdateLeadDto,
  ) {
    return this.leadsService.update(user.workspaceId, id, dto, user.sub);
  }

  // ── Delete Lead ────────────────────────────────────────────────────────

  @Delete(':id')
  @Roles('admin', 'manager')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete a lead' })
  async remove(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
  ) {
    return this.leadsService.remove(user.workspaceId, id);
  }

  // ── Add Note ───────────────────────────────────────────────────────────

  @Post(':id/notes')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Add a note to a lead' })
  async addNote(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body() dto: CreateLeadNoteDto,
  ) {
    return this.leadsService.addNote(user.workspaceId, id, user.sub, dto);
  }

  // ── Assign Agent ───────────────────────────────────────────────────────

  @Patch(':id/assign')
  @Roles('admin', 'manager')
  @ApiOperation({ summary: 'Assign an agent to a lead' })
  async assign(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body('agentId') agentId: string,
  ) {
    return this.leadsService.assign(user.workspaceId, id, agentId);
  }

  // ── Update Status ──────────────────────────────────────────────────────

  @Patch(':id/status')
  @ApiOperation({ summary: 'Move lead to a new pipeline stage' })
  async updateStatus(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body('status') status: string,
  ) {
    return this.leadsService.updateStatus(user.workspaceId, id, status, user.sub);
  }
}