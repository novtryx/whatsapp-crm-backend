import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';
import { User } from './user.entity';
import { Invitation } from './invitation.entity';
import { Workspace } from '../workspaces/workspace.entity';

@Module({
  imports: [TypeOrmModule.forFeature([User, Invitation, Workspace])],
  controllers: [UsersController],
  providers: [UsersService],
  exports: [UsersService],
})
export class UsersModule {}