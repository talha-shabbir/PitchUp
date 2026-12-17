import { Controller, Get, Request, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AuthenticatedUser } from '../auth/types/authenticated-user';
import { RecommendationService } from './recommendation.service';

@UseGuards(JwtAuthGuard)
@Controller('recommendation')
export class RecommendationController {
  constructor(private recommendations: RecommendationService) {}

  @Get('match-requests')
  matchRequests(@Request() req: { user: AuthenticatedUser }) {
    return this.recommendations.matchRequests(req.user.userId);
  }
}
