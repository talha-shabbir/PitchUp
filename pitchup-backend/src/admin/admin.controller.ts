import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Query,
  Request,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AdminGuard } from '../auth/guards/admin.guard';
import { AuthenticatedUser } from '../auth/types/authenticated-user';
import { AdminService } from './admin.service';
import { FilterUsersDto } from './dto/filter-users.dto';
import { UpdateUserStatusDto } from './dto/update-user-status.dto';
import { FilterTeamsDto } from './dto/filter-teams.dto';
import { UpdateTeamStatusDto } from './dto/update-team-status.dto';
import { FilterAdminMatchRequestsDto } from './dto/filter-match-requests.dto';
import { FilterAdminMatchesDto } from './dto/filter-matches.dto';

// Every route requires a valid token and administrator privileges.
@UseGuards(JwtAuthGuard, AdminGuard)
@Controller('admin')
export class AdminController {
  constructor(private adminService: AdminService) {}

  @Get('me')
  me(@Request() req: { user: AuthenticatedUser }) {
    return this.adminService.getProfile(req.user.userId);
  }

  // Real dashboard statistics, chart data, and recent activity.
  @Get('dashboard')
  dashboard() {
    return this.adminService.getDashboard();
  }

  // Platform analytics
  @Get('analytics')
  analytics() {
    return this.adminService.getAnalytics();
  }

  // --- Users ---

  @Get('users')
  getUsers(@Query() filter: FilterUsersDto) {
    return this.adminService.getUsers(filter);
  }

  @Get('users/:id')
  getUserById(@Param('id') id: string) {
    return this.adminService.getUserById(id);
  }

  @Patch('users/:id/status')
  updateUserStatus(
    @Param('id') id: string,
    @Body() dto: UpdateUserStatusDto,
    @Request() req: { user: AuthenticatedUser },
  ) {
    return this.adminService.updateUserStatus(id, dto.status, req.user.userId);
  }

  // --- Teams ---

  @Get('teams')
  getTeams(@Query() filter: FilterTeamsDto) {
    return this.adminService.getTeams(filter);
  }

  @Get('teams/:id')
  getTeamById(@Param('id') id: string) {
    return this.adminService.getTeamById(id);
  }

  @Patch('teams/:id/status')
  updateTeamStatus(
    @Param('id') id: string,
    @Body() dto: UpdateTeamStatusDto,
  ) {
    return this.adminService.updateTeamStatus(id, dto.status);
  }

  // --- Match Requests ---

  @Get('match-requests')
  getMatchRequests(@Query() filter: FilterAdminMatchRequestsDto) {
    return this.adminService.getMatchRequests(filter);
  }

  @Patch('match-requests/:id/close')
  closeMatchRequest(@Param('id') id: string) {
    return this.adminService.closeMatchRequest(id);
  }

  // --- Matches ---

  @Get('matches')
  getMatches(@Query() filter: FilterAdminMatchesDto) {
    return this.adminService.getMatches(filter);
  }

  @Get('matches/:id')
  getMatchById(@Param('id') id: string) {
    return this.adminService.getMatchById(id);
  }

  @Patch('matches/:id/cancel')
  cancelMatch(@Param('id') id: string) {
    return this.adminService.cancelMatch(id);
  }
}
