import { Body, Controller, Get, Param, Patch, Request, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { MatchService } from './match.service';
import { UpdateMatchStatusDto } from './dto/update-match-status.dto'

@UseGuards(JwtAuthGuard)
@Controller('match')
export class MatchController {
    constructor(private matchService: MatchService) { }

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
        return this.matchService.updateStatus(id, req.user.userId, dto.status);
    }
}