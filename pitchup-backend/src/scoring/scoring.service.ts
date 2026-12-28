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
import { enteredTotals, isOverdue, presentResult } from '../match/match-result';
import { StartMatchDto } from './dto/start-match.dto';
import { SetPlayersDto } from './dto/set-players.dto';
import { RecordBallDto } from './dto/record-ball.dto';
import { RetireDto } from './dto/retire.dto';
import { UpdateLineupDto } from './dto/update-lineup.dto';
import {
  BALLS_PER_OVER,
  ballLabel,
  battingCard,
  bowlingCard,
  canEndInnings,
  fallOfWickets,
  inningsOver,
  lastAction,
  loneBatsman,
  matchResult,
  nextCrease,
  outBatsmen,
  oversText,
  resolveDelivery,
  retiredBatsmen,
  retiredOut,
  wicketError,
  wicketsToFall,
  type BallRecord,
} from './scoring.engine';
import { lineupError, lockedPlayers } from './lineup';
import { buildMatchSummary } from './summary.engine';

// Scoring opens this long before the scheduled start (warm-up, toss).
export const START_WINDOW_MINUTES = 30;

type Tx = Prisma.TransactionClient;

const teamInclude = {
  captain: { select: { name: true, phone: true, email: true } },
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
    include: {
      balls: { orderBy: { sequence: 'asc' as const } },
      retirements: { orderBy: { createdAt: 'asc' as const } },
    },
  },
  players: { orderBy: { createdAt: 'asc' as const } },
  result: true,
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
    if (match.result) {
      throw new BadRequestException(
        'A result has already been added for this match',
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
    const chosen = [
      { team: host, playerIds: dto.homePlayerIds },
      { team: away, playerIds: dto.awayPlayerIds },
    ];
    for (const { team, playerIds } of chosen) {
      const error = lineupError(
        team.name,
        playerIds,
        team.members.map((m) => m.id),
      );
      if (error) throw new BadRequestException(error);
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

    const xiOf = (team: LoadedTeam) =>
      team === host ? dto.homePlayerIds : dto.awayPlayerIds;
    this.assertPlaying(batting, xiOf(batting), dto.strikerId, 'Striker');
    this.assertPlaying(batting, xiOf(batting), dto.nonStrikerId, 'Non-striker');
    this.assertPlaying(bowling, xiOf(bowling), dto.bowlerId, 'Bowler');
    if (dto.strikerId === dto.nonStrikerId) {
      throw new BadRequestException('Choose two different opening batsmen');
    }

    await this.prisma.$transaction(async (tx) => {
      // only a match that is still waiting, so a double tap can't start it twice
      const { count } = await tx.match.updateMany({
        where: { id: matchId, status: 'CONFIRMED' },
        data: {
          status: 'IN_PROGRESS',
          scorerId: userId,
          oversPerInnings: dto.oversPerInnings,
          lastManStands: dto.lastManStands ?? false,
          tossWinnerTeamId: tossWinner.id,
          tossDecision: dto.tossDecision,
          startedAt: new Date(),
        },
      });
      if (count === 0) throw this.changed();
      await tx.matchPlayer.createMany({
        data: chosen.flatMap(({ team, playerIds }) =>
          this.playerRows(matchId, team, playerIds),
        ),
      });
      await tx.innings.create({
        data: {
          matchId,
          number: 1,
          battingTeamId: batting.id,
          bowlingTeamId: bowling.id,
          strikerId: dto.strikerId,
          nonStrikerId: dto.nonStrikerId,
          bowlerId: dto.bowlerId,
        },
      });
    });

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

  // ---------- fixing the playing XI ----------

  async updateLineup(matchId: string, userId: string, dto: UpdateLineupDto) {
    const match = await this.load(matchId);
    const innings = this.assertScoring(match, userId);
    const { host, away } = this.teams(match);
    const team = [host, away].find((t) => t.id === dto.teamId);
    if (!team) throw new BadRequestException('That team is not in this match');

    const current = this.playingXi(match, team);
    const error = lineupError(team.name, dto.playerIds, [
      ...team.members.map((m) => m.id),
      // someone who left the squad today is still allowed to finish the match
      ...current.map((p) => p.id),
    ]);
    if (error) throw new BadRequestException(error);

    const next = new Set(dto.playerIds);
    const locked = lockedPlayers(match.innings);
    const lockedOut = current.find((p) => locked.has(p.id) && !next.has(p.id));
    if (lockedOut) {
      throw new BadRequestException(
        `${lockedOut.name} is already on the scorecard, so they can't be removed`,
      );
    }
    // a smaller side could already be all out without the innings having ended
    const fewest = innings.wickets + (match.lastManStands ? 1 : 2);
    if (innings.battingTeamId === team.id && next.size < fewest) {
      throw new BadRequestException(
        `${team.name} have lost ${innings.wickets} wickets, so they need at least ${fewest} players`,
      );
    }

    const saved = new Set(match.players.map((p) => p.memberId));
    const added = dto.playerIds.filter((id) => !saved.has(id));
    const rows = this.playerRows(matchId, team, added);
    // a match started before XIs were saved: save the other side as well, so
    // that a match always has both XIs or neither
    if (match.players.length === 0) {
      const other = team === host ? away : host;
      rows.push(
        ...this.playerRows(
          matchId,
          other,
          other.members.map((m) => m.id),
        ),
      );
    }
    await this.prisma.$transaction([
      this.prisma.matchPlayer.deleteMany({
        where: { matchId, teamId: team.id, memberId: { notIn: [...next] } },
      }),
      this.prisma.matchPlayer.createMany({ data: rows }),
    ]);
    return this.getState(matchId, userId);
  }

  // ---------- choosing players ----------

  async setPlayers(matchId: string, userId: string, dto: SetPlayersDto) {
    const match = await this.load(matchId);
    const innings = this.assertScoring(match, userId);
    const { batting, bowling } = this.sides(match, innings);
    const battingXi = this.playingXi(match, batting).map((p) => p.id);
    const bowlingXi = this.playingXi(match, bowling).map((p) => p.id);
    const noBallsYet = innings.balls.length === 0;
    const data: Prisma.InningsUpdateInput = {};

    const out = new Set(outBatsmen(innings));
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
      this.assertPlaying(batting, battingXi, id, 'Batsman');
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
      this.assertPlaying(bowling, bowlingXi, dto.bowlerId, 'Bowler');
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

    // the last man may face alone; everyone else needs a partner
    const lone = loneBatsman(this.battingSide(match, innings));
    const strikerId = lone ?? innings.strikerId;
    const nonStrikerId = lone ? null : innings.nonStrikerId;
    if (!strikerId || (!nonStrikerId && !lone)) {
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
      dismissedId = dto.dismissedId ?? strikerId;
      if (dto.wicketType !== 'RUN_OUT' && dismissedId !== strikerId) {
        throw new BadRequestException('Only the striker can be out this way');
      }
      if (dismissedId !== strikerId && dismissedId !== nonStrikerId) {
        throw new BadRequestException(
          'The dismissed batsman must be at the crease',
        );
      }
      if (dto.fielderId) {
        // anyone in the squad can field: substitutes take catches too
        this.assertFielder(match, bowling, dto.fielderId);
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
      { strikerId, nonStrikerId },
      dto.runs,
      dismissedId,
      overEnded,
    );

    const ball = {
      inningsId: innings.id,
      sequence: innings.balls.length + 1,
      overNumber: Math.floor(innings.legalBalls / BALLS_PER_OVER),
      ballInOver: (innings.legalBalls % BALLS_PER_OVER) + 1,
      batsmanId: strikerId,
      nonStrikerId,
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
        await this.lockUnchanged(tx, match);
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
          battingSideSize: this.playingXi(match, batting).length,
          target: innings.target,
          lastManStands: match.lastManStands,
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
    if (resultText) await this.notifyFinished(match, resultText);

    return this.getState(matchId, userId);
  }

  // ---------- retiring ----------

  /**
   * A batsman leaves the crease without being dismissed. Retired hurt is not a
   * wicket and they may return; retired out is a wicket no bowler gets.
   */
  async retire(matchId: string, userId: string, dto: RetireDto) {
    const match = await this.load(matchId);
    const innings = this.assertScoring(match, userId);
    const isOut = dto.isOut ?? false;
    const wickets = innings.wickets + (isOut ? 1 : 0);
    const slot =
      dto.batsmanId === innings.strikerId
        ? ('strikerId' as const)
        : dto.batsmanId === innings.nonStrikerId
          ? ('nonStrikerId' as const)
          : null;
    if (!slot) {
      throw new BadRequestException('Only a batsman at the crease can retire');
    }

    const resultText = await this.prisma.$transaction(async (tx) => {
      await this.lockUnchanged(tx, match);
      // matching on the slot stops a double tap from retiring them twice
      const { count } = await tx.innings.updateMany({
        where: { id: innings.id, [slot]: dto.batsmanId },
        data: { [slot]: null, wickets },
      });
      if (count === 0) {
        throw new ConflictException('That batsman has already left the crease');
      }
      const retirement = await tx.retirement.create({
        data: {
          inningsId: innings.id,
          memberId: dto.batsmanId,
          isOut,
          afterSequence: innings.balls.length,
          strikerId: innings.strikerId,
          nonStrikerId: innings.nonStrikerId,
          bowlerId: innings.bowlerId,
        },
      });
      const { batting } = this.sides(match, innings);
      const allOut =
        isOut &&
        wickets >=
          wicketsToFall(
            this.playingXi(match, batting).length,
            match.lastManStands,
          );
      if (!allOut) return null;
      return this.completeInnings(
        tx,
        match,
        {
          ...innings,
          wickets,
          retirements: [...innings.retirements, retirement],
        },
        innings.balls,
      );
    });
    if (resultText) await this.notifyFinished(match, resultText);
    return this.getState(matchId, userId);
  }

  /** Close the innings when the only batsmen left are hurt and can't return. */
  async endInnings(matchId: string, userId: string) {
    const match = await this.load(matchId);
    const innings = this.assertScoring(match, userId);
    if (!this.canEnd(match, innings)) {
      throw new BadRequestException(
        'An innings can only be ended when every batsman left has retired hurt',
      );
    }
    const resultText = await this.prisma.$transaction(async (tx) => {
      await this.lockUnchanged(tx, match);
      return this.completeInnings(tx, match, innings, innings.balls, true);
    });
    if (resultText) await this.notifyFinished(match, resultText);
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
      await this.lockUnchanged(tx, match);
      let innings = match.innings.at(-1);
      if (!innings) throw new BadRequestException('There is nothing to undo');

      // a fresh second innings: go back into the first innings
      if (!lastAction(innings) && innings.number === 2) {
        await tx.innings.delete({ where: { id: innings.id } });
        innings = match.innings[0];
      }
      const action = lastAction(innings);
      if (!action) throw new BadRequestException('There is nothing to undo');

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

      // the scorer ended it by hand: open it again, the batsmen are still in place
      if (action === 'END_INNINGS') {
        await tx.innings.update({
          where: { id: innings.id },
          data: { status: 'IN_PROGRESS', completedAt: null, endedEarly: false },
        });
        return;
      }

      // someone retired after the last ball: put everyone back where they were
      if (action === 'RETIREMENT') {
        const { id, isOut, strikerId, nonStrikerId, bowlerId } =
          innings.retirements.at(-1)!;
        await tx.retirement.delete({ where: { id } });
        await tx.innings.update({
          where: { id: innings.id },
          data: {
            strikerId,
            nonStrikerId,
            bowlerId,
            // retiring out may have cost a wicket and even ended the innings
            wickets: innings.wickets - (isOut ? 1 : 0),
            status: 'IN_PROGRESS',
            completedAt: null,
          },
        });
        return;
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
          wickets:
            remaining.filter((b) => b.isWicket).length +
            retiredOut(innings.retirements).length,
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

  /**
   * Makes scoring actions wait for each other, and stops one that was worked
   * out from an old score (a double tap, or undo and a new ball together).
   */
  private async lockUnchanged(tx: Tx, match: LoadedMatch) {
    await tx.$queryRaw`SELECT id FROM "Match" WHERE id = ${match.id} FOR UPDATE`;
    const now = await tx.match.findUniqueOrThrow({
      where: { id: match.id },
      select: {
        status: true,
        innings: {
          orderBy: { number: 'asc' },
          select: {
            status: true,
            _count: { select: { balls: true, retirements: true } },
          },
        },
      },
    });
    const same =
      now.status === match.status &&
      now.innings.length === match.innings.length &&
      now.innings.every((inn, i) => {
        const before = match.innings[i];
        return (
          inn.status === before.status &&
          inn._count.balls === before.balls.length &&
          inn._count.retirements === before.retirements.length
        );
      });
    if (!same) throw this.changed();
  }

  private changed() {
    return new ConflictException(
      'The score has just changed. Check the scorecard and try again.',
    );
  }

  private async completeInnings(
    tx: Tx,
    match: LoadedMatch,
    innings: LoadedInnings,
    balls: BallRecord[],
    endedEarly = false,
  ): Promise<string | null> {
    // returns the result text when this innings finished the match, else null
    const { batting, bowling } = this.sides(match, innings);
    const name = this.namer(match);
    const battingXi = this.playingXi(match, batting);
    const members = new Map(
      [...battingXi, ...this.playingXi(match, bowling)].map((p) => [p.id, p]),
    );

    // when ended by hand the batsman still in stays recorded at the crease
    const crease = {
      strikerId: endedEarly ? innings.strikerId : null,
      nonStrikerId: endedEarly ? innings.nonStrikerId : null,
    };
    const bat = battingCard(
      balls,
      name,
      [crease.strikerId, crease.nonStrikerId],
      retiredBatsmen({ ...crease, balls, retirements: innings.retirements }),
      retiredOut(innings.retirements),
    );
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
        endedEarly,
        ...crease,
        // kept so that undoing the early ending restores the bowler too
        bowlerId: endedEarly ? innings.bowlerId : null,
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
      battingXi.length,
      match.lastManStands,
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

  private async notifyFinished(match: LoadedMatch, resultText: string) {
    const { host, away } = this.teams(match);
    await this.notifications.notify(
      squadUserIds([host, away]).map((id) => ({
        userId: id,
        type: 'MATCH_COMPLETED' as const,
        title: 'Match finished',
        body: `${host.name} vs ${away.name}: ${resultText}. Tap to see the scorecard.`,
        matchId: match.id,
      })),
    );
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
      [
        ...host.members,
        ...away.members,
        // last, so the name saved with the match wins
        ...match.players.map((p) => ({ id: p.memberId, name: p.name })),
      ].map((m) => [m.id, m.name]),
    );
    return (id: string | null) => (id ? (names.get(id) ?? 'Unknown') : '');
  }

  private opensAt(match: LoadedMatch) {
    return new Date(
      match.matchDateTime.getTime() - START_WINDOW_MINUTES * 60 * 1000,
    );
  }

  /**
   * Who is playing for a team. Before the start, and for matches played before
   * XIs were saved, that is the whole squad.
   */
  private playingXi(match: LoadedMatch, team: LoadedTeam) {
    const squad = new Map(team.members.map((m) => [m.id, m]));
    const saved = match.players.filter((p) => p.teamId === team.id);
    const players = saved.length
      ? saved.map((p) => ({ id: p.memberId, name: p.name, userId: p.userId }))
      : team.members;
    return players.map(({ id, name, userId }) => {
      const member = squad.get(id); // missing if they have left the squad
      return {
        id,
        name,
        userId,
        role: member ? memberRole(member) : null,
        photo: member?.user?.photo ?? null,
      };
    });
  }

  /** Rows to save for the chosen players, copying name and account. */
  private playerRows(matchId: string, team: LoadedTeam, playerIds: string[]) {
    const chosen = new Set(playerIds);
    return team.members
      .filter((m) => chosen.has(m.id))
      .map((m) => ({
        matchId,
        teamId: team.id,
        memberId: m.id,
        userId: m.userId,
        name: m.name,
      }));
  }

  private assertPlaying(
    team: LoadedTeam,
    xi: string[],
    memberId: string,
    label: string,
  ) {
    if (!xi.includes(memberId)) {
      throw new BadRequestException(
        `${label} must be in ${team.name}'s playing XI`,
      );
    }
  }

  private assertFielder(
    match: LoadedMatch,
    team: LoadedTeam,
    memberId: string,
  ) {
    const allowed = [...team.members, ...this.playingXi(match, team)];
    if (!allowed.some((p) => p.id === memberId)) {
      throw new BadRequestException(`Fielder must be in ${team.name}'s squad`);
    }
  }

  private canEnd(match: LoadedMatch, innings: LoadedInnings) {
    return (
      innings.status === 'IN_PROGRESS' &&
      canEndInnings(this.battingSide(match, innings))
    );
  }

  /** Who is in, out, hurt and still to bat; what the engine's rules need. */
  private battingSide(match: LoadedMatch, innings: LoadedInnings) {
    return {
      strikerId: innings.strikerId,
      nonStrikerId: innings.nonStrikerId,
      side: this.playingXi(match, this.sides(match, innings).batting).map(
        (p) => p.id,
      ),
      out: outBatsmen(innings),
      retired: retiredBatsmen(innings),
      lastManStands: match.lastManStands,
    };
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
    const locked = lockedPlayers(match.innings);
    const team = (t: LoadedTeam) => {
      const players = this.playingXi(match, t);
      const playing = new Set(players.map((p) => p.id));
      return {
        id: t.id,
        name: t.name,
        captainId: t.captainId,
        captainName: t.captain.name,
        // the playing XI; the whole squad until the match starts
        players: players.map(({ userId: _userId, ...p }) => ({
          ...p,
          locked: locked.has(p.id),
        })),
        // in the squad but not playing: they can field, or join the XI late
        substitutes: t.members
          .filter((m) => !playing.has(m.id))
          .map((m) => ({
            id: m.id,
            name: m.name,
            role: memberRole(m),
            photo: m.user?.photo ?? null,
          })),
      };
    };
    const isCaptain = host.captainId === userId || away.captainId === userId;
    const opensAt = this.opensAt(match);

    const innings = match.innings.map((inn) => {
      const balls: BallRecord[] = inn.balls;
      const retired = retiredBatsmen(inn);
      const bat = battingCard(
        balls,
        name,
        [inn.strikerId, inn.nonStrikerId],
        retired,
        retiredOut(inn.retirements),
      ).map((r) => ({ ...r, name: name(r.memberId) }));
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
        outBatsmen: outBatsmen(inn),
        retiredBatsmen: retired,
        canEndInnings: this.canEnd(match, inn),
        // last man stands: he may face the next ball without a partner
        loneBatsmanId:
          inn.status === 'IN_PROGRESS'
            ? loneBatsman(this.battingSide(match, inn))
            : null,
        thisOver: thisOver.map((b) => ({
          label: ballLabel(b),
          isWicket: b.isWicket,
          extraType: b.extraType,
          runs: b.runs + b.extras,
        })),
        batting: bat,
        bowling: bowl,
        fallOfWickets: fallOfWickets(balls, inn.retirements, name),
      };
    });

    // post-match summary (6.8) — only once the result is final
    const summary =
      match.status === 'COMPLETED'
        ? buildMatchSummary({
            teams: [host, away],
            userIds: new Map(
              [host, away]
                .flatMap((t) => this.playingXi(match, t))
                .map((p) => [p.id, p.userId]),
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

    // no ball-by-ball innings when the captains typed the result in, but the
    // team scores they entered can still be shown
    if (summary && match.result?.acceptedAt) {
      summary.innings = enteredTotals(match.result, host.id, away.id).map(
        (t) => ({
          teamId: t.teamId,
          team: t.teamId === host.id ? host.name : away.name,
          score: `${t.runs}/${t.wickets}`,
          overs: oversText(t.legalBalls),
        }),
      );
    }

    return {
      id: match.id,
      status: match.status,
      needsResult: isOverdue(match),
      result: presentResult(match, host, away),
      myCaptainTeamId:
        host.captainId === userId
          ? host.id
          : away.captainId === userId
            ? away.id
            : null,
      // only for the captains, while there is still something to arrange
      opponentCaptain:
        isCaptain &&
        match.status !== 'COMPLETED' &&
        match.status !== 'CANCELLED'
          ? (host.captainId === userId ? away : host).captain
          : null,
      ground: match.ground,
      city: match.matchRequest.city ?? host.city,
      area: match.matchRequest.area,
      mapsLink: match.matchRequest.mapsLink,
      matchDateTime: match.matchDateTime,
      format: match.format,
      oversPerInnings: match.oversPerInnings,
      toss: match.tossWinnerTeamId
        ? { winnerTeamId: match.tossWinnerTeamId, decision: match.tossDecision }
        : null,
      lastManStands: match.lastManStands,
      cancellation:
        match.status === 'CANCELLED'
          ? {
              // null when an admin cancelled it
              team:
                [host, away].find((t) => t.id === match.cancelledByTeamId)
                  ?.name ?? null,
              reason: match.cancelReason,
            }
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
        !match.result &&
        Date.now() >= opensAt.getTime(),
      scoringOpensAt: opensAt,
      innings,
      // what the undo button would take back; an untouched second innings
      // means going back into the first
      lastAction:
        match.innings
          .map((inn) => lastAction(inn))
          .filter((a) => a !== null)
          .at(-1) ?? null,
      currentInnings:
        innings.find((i) => i.status === 'IN_PROGRESS')?.number ?? null,
      summary,
    };
  }
}
