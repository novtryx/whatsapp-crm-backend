import { Module, Global, forwardRef } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { ConfigModule, ConfigService } from '@nestjs/config';

import { InboxGateway } from './inbox.gateway';
import { PresenceService } from './presence.service';

import { ConversationsModule } from '../modules/conversations/conversations.module';

@Global()
@Module({
  imports: [
    forwardRef(() => ConversationsModule),

    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.get<string>('jwt.accessSecret'),
      }),
    }),
  ],

  providers: [
    InboxGateway,
    PresenceService,
  ],

  exports: [
    InboxGateway,
    PresenceService,
  ],
})
export class GatewayModule {}