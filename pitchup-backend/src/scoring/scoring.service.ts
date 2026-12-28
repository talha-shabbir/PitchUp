import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationService } from '../notification/notification.service';
import { squadUserIds } from '../notification/squad-user-ids';
import { memberRole } from '../team/member-role';
import { StartMatchDto } from './dto/start-match.dto';
import { SetPlayersDto } from './dto/set-players.dto';
import { RecordBallDto } from './dto/record-ball.dto';
import {
  BALLS_PER_OVER,
  ballLabel,
  battingCard,
  bowlingCard,
  inningsOver,
  matchResult,
  nextCrease,
  oversText,
  resolveDelivery,
  wicketError,
  type BallRecord,
} from './scoring.engine';
import { buildMatchSummary, shareText } from './summary.engine';

// Scoring opens this long before the scheduled start (warm-up, toss).
export const START_WINDOW_MINUTES = 30;

type Tx = Prisma.TransactionClient;

const teamInclude = {
  members: {
    orderBy: { createdAt: 'asc' as const },
    select: {
      id: true,
      name: true,
      role: true,
      userId: true,
      user: { select: { role: true, photo: true } },
    },
  },
};

const matchInclude = {
  matchRequest: { include: { team: { include: teamInclude } } },
  challenge: { include: { challengingTeam: { include: teamInclude } } },
  innings: {
    orderBy: { number: 'asc' as const },
    include: { balls: { orderBy: { sequence: 'asc' as const } } },
  },
};

type LoadedMatch = Prisma.MatchGetPayload<{ include: typeof matchInclude }>;
type LoadedInnings = LoadedMatch['innings'][number];
type LoadedTeam = LoadedMatch['matchRequest']['team'];

@Injectable()
export class ScoringService {
  constructor(
    private prisma: PrismaService,
    private notifications: NotificationService,
  ) {}

  // ---------- reading ----------

  async getState(matchId: string, userId: string) {
    const match = await this.load(matchId);
    return this.present(match, userId);
  }

  // ---------- starting ----------

  async start(matchId: string, userId: string, dto: StartMatchDto) {
    const match = await this.load(matchId);
    const { host, away } = this.teams(match);

    if (host.captainId !== userId && away.captainId !== userId) {
      throw new ForbiddenException(
        'Only the captains of this match can start scoring',
      );
    }
    if (match.status !== 'CONFIRMED') {
      throw new BadRequestException(
        match.status === 'PENDING'
          ? 'The match must be confirmed by both captains before it can start'
          : `This match is already ${match.status.toLowerCase().replace('_', ' ')}`,
      );
    }
    if (host.status === 'SUSPENDED' || away.status === 'SUSPENDED') {
      throw new ForbiddenException('A suspended team cannot play');
    }
    const opensAt = this.opensAt(match);
    if (Date.now() < opensAt.getTime()) {
      throw new BadRequestException(
        `Scoring opens ${START_WINDOW_MINUTES} minutes before the scheduled start (${opensAt.toISOString()})`,
      );
    }
    if (host.members.length < 2 || away.members.length < 2) {
      throw new BadRequestException(
        'Both teams need at least 2 players in their squad',
      );
    }
    if (dto.tossWinnerTeamId !== host.id && dto.tossWinnerTeamId !== away.id) {
      throw new BadRequestException(
        'The toss winner must be one of the two teams',
      );
    }

    const tossWinner = dto.tossWinnerTeamId === host.id ? host : away;
    const tossLoser = tossWinner === host ? away : host;
    const batting = dto.tossDecision === 'BAT' ? tossWinner : tossLoser;
    const bowling = batting === host ? away : host;

    this.assertMember(batting, dto.strikerId, 'Striker');
    this.assertMember(batting, dto.nonStrikerId, 'Non-striker');
    this.assertMember(bowling, dto.bowlerId, 'Bowler');
    if (dto.strikerId === dto.nonStrikerId) {
      throw new BadRequestException('Choose two different opening batsmen');
    }

    await this.prisma.$transaction([
      this.prisma.match.update({
        where: { id: matchId },
        data: {
          status: 'IN_PROGRESS',
          scorerId: userId,
          oversPerInnings: dto.oversPerInnings,
          tossWinnerTeamId: tossWinner.id,
          tossDecision: dto.tossDecision,
          startedAt: new Date(),
        },
      }),
      this.prisma.innings.create({
        data: {
          matchId,
          number: 1,
          battingTeamId: batting.id,
          bowlingTeamId: bowling.id,
          strikerId: dto.strikerId,
          nonStrikerId: dto.nonStrikerId,
          bowlerId: dto.bowlerId,
        },
      }),
    ]);

    // the captain who pressed start already knows; tell everyone else
    await this.notifications.notify(
      squadUserIds([host, away], userId).map((id) => ({
        userId: id,
        type: 'MATCH_STARTED' as const,
        title: 'Match started',
        body: `${host.name} vs ${away.name} is live. Follow the score.`,
        matchId,
      })),
    );

    return this.getState(matchId, userId);
  }

