import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AccountStatus } from '../../generated/prisma/enums';
import { FilterUsersDto } from './dto/filter-users.dto';
import { FilterTeamsDto } from './dto/filter-teams.dto';
import { FilterAdminMatchRequestsDto } from './dto/filter-match-requests.dto';
import { FilterAdminMatchesDto } from './dto/filter-matches.dto';

@Injectable()
export class AdminService {
  constructor(private prisma: PrismaService) {}

  // Returns only safe fields for the authenticated administrator.
  async getProfile(userId: string) {
    const admin = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        email: true,
        isAdmin: true,
        createdAt: true,
      },
    });

    if (!admin) {
      throw new NotFoundException('Administrator not found');
    }

    return admin;
  }

  // Returns real dashboard statistics, chart data, and recent records.
  async getDashboard() {
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);

    const chartStart = new Date(today);
    chartStart.setUTCDate(chartStart.getUTCDate() - 6);

    const [
      totalUsers,
      totalTeams,
      totalMatchRequests,
      completedMatches,
      usersForChart,
      teamsForChart,
      requestsForChart,
      recentUsers,
      recentTeams,
      recentRequests,
      recentMatches,
    ] = await Promise.all([
      this.prisma.user.count(),
      this.prisma.team.count(),
      this.prisma.matchRequest.count(),
      this.prisma.match.count({
        where: { status: 'COMPLETED' },
      }),

      this.prisma.user.findMany({
        where: { createdAt: { gte: chartStart } },
        select: { createdAt: true },
      }),
      this.prisma.team.findMany({
        where: { createdAt: { gte: chartStart } },
        select: { createdAt: true },
      }),
      this.prisma.matchRequest.findMany({
        where: { createdAt: { gte: chartStart } },
        select: { createdAt: true },
      }),

      this.prisma.user.findMany({
        orderBy: { createdAt: 'desc' },
        take: 8,
        select: { id: true, name: true, createdAt: true },
      }),
      this.prisma.team.findMany({
        orderBy: { createdAt: 'desc' },
        take: 8,
        select: { id: true, name: true, createdAt: true },
      }),
      this.prisma.matchRequest.findMany({
        orderBy: { createdAt: 'desc' },
        take: 8,
        select: { id: true, ground: true, createdAt: true },
      }),
      this.prisma.match.findMany({
        orderBy: { createdAt: 'desc' },
        take: 8,
        select: { id: true, ground: true, status: true, createdAt: true },
      }),
    ]);

    const chart = Array.from({ length: 7 }, (_, index) => {
      const date = new Date(chartStart);
      date.setUTCDate(chartStart.getUTCDate() + index);

      const dateKey = date.toISOString().slice(0, 10);
      const countForDate = (records: { createdAt: Date }[]) =>
        records.filter(
          (record) => record.createdAt.toISOString().slice(0, 10) === dateKey,
        ).length;

      return {
        date: dateKey,
        users: countForDate(usersForChart),
        teams: countForDate(teamsForChart),
        matchRequests: countForDate(requestsForChart),
      };
    });

    const activity = [
      ...recentUsers.map((user) => ({
        id: `user-${user.id}`,
        type: 'USER',
        title: 'New user registered',
        description: user.name,
        createdAt: user.createdAt,
      })),
      ...recentTeams.map((team) => ({
        id: `team-${team.id}`,
        type: 'TEAM',
        title: 'Team created',
        description: team.name,
        createdAt: team.createdAt,
      })),
      ...recentRequests.map((request) => ({
        id: `request-${request.id}`,
        type: 'MATCH_REQUEST',
        title: 'Match request created',
        description: request.ground,
        createdAt: request.createdAt,
      })),
      ...recentMatches.map((match) => ({
        id: `match-${match.id}`,
        type: 'MATCH',
        title: `Match ${match.status.toLowerCase().replace('_', ' ')}`,
        description: match.ground,
        createdAt: match.createdAt,
      })),
    ]
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, 8);

    return {
      stats: {
        totalUsers,
        totalTeams,
        totalMatchRequests,
        completedMatches,
      },
      chart,
      recentActivity: activity,
    };
  }

  // Returns platform analytics (trends, format distribution, cities)
  async getAnalytics() {
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);

    const monthAgo = new Date(today);
    monthAgo.setUTCDate(monthAgo.getUTCDate() - 29);

    const [
      totalUsers,
      totalTeams,
      totalMatchRequests,
      totalMatches,
      completedMatches,
      cancelledMatches,
      inProgressMatches,
      confirmedMatches,
      usersForTrend,
      teamsForTrend,
      formatBreakdown,
      teamsByCity,
    ] = await Promise.all([
      this.prisma.user.count(),
      this.prisma.team.count(),
      this.prisma.matchRequest.count(),
      this.prisma.match.count(),
      this.prisma.match.count({ where: { status: 'COMPLETED' } }),
      this.prisma.match.count({ where: { status: 'CANCELLED' } }),
      this.prisma.match.count({ where: { status: 'IN_PROGRESS' } }),
      this.prisma.match.count({ where: { status: 'CONFIRMED' } }),

      this.prisma.user.findMany({
        where: { createdAt: { gte: monthAgo } },
        select: { createdAt: true },
      }),
      this.prisma.team.findMany({
        where: { createdAt: { gte: monthAgo } },
        select: { createdAt: true },
      }),

      this.prisma.matchRequest.groupBy({
        by: ['preferredFormat'],
        _count: { _all: true },
      }),

      this.prisma.team.groupBy({
        by: ['city'],
        _count: { _all: true },
        orderBy: { _count: { city: 'desc' } },
        take: 6,
      }),
    ]);

    const registrationTrend = Array.from({ length: 30 }, (_, index) => {
      const d = new Date(monthAgo);
      d.setUTCDate(monthAgo.getUTCDate() + index);
      const dateKey = d.toISOString().slice(0, 10);
      const userCount = usersForTrend.filter(
        (u) => u.createdAt.toISOString().slice(0, 10) === dateKey,
      ).length;
      const teamCount = teamsForTrend.filter(
        (t) => t.createdAt.toISOString().slice(0, 10) === dateKey,
      ).length;
      return { date: dateKey, users: userCount, teams: teamCount };
    });

    return {
      overview: {
        totalUsers,
        totalTeams,
        totalMatchRequests,
        totalMatches,
        completedMatches,
        cancelledMatches,
        inProgressMatches,
        confirmedMatches,
      },
      registrationTrend,
      formatBreakdown: formatBreakdown.map((item) => ({
        format: item.preferredFormat ?? 'UNSPECIFIED',
        count: item._count._all,
      })),
      topCities: teamsByCity
        .filter((c) => c.city)
        .map((c) => ({
          city: c.city as string,
          count: c._count._all,
        })),
    };
  }

  // --- USER MANAGEMENT ---

  async getUsers(filter: FilterUsersDto) {
    const page = Math.max(1, Number(filter.page) || 1);
    const limit = Math.max(1, Math.min(100, Number(filter.limit) || 20));
    const skip = (page - 1) * limit;

    const where: any = {};
    if (filter.status) where.status = filter.status;
    if (filter.role) where.role = filter.role;
    if (filter.search && filter.search.trim()) {
      const s = filter.search.trim();
      where.OR = [
        { name: { contains: s, mode: 'insensitive' } },
        { email: { contains: s, mode: 'insensitive' } },
      ];
    }

    const [items, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          name: true,
          email: true,
          isAdmin: true,
          status: true,
          role: true,
          skillLevel: true,
          preferredFormat: true,
          city: true,
          createdAt: true,
          _count: {
            select: { teamsAsCaptain: true },
          },
        },
      }),
      this.prisma.user.count({ where }),
    ]);

    return {
      items,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async getUserById(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        email: true,
        isAdmin: true,
        status: true,
        role: true,
        skillLevel: true,
        preferredFormat: true,
        city: true,
        createdAt: true,
        teamsAsCaptain: {
          select: {
            id: true,
            name: true,
            city: true,
            homeGround: true,
            status: true,
            preferredFormat: true,
            createdAt: true,
          },
        },
      },
    });

    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  async updateUserStatus(
    targetUserId: string,
    status: AccountStatus,
    requestingAdminId: string,
  ) {
    if (targetUserId === requestingAdminId) {
      throw new BadRequestException(
        'Administrators cannot change their own account status.',
      );
    }

    const targetUser = await this.prisma.user.findUnique({
      where: { id: targetUserId },
      select: { id: true, isAdmin: true, status: true },
    });

    if (!targetUser) throw new NotFoundException('User not found');

    if (targetUser.isAdmin && status === AccountStatus.SUSPENDED) {
      throw new ForbiddenException('Cannot suspend an administrator account.');
    }

    return this.prisma.user.update({
      where: { id: targetUserId },
      data: { status },
      select: {
        id: true,
        name: true,
        email: true,
        isAdmin: true,
        status: true,
      },
    });
  }

  // --- TEAM MANAGEMENT ---

  async getTeams(filter: FilterTeamsDto) {
    const page = Math.max(1, Number(filter.page) || 1);
    const limit = Math.max(1, Math.min(100, Number(filter.limit) || 20));
    const skip = (page - 1) * limit;

    const where: any = {};
    if (filter.status) where.status = filter.status;
    if (filter.preferredFormat) where.preferredFormat = filter.preferredFormat;
    if (filter.search && filter.search.trim()) {
      const s = filter.search.trim();
      where.OR = [
        { name: { contains: s, mode: 'insensitive' } },
        { city: { contains: s, mode: 'insensitive' } },
        { captain: { name: { contains: s, mode: 'insensitive' } } },
      ];
    }

    const [items, total] = await Promise.all([
      this.prisma.team.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          captain: {
            select: { id: true, name: true, email: true },
          },
          _count: {
            select: { matchRequests: true, challengeSent: true },
          },
        },
      }),
      this.prisma.team.count({ where }),
    ]);

    return {
      items,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async getTeamById(id: string) {
    const team = await this.prisma.team.findUnique({
      where: { id },
      include: {
        captain: {
          select: { id: true, name: true, email: true, status: true },
        },
        matchRequests: {
          orderBy: { matchDateTime: 'desc' },
          take: 5,
        },
        _count: {
          select: { matchRequests: true, challengeSent: true },
        },
      },
    });

    if (!team) throw new NotFoundException('Team not found');
    return team;
  }

  async updateTeamStatus(teamId: string, status: AccountStatus) {
    const team = await this.prisma.team.findUnique({
      where: { id: teamId },
      select: { id: true },
    });
    if (!team) throw new NotFoundException('Team not found');

    return this.prisma.team.update({
      where: { id: teamId },
      data: { status },
      select: { id: true, name: true, status: true },
    });
  }

  // --- MATCH REQUEST MANAGEMENT ---

  async getMatchRequests(filter: FilterAdminMatchRequestsDto) {
    const page = Math.max(1, Number(filter.page) || 1);
    const limit = Math.max(1, Math.min(100, Number(filter.limit) || 20));
    const skip = (page - 1) * limit;

    const where: any = {};
    if (filter.status) where.status = filter.status;
    if (filter.preferredFormat) where.preferredFormat = filter.preferredFormat;
    if (filter.city) where.city = { contains: filter.city, mode: 'insensitive' };
    if (filter.search && filter.search.trim()) {
      const s = filter.search.trim();
      where.OR = [
        { ground: { contains: s, mode: 'insensitive' } },
        { team: { name: { contains: s, mode: 'insensitive' } } },
      ];
    }

    const [items, total] = await Promise.all([
      this.prisma.matchRequest.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          team: {
            include: {
              captain: { select: { id: true, name: true, email: true } },
            },
          },
          _count: {
            select: { challenges: true },
          },
        },
      }),
      this.prisma.matchRequest.count({ where }),
    ]);

    return {
      items,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async closeMatchRequest(requestId: string) {
    const req = await this.prisma.matchRequest.findUnique({
      where: { id: requestId },
      select: { id: true, status: true },
    });
    if (!req) throw new NotFoundException('Match request not found');

    return this.prisma.matchRequest.update({
      where: { id: requestId },
      data: { status: 'CLOSED' },
    });
  }

  // --- MATCH MANAGEMENT ---

  async getMatches(filter: FilterAdminMatchesDto) {
    const page = Math.max(1, Number(filter.page) || 1);
    const limit = Math.max(1, Math.min(100, Number(filter.limit) || 20));
    const skip = (page - 1) * limit;

    const where: any = {};
    if (filter.status) where.status = filter.status;
    if (filter.format) where.format = filter.format;
    if (filter.search && filter.search.trim()) {
      const s = filter.search.trim();
      where.OR = [
        { ground: { contains: s, mode: 'insensitive' } },
        {
          matchRequest: {
            team: { name: { contains: s, mode: 'insensitive' } },
          },
        },
        {
          challenge: {
            challengingTeam: { name: { contains: s, mode: 'insensitive' } },
          },
        },
      ];
    }

    const [items, total] = await Promise.all([
      this.prisma.match.findMany({
        where,
        skip,
        take: limit,
        orderBy: { matchDateTime: 'desc' },
        include: {
          matchRequest: {
            include: {
              team: {
                include: {
                  captain: { select: { id: true, name: true, email: true } },
                },
              },
            },
          },
          challenge: {
            include: {
              challengingTeam: {
                include: {
                  captain: { select: { id: true, name: true, email: true } },
                },
              },
            },
          },
        },
      }),
      this.prisma.match.count({ where }),
    ]);

    return {
      items,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async getMatchById(id: string) {
    const match = await this.prisma.match.findUnique({
      where: { id },
      include: {
        matchRequest: {
          include: {
            team: {
              include: {
                captain: { select: { id: true, name: true, email: true } },
              },
            },
          },
        },
        challenge: {
          include: {
            challengingTeam: {
              include: {
                captain: { select: { id: true, name: true, email: true } },
              },
            },
          },
        },
      },
    });
    if (!match) throw new NotFoundException('Match not found');
    return match;
  }

  async cancelMatch(id: string) {
    const match = await this.prisma.match.findUnique({
      where: { id },
      select: { id: true, status: true },
    });
    if (!match) throw new NotFoundException('Match not found');

    if (match.status === 'CANCELLED') {
      throw new BadRequestException('Match is already cancelled.');
    }
    if (match.status === 'COMPLETED') {
      throw new BadRequestException('Completed matches cannot be cancelled.');
    }

    return this.prisma.match.update({
      where: { id },
      data: { status: 'CANCELLED' },
    });
  }
}
