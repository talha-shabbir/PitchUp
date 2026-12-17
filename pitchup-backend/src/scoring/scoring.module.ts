import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { NotificationModule } from '../notification/notification.module';
import { ScoringController } from './scoring.controller';
import { ScoringService } from './scoring.service';

@Module({
  imports: [PrismaModule, NotificationModule],
  controllers: [ScoringController],
  providers: [ScoringService],
})
export class ScoringModule {}