  // ---------- choosing players ----------

  async setPlayers(matchId: string, userId: string, dto: SetPlayersDto) {
    const match = await this.load(matchId);
    const innings = this.assertScoring(match, userId);
    const { batting, bowling } = this.sides(match, innings);
    const noBallsYet = innings.balls.length === 0;
    const data: Prisma.InningsUpdateInput = {};

    const out = new Set(
      innings.balls
        .filter((b) => b.isWicket && b.dismissedId)
        .map((b) => b.dismissedId),
    );
    const pickBatsman = (
      slot: 'strikerId' | 'nonStrikerId',
      id: string | undefined,
      other: string | null,
    ) => {
      if (!id) return;
      if (innings[slot] && !noBallsYet) {
        throw new BadRequestException(
          'That batsman is still in. Undo the last ball to change them.',
        );
      }
      this.assertMember(batting, id, 'Batsman');
      if (out.has(id))
        throw new BadRequestException('That batsman is already out');
      if (id === other)
        throw new BadRequestException('That batsman is already at the crease');
      data[slot] = id;
    };
    pickBatsman(
      'strikerId',
      dto.strikerId,
      dto.nonStrikerId ?? innings.nonStrikerId,
    );
    pickBatsman(
      'nonStrikerId',
      dto.nonStrikerId,
      dto.strikerId ?? innings.strikerId,
    );

    if (dto.bowlerId) {
      this.assertMember(bowling, dto.bowlerId, 'Bowler');
      const currentOver = Math.floor(innings.legalBalls / BALLS_PER_OVER);
      const ballsThisOver = innings.balls.filter(
        (b) => b.overNumber === currentOver,
      ).length;
      if (innings.bowlerId && ballsThisOver > 0) {
        throw new BadRequestException(
          'The bowler can only be changed between overs',
        );
      }
      const previousOverBowler = innings.balls
        .filter((b) => b.overNumber === currentOver - 1)
        .at(-1)?.bowlerId;
      if (previousOverBowler === dto.bowlerId) {
        throw new BadRequestException(
          'A bowler cannot bowl two overs in a row',
        );
      }
      data.bowlerId = dto.bowlerId;
    }

    await this.prisma.innings.update({ where: { id: innings.id }, data });
    return this.getState(matchId, userId);
  }

  // ---------- recording a ball ----------

