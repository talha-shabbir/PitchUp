import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AuthModule } from './auth/auth.module';
import { PrismaModule } from './prisma/prisma.module';
import { ConfigModule } from '@nestjs/config';
import { TeamModule } from './team/team.module';
import { UserModule } from './user/user.module';
import { MatchRequestModule } from './match-request/match-request.module';
import { ChallengeModule } from './challenge/challenge.module';
import { MatchModule } from './match/match.module';
import { AdminModule } from './admin/admin.module';
import { ScoringModule } from './scoring/scoring.module';
import { StatsModule } from './stats/stats.module';
import { RecommendationModule } from './recommendation/recommendation.module';
import { NotificationModule } from './notification/notification.module';
import { AnalysisModule } from './analysis/analysis.module';
import { PlayerPostModule } from './player-post/player-post.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    AuthModule,
    PrismaModule,
    TeamModule,
    UserModule,
    MatchRequestModule,
    ChallengeModule,
    MatchModule,
    AdminModule,
    ScoringModule,
    StatsModule,
    RecommendationModule,
    NotificationModule,
    PlayerPostModule,
    AnalysisModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
