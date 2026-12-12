import { Controller, Get, Param, Request, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AuthenticatedUser } from '../auth/types/authenticated-user';
import { StatsService } from './stats.service';

@UseGuards(JwtAuthGuard)
@Controller('stats')
export class StatsController {
  constructor(private stats: StatsService) {}

  @Get('me')
  me(@Request() req: { user: AuthenticatedUser }) {
    return this.stats.player(req.user.userId);
  }

  @Get('player/:userId')
  player(@Param('userId') userId: string) {
    return this.stats.player(userId);
  }

  @Get('team/:teamId')
  team(@Param('teamId') teamId: string) {
    return this.stats.team(teamId);
  }
}
