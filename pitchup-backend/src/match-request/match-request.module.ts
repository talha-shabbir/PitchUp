import { Module } from '@nestjs/common';
import { MatchRequestController } from './match-request.controller';
import { MatchRequestService } from './match-request.service';
import { PrismaModule } from '../prisma/prisma.module';
import { NotificationModule } from '../notification/notification.module';

@Module({
  imports: [PrismaModule, NotificationModule],
  controllers: [MatchRequestController],
  providers: [MatchRequestService],
})
export class MatchRequestModule {}
