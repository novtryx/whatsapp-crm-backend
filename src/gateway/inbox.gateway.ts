import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayConnection,
  OnGatewayDisconnect,
  ConnectedSocket,
  MessageBody,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { Logger, UnauthorizedException, Inject, forwardRef } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { PresenceService } from './presence.service';
import { ConversationsService } from '../modules/conversations/conversations.service';

interface AuthenticatedSocket extends Socket {
  data: {
    userId: string;
    workspaceId: string;
    role: string;
  };
}

@WebSocketGateway({
  namespace: '/inbox',
  cors: {
    origin: process.env.FRONTEND_URL ?? 'http://localhost:3001',
    credentials: true,
  },
})
export class InboxGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server!: Server;

  private readonly logger = new Logger(InboxGateway.name);

  constructor(
    private jwtService: JwtService,
    private configService: ConfigService,
    private presenceService: PresenceService,

    @Inject(forwardRef(() => ConversationsService))
    private conversationsService: ConversationsService,
  ) {}

  // ── Connection Lifecycle ──────────────────────────────────────────────

  async handleConnection(client: AuthenticatedSocket) {
    try {
      const token = client.handshake.auth?.token;

      if (!token) {
        throw new UnauthorizedException('No token provided');
      }

      const secret = this.configService.get<string>('jwt.accessSecret');
      const payload = this.jwtService.verify(token, { secret });

      if (!payload.workspaceId) {
        throw new UnauthorizedException('No workspace associated with user');
      }

      client.data.userId = payload.sub;
      client.data.workspaceId = payload.workspaceId;
      client.data.role = payload.role;

      // Join workspace room — all broadcasts scoped to this room
      client.join(`workspace:${payload.workspaceId}`);

      // Mark agent online and notify the workspace
      await this.presenceService.setOnline(payload.sub);

      this.server
        .to(`workspace:${payload.workspaceId}`)
        .emit('agent:presence', { agentId: payload.sub, isOnline: true });

      this.logger.log(`Client connected: ${payload.sub} (workspace ${payload.workspaceId})`);
    } catch (error) {
      this.logger.warn(`Connection rejected: ${(error as Error).message}`);
      client.disconnect();
    }
  }

  async handleDisconnect(client: AuthenticatedSocket) {
    const { userId, workspaceId } = client.data ?? {};

    if (!userId || !workspaceId) return;

    await this.presenceService.setOffline(userId);

    this.server
      .to(`workspace:${workspaceId}`)
      .emit('agent:presence', { agentId: userId, isOnline: false });

    this.logger.log(`Client disconnected: ${userId}`);
  }

  // ── Client → Server: Send Message ─────────────────────────────────────

 @SubscribeMessage('message:send')
  async handleMessageSend(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() payload: { conversationId: string; body: string },
  ) {
    try {
      const { userId, workspaceId } = client.data;

      // ConversationsService.sendMessage() dispatches to the WhatsApp Cloud
      // API and broadcasts 'message:new' / 'conversation:updated' itself —
      // no need to emit again here (that would double the message in the UI).
      const message = await this.conversationsService.sendMessage(
        workspaceId,
        payload.conversationId,
        userId,
        { body: payload.body, type: 'text' },
      );

      return { messageId: message.id, status: message.status };
    } catch (error) {
      this.logger.error(`message:send failed: ${(error as Error).message}`);
      return { error: (error as Error).message };
    }
  }
  // ── Client → Server: Mark Conversation Read ────────────────────────────

  @SubscribeMessage('conversation:read')
  async handleConversationRead(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() payload: { conversationId: string },
  ) {
    try {
      const { workspaceId } = client.data;

      await this.conversationsService.markAsRead(
        workspaceId,
        payload.conversationId,
      );

      this.server.to(`workspace:${workspaceId}`).emit('conversation:updated', {
        conversationId: payload.conversationId,
        unreadCount: 0,
      });

      return { success: true };
    } catch (error) {
      this.logger.error(`conversation:read failed: ${(error as Error).message}`);
      return { error: (error as Error).message };
    }
  }

  // ── Heartbeat (called periodically by client to keep presence alive) ──

  @SubscribeMessage('heartbeat')
  async handleHeartbeat(@ConnectedSocket() client: AuthenticatedSocket) {
    const { userId } = client.data ?? {};
    if (userId) {
      await this.presenceService.heartbeat(userId);
    }
  }

  // ── Server-Side Emit Helpers ────────────────────────────────────────────
  // Called by other services (e.g. WhatsApp webhook handler) to push events.

  emitNewConversation(workspaceId: string, conversation: any) {
    this.server
      .to(`workspace:${workspaceId}`)
      .emit('conversation:new', conversation);
  }

  emitNewMessage(workspaceId: string, conversationId: string, message: any) {
    this.server
      .to(`workspace:${workspaceId}`)
      .emit('message:new', { conversationId, message });
  }

  emitMessageStatus(
    workspaceId: string,
    conversationId: string,
    messageId: string,
    status: string,
  ) {
    this.server
      .to(`workspace:${workspaceId}`)
      .emit('message:status', { conversationId, messageId, status });
  }

  emitConversationUpdated(workspaceId: string, conversation: any) {
    this.server
      .to(`workspace:${workspaceId}`)
      .emit('conversation:updated', conversation);
  }
}