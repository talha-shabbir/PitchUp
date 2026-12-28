import { Controller, Post, Param, UseGuards, Body, Request, Get, Query, Patch, Delete } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { MatchRequestService } from './match-request.service';
import { CreateMatchRequestDto } from './dto/create-match-request.dto';
import { UpdateMatchRequestDto } from './dto/update-match-request.dto';
import { FilterMatchRequestDto } from './dto/filter-match-request.dto';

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

    @UseGuards(JwtAuthGuard)
    @Patch(':id')
    update(
        @Param('id') id: string,
        @Body() dto: UpdateMatchRequestDto,
        @Request() req,
    ) {
        return this.matchRequestService.update(id, dto, req.user.userId);
    }

    @UseGuards(JwtAuthGuard)
    @Delete(':id')
    cancel(@Param('id') id: string, @Request() req) {
        return this.matchRequestService.cancel(id, req.user.userId);
    }

    @UseGuards(JwtAuthGuard)
    @Get()
    findAll(@Query() filters: FilterMatchRequestDto, @Request() req) {
        return this.matchRequestService.findAll(filters, req.user.userId);
    }

    @UseGuards(JwtAuthGuard)
    @Get('mine')
    findMine(@Request() req) {
        return this.matchRequestService.findMine(req.user.userId);
    }
}
