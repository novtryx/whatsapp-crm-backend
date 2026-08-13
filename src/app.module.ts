import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ThrottlerModule } from '@nestjs/throttler';
import { BullModule } from '@nestjs/bullmq';
import { APP_GUARD, APP_INTERCEPTOR, APP_FILTER } from '@nestjs/core';
import { AuthModule } from './modules/auth/auth.module';
import { WorkspacesModule } from './modules/workspaces/workspaces.module';
import { UsersModule } from './modules/users/users.module';
import { LeadsModule } from './modules/leads/leads.module';
import { PropertiesModule } from './modules/properties/properties.module';
import { InspectionsModule } from './modules/inspections/inspections.module';
import { BillingModule } from './modules/billing/billing.module';
import { ConversationsModule } from './modules/conversations/conversations.module';
import { AnalyticsModule } from './modules/analytics/analytics.module';
import { RedisModule } from '@nestjs-modules/ioredis';
import { WhatsAppModule } from './modules/whatsapp/whatsapp.module';


// import { InboxGateway } from './gateway/inbox.gateway';
// import { PresenceService } from './gateway/presence.service';

// Config factories
import databaseConfig from './config/database.config';
import jwtConfig from './config/jwt.config';
import redisConfig from './config/redis.config';
import whatsappConfig from './config/whatsapp.config';
import storageConfig from './config/storage.config'; 
 
// Env validation
import { envValidationSchema } from './config/env.validation';

// Guards
import { JwtAuthGuard } from './common/guards/jwt-auth.guard';
import { RolesGuard } from './common/guards/roles.guard';
import { WorkspaceActiveGuard } from './common/guards/workspace-active.guard';

// Interceptors
import { ResponseInterceptor } from './common/interceptors/response.interceptor';
import { TenantInterceptor } from './common/interceptors/tenant.interceptor';

// Filter
import { AllExceptionsFilter } from './common/filters/http-exception.filter';
import { JwtModule } from '@nestjs/jwt';
import { GatewayModule } from './gateway/gateway.module';



@Module({
  imports: [
    // Config — global, validates .env on boot
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      validationSchema: envValidationSchema,
      validationOptions: { abortEarly: true },
      load: [
        databaseConfig,
        jwtConfig,
        redisConfig,
        whatsappConfig,
        storageConfig,
      ],
    }),

    RedisModule.forRootAsync({
  inject: [ConfigService],
  useFactory: (config: ConfigService) => ({
    type: 'single',
    url: config.get<string>('redis.url'),
  }),
}),

    // Database
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'postgres',
        url: config.get<string>('database.url'),
        ssl:
          config.get<string>('NODE_ENV') === 'production'
            ? { rejectUnauthorized: false }
            : false,
        entities: [__dirname + '/modules/**/*.entity.{ts,js}'],
        migrations: [__dirname + '/database/migrations/*.{ts,js}'],
        synchronize: false,
        logging: config.get<string>('NODE_ENV') === 'development',
        autoLoadEntities: true,
      }),
    }),

    // Rate limiting — 100 requests per 60 seconds globally
    ThrottlerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: () => ({
        throttlers: [{ ttl: 60000, limit: 100 }],
      }),
    }),

    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.get<string>('jwt.accessSecret'),
      }),
    }),

    // Queue — BullMQ backed by Redis
    BullModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        connection: {
          url: config.get<string>('redis.url'),
        },
        defaultJobOptions: {
          attempts: 3,
          backoff: { type: 'exponential', delay: 1000 },
          removeOnComplete: true,
          removeOnFail: false,
        },
      }),
    }),
 
    // featured modules
    AuthModule,
    WorkspacesModule,
    UsersModule,
    LeadsModule,
    PropertiesModule,
    InspectionsModule,
    BillingModule,
    ConversationsModule,
    AnalyticsModule,
WhatsAppModule,
GatewayModule,
  ],

  providers: [
    // Guards — applied to every route globally
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    { provide: APP_GUARD, useClass: WorkspaceActiveGuard },

    // Interceptors
    { provide: APP_INTERCEPTOR, useClass: TenantInterceptor },
    { provide: APP_INTERCEPTOR, useClass: ResponseInterceptor },

    // Exception filter
    { provide: APP_FILTER, useClass: AllExceptionsFilter },

  //   InboxGateway,
  // PresenceService,
  ],
})
export class AppModule {}