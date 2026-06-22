import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Query,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { ConversationsService } from './conversations.service';
import { SendMessageDto } from './dto/send-message.dto';
import { ConversationsQueryDto } from './dto/conversations-query.dto';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { JwtPayload } from '../../common/decorators/current-user.decorator';

@ApiTags('Conversations')
@ApiBearerAuth('access-token')
@Controller('conversations')
export class ConversationsController {
  constructor(private readonly conversationsService: ConversationsService) {}

  // ── List Conversations (Inbox) ─────────────────────────────────────────

  @Get()
  @ApiOperation({ summary: 'List conversations for the inbox, filtered by group' })
  async findAll(
    @CurrentUser() user: JwtPayload,
    @Query() query: ConversationsQueryDto,
  ) {
    return this.conversationsService.findAll(user.workspaceId, user.sub, query);
  }

  // ── Get Single Conversation ────────────────────────────────────────────

  @Get(':id')
  @ApiOperation({ summary: 'Get a single conversation with full message history' })
  async findOne(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
  ) {
    return this.conversationsService.findOne(user.workspaceId, id);
  }

  // ── Get Paginated Messages ─────────────────────────────────────────────

  @Get(':id/messages')
  @ApiOperation({ summary: 'Get paginated message history for a conversation' })
  async getMessages(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Query() pagination: PaginationDto,
  ) {
    return this.conversationsService.getMessages(user.workspaceId, id, pagination);
  }

  // ── Send Outbound Message ──────────────────────────────────────────────

  @Post(':id/messages')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Send an outbound message via WhatsApp' })
  async sendMessage(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body() dto: SendMessageDto,
  ) {
    return this.conversationsService.sendMessage(
      user.workspaceId,
      id,
      user.sub,
      dto,
    );
  }

  // ── Assign Agent ───────────────────────────────────────────────────────

  @Patch(':id/assign')
  @ApiOperation({ summary: 'Assign an agent to a conversation' })
  async assign(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body('agentId') agentId: string,
  ) {
    return this.conversationsService.assign(user.workspaceId, id, agentId);
  }

  // ── Update Status ──────────────────────────────────────────────────────

  @Patch(':id/status')
  @ApiOperation({ summary: 'Mark conversation as resolved or pending' })
  async updateStatus(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body('status') status: string,
  ) {
    return this.conversationsService.updateStatus(user.workspaceId, id, status);
  }

  // ── Mark as Read ───────────────────────────────────────────────────────

  @Patch(':id/read')
  @ApiOperation({ summary: 'Mark conversation as read, resets unread count' })
  async markAsRead(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
  ) {
    return this.conversationsService.markAsRead(user.workspaceId, id);
  }
}