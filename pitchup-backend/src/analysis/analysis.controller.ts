import {
  Controller,
  Get,
  Param,
  Post,
  Request,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AuthenticatedUser } from '../auth/types/authenticated-user';
import { AnalysisService } from './analysis.service';

/** Private: a player's report is only for them, a team's only for its squad. */
@UseGuards(JwtAuthGuard)
@Controller('analysis')
export class AnalysisController {
  constructor(private analysis: AnalysisService) {}

  @Get('me')
  mine(@Request() req: { user: AuthenticatedUser }) {
    return this.analysis.get(req.user.userId);
  }

  @Post('me')
  create(@Request() req: { user: AuthenticatedUser }) {
    return this.analysis.create(req.user.userId);
  }

  @Get('team/:teamId')
  team(
    @Param('teamId') teamId: string,
    @Request() req: { user: AuthenticatedUser },
  ) {
    return this.analysis.getTeam(teamId, req.user.userId);
  }

  @Post('team/:teamId')
  createTeam(
    @Param('teamId') teamId: string,
    @Request() req: { user: AuthenticatedUser },
  ) {
    return this.analysis.createTeam(teamId, req.user.userId);
  }
}
