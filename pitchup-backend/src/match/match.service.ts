import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class MatchService {
    constructor(private prisma: PrismaService) { }

    async findMine(userId: string) {
        return this.prisma.match.findMany({
            where: {
                OR: [
                    // I'm the captain of the team that posted the match request
                    { matchRequest: { team: { captainId: userId } } },
                    // I'm the captain of the team that challenged and got accepted
                    { challenge: { challengingTeam: { captainId: userId } } },
                ],
            },
            include: {
                matchRequest: {
                    include: {
                        team: {
                            include: { captain: { select: { name: true, email: true } } },
                        },
                    },
                },
                challenge: {
                    include: {
                        challengingTeam: {
                            include: { captain: { select: { name: true, email: true } } },
                        },
                    },
                },
            },
            orderBy: { matchDateTime: 'asc' },
        });
    }
}