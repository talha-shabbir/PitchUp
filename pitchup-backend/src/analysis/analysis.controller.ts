import { Controller, Get, Post, Request, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AuthenticatedUser } from '../auth/types/authenticated-user';
import { AnalysisService } from './analysis.service';

/** Private: there is no way to ask for someone else's report. */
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
}
