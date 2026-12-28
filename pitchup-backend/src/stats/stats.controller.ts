import {
  Controller,
  Get,
  Param,
  Query,
  Request,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AuthenticatedUser } from '../auth/types/authenticated-user';
import { LeaderboardDto } from './dto/leaderboard.dto';
import { LeaderboardService } from './leaderboard.service';
import { StatsService } from './stats.service';

@UseGuards(JwtAuthGuard)
@Controller('stats')
export class StatsController {
  constructor(
    private stats: StatsService,
    private leaderboards: LeaderboardService,
  ) {}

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

  /** Top batters, bowlers or teams of a city, plus where the user stands. */
  @Get('leaderboard')
  leaderboard(
    @Request() req: { user: AuthenticatedUser },
    @Query() query: LeaderboardDto,
  ) {
    return this.leaderboards.get(req.user.userId, query);
  }
}
