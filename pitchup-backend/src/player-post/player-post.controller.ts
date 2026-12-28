import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Request,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AuthenticatedUser } from '../auth/types/authenticated-user';
import { CreatePlayerPostDto } from './dto/create-player-post.dto';
import { PlayerPostService } from './player-post.service';

type Req = { user: AuthenticatedUser };

@UseGuards(JwtAuthGuard)
@Controller('player-post')
export class PlayerPostController {
  constructor(private posts: PlayerPostService) {}

  // ---------- captains ----------

  @Post()
  create(@Body() dto: CreatePlayerPostDto, @Request() req: Req) {
    return this.posts.create(req.user.userId, dto);
  }

  @Get('match/:matchId')
  forMatch(@Param('matchId') matchId: string, @Request() req: Req) {
    return this.posts.forMatch(req.user.userId, matchId);
  }

  @Delete(':id')
  close(@Param('id') id: string, @Request() req: Req) {
    return this.posts.close(req.user.userId, id);
  }

  @Patch('offer/:offerId/accept')
  accept(@Param('offerId') offerId: string, @Request() req: Req) {
    return this.posts.answer(req.user.userId, offerId, true);
  }

  @Patch('offer/:offerId/reject')
  reject(@Param('offerId') offerId: string, @Request() req: Req) {
    return this.posts.answer(req.user.userId, offerId, false);
  }

  // ---------- players ----------

  @Get()
  findOpen(@Request() req: Req) {
    return this.posts.findOpen(req.user.userId);
  }

  @Post(':id/offer')
  offer(@Param('id') id: string, @Request() req: Req) {
    return this.posts.offer(req.user.userId, id);
  }

  @Delete(':id/offer')
  withdraw(@Param('id') id: string, @Request() req: Req) {
    return this.posts.withdraw(req.user.userId, id);
  }
}
