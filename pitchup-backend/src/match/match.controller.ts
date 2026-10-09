import { Controller, Get, UseGuards, Request } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { MatchService } from './match.service';

@Controller('match')
export class MatchController {
    constructor(private matchService: MatchService) { }

    @UseGuards(JwtAuthGuard)
    @Get('mine')
    findMine(@Request() req) {
        return this.matchService.findMine(req.user.userId);
    }
}