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
import { PropertiesService } from './properties.service';
import { CreatePropertyDto } from './dto/create-property.dto';
import { UpdatePropertyDto } from './dto/update-property.dto';
import { PropertiesQueryDto } from './dto/properties-query.dto';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { JwtPayload } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';

@ApiTags('Properties')
@ApiBearerAuth('access-token')
@Controller('properties')
export class PropertiesController {
  constructor(private readonly propertiesService: PropertiesService) {}

  // ── Create Property ────────────────────────────────────────────────────

  @Post()
  @Roles('admin', 'manager')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a new property listing' })
  async create(
    @CurrentUser() user: JwtPayload,
    @Body() dto: CreatePropertyDto,
  ) {
    return this.propertiesService.create(user.workspaceId, dto);
  }

  // ── List Properties ────────────────────────────────────────────────────

  @Get()
  @ApiOperation({ summary: 'List all properties with filters and pagination' })
  async findAll(
    @CurrentUser() user: JwtPayload,
    @Query() query: PropertiesQueryDto,
  ) {
    return this.propertiesService.findAll(user.workspaceId, query);
  }

  // ── Get Single Property ────────────────────────────────────────────────

  @Get(':id')
  @ApiOperation({ summary: 'Get a single property' })
  async findOne(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
  ) {
    return this.propertiesService.findOne(user.workspaceId, id);
  }

  // ── Update Property ────────────────────────────────────────────────────

  @Patch(':id')
  @Roles('admin', 'manager')
  @ApiOperation({ summary: 'Update a property listing' })
  async update(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body() dto: UpdatePropertyDto,
  ) {
    return this.propertiesService.update(user.workspaceId, id, dto);
  }

  // ── Delete Property ────────────────────────────────────────────────────

  @Delete(':id')
  @Roles('admin', 'manager')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete a property listing' })
  async remove(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
  ) {
    return this.propertiesService.remove(user.workspaceId, id);
  }

  // ── Add Images ─────────────────────────────────────────────────────────

  @Post(':id/images')
  @Roles('admin', 'manager')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Add image URLs to a property' })
  async addImages(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body('imageUrls') imageUrls: string[],
  ) {
    return this.propertiesService.addImages(user.workspaceId, id, imageUrls);
  }

  // ── Remove Image ───────────────────────────────────────────────────────

  @Delete(':id/images')
  @Roles('admin', 'manager')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Remove an image URL from a property' })
  async removeImage(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body('imageUrl') imageUrl: string,
  ) {
    return this.propertiesService.removeImage(user.workspaceId, id, imageUrl);
  }
}