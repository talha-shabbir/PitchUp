import { Controller, Post, Patch, Param, Get, UseGuards, Request } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { ChallengeService } from './challenge.service';

@Controller('challenge')
export class ChallengeController {
  constructor(private challengeService: ChallengeService) { }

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

  @UseGuards(JwtAuthGuard)
  @Patch(':id/accept')
  accept(@Param('id') challengeId: string, @Request() req) {
    return this.challengeService.accept(challengeId, req.user.userId);
  }

  @UseGuards(JwtAuthGuard)
  @Patch(':id/reject')
  reject(@Param('id') challengeId: string, @Request() req) {
    return this.challengeService.reject(challengeId, req.user.userId);
  }

  @UseGuards(JwtAuthGuard)
  @Get('incoming')
  findIncoming(@Request() req) {
    return this.challengeService.findIncoming(req.user.userId);
  }

}