import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { LeadsController } from './leads.controller';
import { LeadsService } from './leads.service';
import { Lead } from './lead.entity';
import { LeadNote } from './lead-note.entity';
import { LeadStatusHistory } from './lead-status-history.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([Lead, LeadNote, LeadStatusHistory]),
  ],
  controllers: [LeadsController],
  providers: [LeadsService],
  exports: [LeadsService],
})
export class LeadsModule {}