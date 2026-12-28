import {
  Controller,
  Post,
  Patch,
  Get,
  Body,
  UseGuards,
  Request,
  Param,
  Delete,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { TeamService } from './team.service';
import { CreateTeamDto } from './dto/create-team.dto';
import { UpdateTeamDto } from './dto/update-team.dto';
import { AddMemberDto } from './dto/add-member.dto';

@Controller('team')
export class TeamController {
  constructor(private teamService: TeamService) { }

  @UseGuards(JwtAuthGuard)
  @Post()
  create(@Body() createTeamDto: CreateTeamDto, @Request() req) {
    return this.teamService.create(createTeamDto, req.user.userId);
  }

  @UseGuards(JwtAuthGuard)
  @Patch(':id')
  update(
    @Param('id') teamId: string,
    @Body() updateTeamDto: UpdateTeamDto,
    @Request() req,
  ) {
    return this.teamService.updateTeam(teamId, updateTeamDto, req.user.userId);
  }

  @UseGuards(JwtAuthGuard)
  @Get('mine')
  findMine(@Request() req) {
    return this.teamService.findMine(req.user.userId);
  }

  @UseGuards(JwtAuthGuard)
  @Get('playing-in')
  findPlayingIn(@Request() req) {
    return this.teamService.findPlayingIn(req.user.userId);
  }

  @UseGuards(JwtAuthGuard)
  @Get(':id/members')
  getMembers(@Param('id') teamId: string) {
    return this.teamService.getMembers(teamId);
  }

  @UseGuards(JwtAuthGuard)
  @Post(':id/members')
  addMember(
    @Param('id') teamId: string,
    @Body() addMemberDto: AddMemberDto,
    @Request() req,
  ) {
    return this.teamService.addMember(teamId, addMemberDto, req.user.userId);
  }

  @UseGuards(JwtAuthGuard)
  @Delete(':id/members/:memberId')
  removeMember(
    @Param('id') teamId: string,
    @Param('memberId') memberId: string,
    @Request() req,
  ) {
    return this.teamService.removeMember(teamId, memberId, req.user.userId);
  }
}
