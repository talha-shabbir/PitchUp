import { Module } from '@nestjs/common';
import { MatchRequestController } from './match-request.controller';
import { MatchRequestService } from './match-request.service';

@Module({
  controllers: [MatchRequestController],
  providers: [MatchRequestService],
})
export class MatchRequestModule {}