  async recordBall(matchId: string, userId: string, dto: RecordBallDto) {
    const match = await this.load(matchId);
    const innings = this.assertScoring(match, userId);
    const { batting, bowling } = this.sides(match, innings);

    if (!innings.strikerId || !innings.nonStrikerId) {
      throw new BadRequestException(
        'Select the next batsman before recording a ball',
      );
    }
    if (!innings.bowlerId) {
      throw new BadRequestException(
        'Select the bowler for this over before recording a ball',
      );
    }

    const isWicket = !!dto.isWicket;
    let dismissedId: string | null = null;
    let fielderId: string | null = null;
    if (isWicket) {
      if (!dto.wicketType)
        throw new BadRequestException('Choose how the batsman was out');
      const error = wicketError(dto.extraType, dto.wicketType);
      if (error) throw new BadRequestException(error);
      dismissedId = dto.dismissedId ?? innings.strikerId;
      if (dto.wicketType !== 'RUN_OUT' && dismissedId !== innings.strikerId) {
        throw new BadRequestException('Only the striker can be out this way');
      }
      if (
        dismissedId !== innings.strikerId &&
        dismissedId !== innings.nonStrikerId
      ) {
        throw new BadRequestException(
          'The dismissed batsman must be at the crease',
        );
      }
      if (dto.fielderId) {
        this.assertMember(bowling, dto.fielderId, 'Fielder');
        fielderId = dto.fielderId;
      }
      if (dto.wicketType === 'STUMPED' && !fielderId) {
        throw new BadRequestException(
          'Choose the wicket keeper for a stumping',
        );
      }
      // a catch with no fielder chosen is caught & bowled
      if (dto.wicketType === 'CAUGHT' && !fielderId)
        fielderId = innings.bowlerId;
    }

    const { batRuns, extras, legal } = resolveDelivery(dto.runs, dto.extraType);
    const legalBalls = innings.legalBalls + (legal ? 1 : 0);
    const runs = innings.runs + batRuns + extras;
    const wickets = innings.wickets + (isWicket ? 1 : 0);
    const overEnded = legal && legalBalls % BALLS_PER_OVER === 0;
    const crease = nextCrease(
      { strikerId: innings.strikerId, nonStrikerId: innings.nonStrikerId },
      dto.runs,
      dismissedId,
      overEnded,
    );

    const ball = {
      inningsId: innings.id,
      sequence: innings.balls.length + 1,
      overNumber: Math.floor(innings.legalBalls / BALLS_PER_OVER),
      ballInOver: (innings.legalBalls % BALLS_PER_OVER) + 1,
      batsmanId: innings.strikerId,
      nonStrikerId: innings.nonStrikerId,
      bowlerId: innings.bowlerId,
      runs: batRuns,
      extraType: dto.extraType,
      extras,
      isWicket,
      wicketType: isWicket ? dto.wicketType! : null,
      dismissedId,
      fielderId,
    };

    let resultText: string | null = null;
    try {
      await this.prisma.$transaction(async (tx) => {
        await tx.ball.create({ data: ball });
        await tx.innings.update({
          where: { id: innings.id },
          data: {
            runs,
            wickets,
            legalBalls,
            extras: innings.extras + extras,
            strikerId: crease.strikerId,
            nonStrikerId: crease.nonStrikerId,
            bowlerId: overEnded ? null : innings.bowlerId,
          },
        });

        const finished = inningsOver({
          legalBalls,
          wickets,
          runs,
          oversPerInnings: match.oversPerInnings ?? 20,
          battingSquadSize: batting.members.length,
          target: innings.target,
        });
        if (finished) {
          const balls = await tx.ball.findMany({
            where: { inningsId: innings.id },
            orderBy: { sequence: 'asc' },
          });
          resultText = await this.completeInnings(
            tx,
            match,
            { ...innings, runs, wickets, legalBalls },
            balls,
          );
        }
      });
    } catch (err) {
      if (
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === 'P2002'
      ) {
        throw new ConflictException(
          'That ball was already recorded. Refresh the scorecard.',
        );
      }
      throw err;
    }

    // sent after the transaction commits, so a rolled-back ball never notifies
    if (resultText) {
      const { host, away } = this.teams(match);
      await this.notifications.notify(
        squadUserIds([host, away]).map((id) => ({
          userId: id,
          type: 'MATCH_COMPLETED' as const,
          title: 'Match finished',
          body: `${host.name} vs ${away.name}: ${resultText}. Tap to see the scorecard.`,
          matchId,
        })),
      );
    }

    return this.getState(matchId, userId);
  }

  // ---------- undo ----------

