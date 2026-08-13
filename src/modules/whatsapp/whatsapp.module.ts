import { Module, forwardRef } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { WhatsAppController } from './whatsapp.controller';
import { WhatsAppService } from './whatsapp.service';
import { WhatsAppWebhookService } from './whatsapp-webhook.service';

import { WhatsAppChannel } from './whatsapp-channel.entity';
import { Workspace } from '../workspaces/workspace.entity';
import { Lead } from '../leads/lead.entity';
import { Conversation } from '../conversations/conversation.entity';
import { Message } from '../conversations/message.entity';

import { GatewayModule } from '../../gateway/gateway.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      WhatsAppChannel,
      Workspace,
      Lead,
      Conversation,
      Message,
    ]),

    forwardRef(() => GatewayModule),
  ],

  controllers: [
    WhatsAppController,
  ],

  providers: [
    WhatsAppService,
    WhatsAppWebhookService,
  ],

  exports: [
    WhatsAppService,
  ],
})
export class WhatsAppModule {}