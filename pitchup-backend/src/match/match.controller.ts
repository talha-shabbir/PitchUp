import { Body, Controller, Get, Param, Patch, Post, Request, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { MatchService } from './match.service';
import { MatchResultService } from './match-result.service';
import { AnswerResultDto, EnterResultDto } from './dto/enter-result.dto';
import { UpdateMatchStatusDto } from './dto/update-match-status.dto'

@UseGuards(JwtAuthGuard)
@Controller('match')
export class MatchController {
    constructor(
        private matchService: MatchService,
        private results: MatchResultService,
    ) { }

    @Get('mine')
    findMine(@Request() req) {
        return this.matchService.findMine(req.user.userId);
    }

    @Get('history')
    findHistory(@Request() req) {
        return this.matchService.findHistory(req.user.userId);
    }

    @Patch(':id/status')
    updateStatus(
        @Param('id') id: string,
        @Body() dto: UpdateMatchStatusDto,
        @Request() req,
    ) {
        return this.matchService.updateStatus(id, req.user.userId, dto.status, dto.reason);
    }

    // Results for a match nobody scored: one captain enters, the other answers.
    @Post(':id/result')
    enterResult(@Param('id') id: string, @Body() dto: EnterResultDto, @Request() req) {
        return this.results.enter(id, req.user.userId, dto);
    }

    @Post(':id/result/confirm')
    confirmResult(@Param('id') id: string, @Body() dto: AnswerResultDto, @Request() req) {
        return this.results.confirm(id, req.user.userId, dto.resultId);
    }

    // "Wrong result" from the other captain, or taking back your own
    @Post(':id/result/remove')
    removeResult(@Param('id') id: string, @Body() dto: AnswerResultDto, @Request() req) {
        return this.results.remove(id, req.user.userId, dto.resultId);
    }
}