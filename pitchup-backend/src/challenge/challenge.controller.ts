import { Controller, Post, Patch, Param, Get, Delete, UseGuards, Request } from '@nestjs/common';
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

  @UseGuards(JwtAuthGuard)
  @Get('sent')
  findSent(@Request() req) {
    return this.challengeService.findSent(req.user.userId);
  }

  @UseGuards(JwtAuthGuard)
  @Delete(':id')
  withdraw(@Param('id') challengeId: string, @Request() req) {
    return this.challengeService.withdraw(challengeId, req.user.userId);
  }

}