  async undo(matchId: string, userId: string) {
    const match = await this.load(matchId);
    if (match.scorerId !== userId)
      throw new ForbiddenException('Only the scorer can undo');
    if (match.status !== 'IN_PROGRESS' && match.status !== 'COMPLETED') {
      throw new BadRequestException('There is nothing to undo');
    }
    if (
      match.status === 'COMPLETED' &&
      match.completedAt &&
      Date.now() - match.completedAt.getTime() > 60 * 60 * 1000
    ) {
      throw new BadRequestException(
        'A match can only be reopened within an hour of finishing',
      );
    }

    await this.prisma.$transaction(async (tx) => {
      let innings = match.innings.at(-1);
      if (!innings) throw new BadRequestException('There is nothing to undo');

      // a fresh second innings with no balls: go back into the first innings
      if (innings.balls.length === 0 && innings.number === 2) {
        await tx.innings.delete({ where: { id: innings.id } });
        innings = match.innings[0];
      }
      if (innings.balls.length === 0)
        throw new BadRequestException('There is nothing to undo');

      // reopen a completed innings (and the match, if it had finished)
      if (innings.status === 'COMPLETED') {
        await tx.battingFigure.deleteMany({ where: { inningsId: innings.id } });
        await tx.bowlingFigure.deleteMany({ where: { inningsId: innings.id } });
        await tx.match.update({
          where: { id: matchId },
          data: {
            status: 'IN_PROGRESS',
            completedAt: null,
            winnerTeamId: null,
            resultText: null,
          },
        });
      }

      const last = innings.balls.at(-1)!;
      await tx.ball.delete({ where: { id: last.id } });
      const remaining = innings.balls.slice(0, -1);
      const legal = (b: { extraType: string }) =>
        b.extraType === 'NONE' ||
        b.extraType === 'BYE' ||
        b.extraType === 'LEG_BYE';
      await tx.innings.update({
        where: { id: innings.id },
        data: {
          status: 'IN_PROGRESS',
          completedAt: null,
          runs: remaining.reduce((s, b) => s + b.runs + b.extras, 0),
          extras: remaining.reduce((s, b) => s + b.extras, 0),
          wickets: remaining.filter((b) => b.isWicket).length,
          legalBalls: remaining.filter(legal).length,
          strikerId: last.batsmanId,
          nonStrikerId: last.nonStrikerId,
          bowlerId: last.bowlerId,
        },
      });
    });

    return this.getState(matchId, userId);
  }

  // ---------- internals ----------

  private async completeInnings(
    tx: Tx,
    match: LoadedMatch,
    innings: LoadedInnings,
    balls: BallRecord[],
  ): Promise<string | null> {
    // returns the result text when this innings finished the match, else null
    const { batting, bowling } = this.sides(match, innings);
    const name = this.namer(match);
    const members = new Map(
      [...batting.members, ...bowling.members].map((m) => [m.id, m]),
    );

    const bat = battingCard(balls, name);
    const bowl = bowlingCard(balls);
    await tx.battingFigure.createMany({
      data: bat.map((r) => ({
        inningsId: innings.id,
        memberId: r.memberId,
        userId: members.get(r.memberId)?.userId ?? null,
        position: r.position,
        runs: r.runs,
        balls: r.balls,
        fours: r.fours,
        sixes: r.sixes,
        isOut: r.isOut,
        dismissal: r.dismissal,
      })),
    });
    await tx.bowlingFigure.createMany({
      data: bowl.map((r) => ({
        inningsId: innings.id,
        memberId: r.memberId,
        userId: members.get(r.memberId)?.userId ?? null,
        balls: r.balls,
        runs: r.runs,
        wickets: r.wickets,
        maidens: r.maidens,
        wides: r.wides,
        noBalls: r.noBalls,
      })),
    });

    await tx.innings.update({
      where: { id: innings.id },
      data: {
        status: 'COMPLETED',
        completedAt: new Date(),
        strikerId: null,
        nonStrikerId: null,
        bowlerId: null,
      },
    });

    if (innings.number === 1) {
      await tx.innings.create({
        data: {
          matchId: match.id,
          number: 2,
          battingTeamId: innings.bowlingTeamId,
          bowlingTeamId: innings.battingTeamId,
          target: innings.runs + 1,
        },
      });
      return null;
    }

    const first = match.innings[0];
    const result = matchResult(
      {
        battingTeamId: first.battingTeamId,
        runs: first.runs,
        wickets: first.wickets,
      },
      {
        battingTeamId: innings.battingTeamId,
        runs: innings.runs,
        wickets: innings.wickets,
      },
      batting.members.length,
    );
    const { host, away } = this.teams(match);
    const winnerName = result.winnerTeamId === host.id ? host.name : away.name;
    const plural = (n: number, word: string) =>
      `${n} ${word}${n === 1 ? '' : 's'}`;
    const resultText =
      result.by === 'tie'
        ? 'Match tied'
        : `${winnerName} won by ${plural(result.margin, result.by === 'runs' ? 'run' : 'wicket')}`;

    await tx.match.update({
      where: { id: match.id },
      data: {
        status: 'COMPLETED',
        completedAt: new Date(),
        winnerTeamId: result.winnerTeamId,
        resultText,
      },
    });
    return resultText;
  }

