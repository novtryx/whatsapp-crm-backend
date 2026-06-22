import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AnalyticsController } from './analytics.controller';
import { AnalyticsService } from './analytics.service';
import { Lead } from '../leads/lead.entity';
import { Property } from '../properties/property.entity';
import { User } from '../users/user.entity';
import { Message } from '../conversations/message.entity';
import { Conversation } from '../conversations/conversation.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([Lead, Property, User, Message, Conversation]),
  ],
  controllers: [AnalyticsController],
  providers: [AnalyticsService],
  exports: [AnalyticsService],
})
export class AnalyticsModule {}