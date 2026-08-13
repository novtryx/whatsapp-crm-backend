import { Module, forwardRef } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { ConversationsController } from './conversations.controller';
import { ConversationsService } from './conversations.service';

import { Conversation } from './conversation.entity';
import { Message } from './message.entity';

import { WhatsAppModule } from '../whatsapp/whatsapp.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Conversation,
      Message,
    ]),

    forwardRef(() => WhatsAppModule),
  ],

  controllers: [
    ConversationsController,
  ],

  providers: [
    ConversationsService,
  ],

  exports: [
    ConversationsService,
  ],
})
export class ConversationsModule {}