  private async load(matchId: string) {
    const match = await this.prisma.match.findUnique({
      where: { id: matchId },
      include: matchInclude,
    });
    if (!match) throw new NotFoundException('Match not found');
    return match;
  }

  private teams(match: LoadedMatch) {
    return {
      host: match.matchRequest.team,
      away: match.challenge.challengingTeam,
    };
  }

  private sides(match: LoadedMatch, innings: { battingTeamId: string }) {
    const { host, away } = this.teams(match);
    return innings.battingTeamId === host.id
      ? { batting: host, bowling: away }
      : { batting: away, bowling: host };
  }

  private namer(match: LoadedMatch) {
    const { host, away } = this.teams(match);
    const names = new Map(
      [...host.members, ...away.members].map((m) => [m.id, m.name]),
    );
    return (id: string | null) => (id ? (names.get(id) ?? 'Unknown') : '');
  }

  private opensAt(match: LoadedMatch) {
    return new Date(
      match.matchDateTime.getTime() - START_WINDOW_MINUTES * 60 * 1000,
    );
  }

  private assertMember(team: LoadedTeam, memberId: string, label: string) {
    if (!team.members.some((m) => m.id === memberId)) {
      throw new BadRequestException(`${label} must be in ${team.name}'s squad`);
    }
  }

  private assertScoring(match: LoadedMatch, userId: string) {
    if (match.scorerId !== userId)
      throw new ForbiddenException(
        'Only the designated scorer can update this match',
      );
    if (match.status !== 'IN_PROGRESS')
      throw new BadRequestException('This match is not in progress');
    const innings = match.innings.find((i) => i.status === 'IN_PROGRESS');
    if (!innings)
      throw new BadRequestException('There is no innings in progress');
    return innings;
  }

