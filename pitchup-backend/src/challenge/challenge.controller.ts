import { Controller, Post, Param, UseGuards, Request } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { ChallengeService } from './challenge.service';

@Controller('challenge')
export class ChallengeController {
  constructor(private challengeService: ChallengeService) {}

  @UseGuards(JwtAuthGuard)
  @Post(':matchRequestId/:challengingTeamId')
  create(
    @Param('matchRequestId') matchRequestId: string,
    @Param('challengingTeamId') challengingTeamId: string,
    @Request() req,
  ) {
    return this.challengeService.create(
      matchRequestId,
      challengingTeamId,
      req.user.userId,
    );
  }
}