import {
  Controller,
  Get,
  Post,
  Delete,
  Body,
  Param,
  Query,
  Req,
  Res,
  Headers,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiExcludeEndpoint } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { WhatsAppService } from './whatsapp.service';
import { WhatsAppWebhookService } from './whatsapp-webhook.service';
import { ConnectChannelDto } from './dto/connect-channel.dto';
import { EmbeddedSignupDto } from './dto/embedded-signup.dto';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { JwtPayload } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { Public } from '../../common/decorators/public.decorator';

@ApiTags('WhatsApp')
@Controller('whatsapp')
export class WhatsAppController {
  constructor(
    private readonly whatsappService: WhatsAppService,
    private readonly webhookService: WhatsAppWebhookService,
  ) {}

  // ── List Channels ──────────────────────────────────────────────────────

  @Get('channels')
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'List connected WhatsApp channels' })
  async findAll(@CurrentUser() user: JwtPayload) {
    return this.whatsappService.findAll(user.workspaceId);
  }

  // ── Connect Channel (Manual Form) ──────────────────────────────────────

  @Post('channels')
  @Roles('admin')
  @HttpCode(HttpStatus.CREATED)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Connect a WhatsApp channel manually using Meta credentials' })
  async connect(
    @CurrentUser() user: JwtPayload,
    @Body() dto: ConnectChannelDto,
  ) {
    return this.whatsappService.connect(user.workspaceId, dto);
  }

  // ── Connect via Embedded Signup ────────────────────────────────────────

  @Post('channels/embedded-signup')
  @Roles('admin')
  @HttpCode(HttpStatus.CREATED)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Connect WhatsApp channel via Facebook Embedded Signup popup' })
  async connectViaEmbeddedSignup(
    @CurrentUser() user: JwtPayload,
    @Body() dto: EmbeddedSignupDto,
  ) {
    return this.whatsappService.connectViaEmbeddedSignup(
      user.workspaceId,
      dto.code,
    );
  }

  // ── Refresh Token ──────────────────────────────────────────────────────

  @Post('channels/:id/refresh-token')
  @Roles('admin')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Refresh WhatsApp channel access token before it expires' })
  async refreshToken(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
  ) {
    return this.whatsappService.refreshToken(id, user.workspaceId);
  }

  // ── Disconnect Channel ──────────────────────────────────────────────────

  @Delete('channels/:id')
  @Roles('admin')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Disconnect a WhatsApp channel' })
  async disconnect(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
  ) {
    return this.whatsappService.disconnect(user.workspaceId, id);
  }

  // ── Webhook Verification (GET — Meta requirement) ───────────────────────

  @Public()
  @Get('webhook')
  @ApiExcludeEndpoint()
  async verifyWebhook(
    @Query('hub.mode') mode: string,
    @Query('hub.verify_token') token: string,
    @Query('hub.challenge') challenge: string,
    @Res() res: Response,
  ) {
    const isValid = this.whatsappService.verifyWebhookSubscription(mode, token);
    if (isValid) {
      res.status(200).send(challenge);
    } else {
      res.status(403).send('Forbidden');
    }
  }

  // ── Webhook Receiver (POST) ─────────────────────────────────────────────

  @Public()
  @Post('webhook')
  @HttpCode(HttpStatus.OK)
  @ApiExcludeEndpoint()
  async receiveWebhook(
    @Req() req: Request,
    @Headers('x-hub-signature-256') signature: string,
    @Body() body: any,
  ) {
    const rawBody = (req as any).rawBody?.toString('utf8') ?? '';
    const isValid = this.whatsappService.verifyWebhookSignature(rawBody, signature);

    if (!isValid) {
      return { received: false, error: 'Invalid signature' };
    }

    await this.webhookService.processWebhook(body);
    return { received: true };
  }
}