  private present(match: LoadedMatch, userId: string) {
    const { host, away } = this.teams(match);
    const name = this.namer(match);
    const team = (t: LoadedTeam) => ({
      id: t.id,
      name: t.name,
      captainId: t.captainId,
      players: t.members.map((m) => ({
        id: m.id,
        name: m.name,
        role: memberRole(m),
        photo: m.user?.photo ?? null,
      })),
    });
    const isCaptain = host.captainId === userId || away.captainId === userId;
    const opensAt = this.opensAt(match);

    const innings = match.innings.map((inn) => {
      const balls: BallRecord[] = inn.balls;
      const bat = battingCard(balls, name, [
        inn.strikerId,
        inn.nonStrikerId,
      ]).map((r) => ({ ...r, name: name(r.memberId) }));
      const bowl = bowlingCard(balls).map((r) => ({
        ...r,
        name: name(r.memberId),
      }));
      const last = inn.balls.at(-1);
      const thisOver = last
        ? inn.balls.filter((b) => b.overNumber === last.overNumber)
        : [];
      const overs = inn.legalBalls / BALLS_PER_OVER;
      const ballsLeft =
        (match.oversPerInnings ?? 0) * BALLS_PER_OVER - inn.legalBalls;
      const sum = (t: string) =>
        inn.balls
          .filter((b) => b.extraType === t)
          .reduce((s, b) => s + b.extras, 0);
      const fallOfWickets = inn.balls
        .filter((b) => b.isWicket)
        .map((b, i) => {
          const upTo = inn.balls.filter((x) => x.sequence <= b.sequence);
          return {
            wicket: i + 1,
            runs: upTo.reduce((s, x) => s + x.runs + x.extras, 0),
            overs: oversText(
              upTo.filter((x) =>
                ['NONE', 'BYE', 'LEG_BYE'].includes(x.extraType),
              ).length,
            ),
            batsman: name(b.dismissedId),
          };
        });

      return {
        id: inn.id,
        number: inn.number,
        status: inn.status,
        battingTeamId: inn.battingTeamId,
        bowlingTeamId: inn.bowlingTeamId,
        runs: inn.runs,
        wickets: inn.wickets,
        overs: oversText(inn.legalBalls),
        legalBalls: inn.legalBalls,
        target: inn.target,
        runRate: overs ? Math.round((inn.runs / overs) * 100) / 100 : 0,
        requiredRunRate:
          inn.target && ballsLeft > 0
            ? Math.round(
                ((inn.target - inn.runs) / (ballsLeft / BALLS_PER_OVER)) * 100,
              ) / 100
            : null,
        runsNeeded: inn.target ? Math.max(inn.target - inn.runs, 0) : null,
        ballsLeft: Math.max(ballsLeft, 0),
        extras: {
          total: inn.extras,
          wides: sum('WIDE'),
          noBalls: sum('NO_BALL'),
          byes: sum('BYE'),
          legByes: sum('LEG_BYE'),
        },
        strikerId: inn.strikerId,
        nonStrikerId: inn.nonStrikerId,
        bowlerId: inn.bowlerId,
        previousOverBowlerId:
          inn.legalBalls % BALLS_PER_OVER === 0 && last ? last.bowlerId : null,
        outBatsmen: inn.balls
          .filter((b) => b.isWicket && b.dismissedId)
          .map((b) => b.dismissedId!),
        thisOver: thisOver.map((b) => ({
          label: ballLabel(b),
          isWicket: b.isWicket,
          extraType: b.extraType,
          runs: b.runs + b.extras,
        })),
        batting: bat,
        bowling: bowl,
        fallOfWickets,
      };
    });

    // post-match summary (6.8) — only once the result is final
    const summary =
      match.status === 'COMPLETED'
        ? buildMatchSummary({
            teams: [host, away],
            userIds: new Map(
              [...host.members, ...away.members].map((m) => [m.id, m.userId]),
            ),
            innings,
            winnerTeamId: match.winnerTeamId,
            resultText: match.resultText,
            toss: match.tossWinnerTeamId
              ? {
                  winnerTeamId: match.tossWinnerTeamId,
                  decision: match.tossDecision,
                }
              : null,
          })
        : null;

    return {
      id: match.id,
      status: match.status,
      ground: match.ground,
      matchDateTime: match.matchDateTime,
      format: match.format,
      oversPerInnings: match.oversPerInnings,
      toss: match.tossWinnerTeamId
        ? { winnerTeamId: match.tossWinnerTeamId, decision: match.tossDecision }
        : null,
      resultText: match.resultText,
      winnerTeamId: match.winnerTeamId,
      home: team(host),
      away: team(away),
      scorerId: match.scorerId,
      isScorer: match.scorerId === userId,
      canStart:
        isCaptain &&
        match.status === 'CONFIRMED' &&
        Date.now() >= opensAt.getTime(),
      scoringOpensAt: opensAt,
      innings,
      currentInnings:
        innings.find((i) => i.status === 'IN_PROGRESS')?.number ?? null,
      summary,
      shareText: summary
        ? shareText(summary, match.ground, match.matchDateTime)
        : null,
    };
  }
}
