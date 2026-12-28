import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Request,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { ScoringService } from './scoring.service';
import { StartMatchDto } from './dto/start-match.dto';
import { SetPlayersDto } from './dto/set-players.dto';
import { RecordBallDto } from './dto/record-ball.dto';
import { RetireDto } from './dto/retire.dto';
import { UpdateLineupDto } from './dto/update-lineup.dto';
import { AuthenticatedUser } from '../auth/types/authenticated-user';

type AuthRequest = { user: AuthenticatedUser };

@UseGuards(JwtAuthGuard)
@Controller('scoring')
export class ScoringController {
  constructor(private scoring: ScoringService) {}

  // Live scorecard: any signed-in user can follow a match.
  @Get(':matchId')
  state(@Param('matchId') matchId: string, @Request() req: AuthRequest) {
    return this.scoring.getState(matchId, req.user.userId);
  }

  @Post(':matchId/start')
  start(
    @Param('matchId') matchId: string,
    @Body() dto: StartMatchDto,
    @Request() req: AuthRequest,
  ) {
    return this.scoring.start(matchId, req.user.userId, dto);
  }

  @Post(':matchId/players')
  setPlayers(
    @Param('matchId') matchId: string,
    @Body() dto: SetPlayersDto,
    @Request() req: AuthRequest,
  ) {
    return this.scoring.setPlayers(matchId, req.user.userId, dto);
  }

  @Post(':matchId/ball')
  recordBall(
    @Param('matchId') matchId: string,
    @Body() dto: RecordBallDto,
    @Request() req: AuthRequest,
  ) {
    return this.scoring.recordBall(matchId, req.user.userId, dto);
  }

  // Fix a wrong tick or add a late player while the match is on.
  @Patch(':matchId/lineup')
  updateLineup(
    @Param('matchId') matchId: string,
    @Body() dto: UpdateLineupDto,
    @Request() req: AuthRequest,
  ) {
    return this.scoring.updateLineup(matchId, req.user.userId, dto);
  }

  @Post(':matchId/retire')
  retire(
    @Param('matchId') matchId: string,
    @Body() dto: RetireDto,
    @Request() req: AuthRequest,
  ) {
    return this.scoring.retire(matchId, req.user.userId, dto);
  }

  @Post(':matchId/end-innings')
  endInnings(@Param('matchId') matchId: string, @Request() req: AuthRequest) {
    return this.scoring.endInnings(matchId, req.user.userId);
  }

  @Post(':matchId/undo')
  undo(@Param('matchId') matchId: string, @Request() req: AuthRequest) {
    return this.scoring.undo(matchId, req.user.userId);
  }
}
