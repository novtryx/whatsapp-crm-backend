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
import { InspectionsService } from './inspections.service';
import { CreateInspectionDto } from './dto/create-inspection.dto';
import { UpdateInspectionDto } from './dto/update-inspection.dto';
import { InspectionsQueryDto } from './dto/inspections-query.dto';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { JwtPayload } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';

@ApiTags('Inspections')
@ApiBearerAuth('access-token')
@Controller('inspections')
export class InspectionsController {
  constructor(private readonly inspectionsService: InspectionsService) {}

  // ── Create Inspection ──────────────────────────────────────────────────

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Schedule a new inspection' })
  async create(
    @CurrentUser() user: JwtPayload,
    @Body() dto: CreateInspectionDto,
  ) {
    return this.inspectionsService.create(user.workspaceId, dto);
  }

  // ── List Inspections ───────────────────────────────────────────────────

  @Get()
  @ApiOperation({ summary: 'List all inspections with filters and pagination' })
  async findAll(
    @CurrentUser() user: JwtPayload,
    @Query() query: InspectionsQueryDto,
  ) {
    return this.inspectionsService.findAll(user.workspaceId, query);
  }

  // ── Get Single Inspection ──────────────────────────────────────────────

  @Get(':id')
  @ApiOperation({ summary: 'Get a single inspection' })
  async findOne(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
  ) {
    return this.inspectionsService.findOne(user.workspaceId, id);
  }

  // ── Update Inspection ──────────────────────────────────────────────────

  @Patch(':id')
  @ApiOperation({ summary: 'Reschedule or update inspection status' })
  async update(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body() dto: UpdateInspectionDto,
  ) {
    return this.inspectionsService.update(user.workspaceId, id, dto);
  }

  // ── Cancel Inspection ───────────────────────────────────────────────────

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Cancel an inspection' })
  async remove(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
  ) {
    return this.inspectionsService.remove(user.workspaceId, id);
  }
}