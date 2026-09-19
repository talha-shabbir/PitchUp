import { Controller, Post, Param, UseGuards, Body, Request } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { MatchRequestService } from './match-request.service';
import { CreateMatchRequestDto } from './dto/create-match-request.dto';

@Controller('match-request')
export class MatchRequestController {
    constructor(private matchRequestService: MatchRequestService) {}

    @UseGuards(JwtAuthGuard)
    @Post(':teamId')
    create(
        @Param('teamId') teamId: string,
        @Body() dto: CreateMatchRequestDto,
        @Request() req,
    ) 
    {
        return this.matchRequestService.create(teamId, dto, req.user.userId);
    }
}
