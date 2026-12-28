import { AnalysisService } from './analysis.service';
import { AiUnavailable } from './gemini.service';

type Row = {
  id: string;
  dataHash: string;
  report: unknown;
  failed: boolean;
  createdAt: Date;
};

// A small stand-in for the database: `rows` is the Analysis table.
describe('AnalysisService', () => {
  let rows: Row[];
  let runs: number; // change it to change the player's match data
  let inSquad: boolean;
  const write = jest.fn();
  const ai = { available: true, model: 'test', write };

  const inn = (n: number) => ({
    id: `i${n}`,
    match: {
      id: `m${n}`,
      matchDateTime: new Date(2026, 0, n),
      oversPerInnings: 6,
    },
  });
  const makeService = (matches = 3) => {
    const analysis = {
      findFirst: () =>
        Promise.resolve(rows.filter((r) => r.report).at(-1) ?? null),
      // `failed` is only asked for when looking for a report being written
      count: ({ where }: { where: { failed?: boolean } }) =>
        Promise.resolve(
          rows.filter(
            (r) => where.failed === undefined || (!r.failed && !r.report),
          ).length,
        ),
      create: ({ data }: { data: { dataHash: string } }) => {
        const row = {
          id: `r${rows.length}`,
          report: null,
          failed: false,
          createdAt: new Date(),
          ...data,
        };
        rows.push(row);
        return Promise.resolve(row);
      },
      update: ({ where, data }: { where: { id: string }; data: object }) => {
        Object.assign(
          rows.find((r) => r.id === where.id)!,
          data,
        );
        return Promise.resolve();
      },
      deleteMany: ({ where }: { where: { id: string } }) => {
        rows = rows.filter((r) => r.id !== where.id);
        return Promise.resolve();
      },
    };
    const tx = { analysis, $queryRaw: () => Promise.resolve([]) };
    const prisma = {
      analysis,
      $transaction: (work: (t: typeof tx) => unknown) => work(tx),
      user: { findUniqueOrThrow: () => Promise.resolve({ role: 'BATSMAN' }) },
      team: {
        findUnique: () =>
          Promise.resolve({
            captainId: 'captain',
            members: inSquad ? [{ id: 'm' }] : [],
          }),
      },
      match: {
        findMany: () =>
          Promise.resolve(
            Array.from({ length: matches }, () => ({
              oversPerInnings: 6,
              winnerTeamId: 't',
              innings: [{ battingTeamId: 't', balls: [] }],
            })),
          ),
      },
      battingFigure: {
        findMany: () =>
          Promise.resolve(
            Array.from({ length: matches }, (_, n) => ({
              memberId: 'me',
              isOut: true,
              innings: inn(n + 1),
            })),
          ),
      },
      bowlingFigure: { findMany: () => Promise.resolve([]) },
      ball: {
        findMany: () =>
          Promise.resolve([
            {
              inningsId: 'i1',
              sequence: 1,
              overNumber: 0,
              batsmanId: 'me',
              bowlerId: 'b',
              runs,
              extraType: 'NONE',
              extras: 0,
            },
          ]),
      },
    };
    return new AnalysisService(prisma as never, ai as never);
  };
  const point = { title: 'T', text: 'X', factId: 'bat_runs' };
  const good = {
    summary: 'S',
    strengths: [point],
    weaknesses: [],
    tips: [point],
  };
  const httpStatus = (code: number) =>
    expect.objectContaining({ status: code }) as Error;

  beforeEach(() => {
    rows = [];
    runs = 1;
    inSquad = true;
    ai.available = true;
    write.mockReset().mockResolvedValue({ model: 'test', answer: good });
  });

  it('saves the report and does not ask again for the same matches', async () => {
    const service = makeService();
    const first = await service.create('u');
    expect(first.report).toMatchObject({ summary: 'S', upToDate: true });
    expect(first.reportsLeftToday).toBe(2);
    await service.create('u');
    expect(write).toHaveBeenCalledTimes(1);

    runs = 4;
    expect((await service.get('u')).report?.upToDate).toBe(false);
    await service.create('u');
    expect(write).toHaveBeenCalledTimes(2);
  });

  it('stops after three reports a day', async () => {
    const service = makeService();
    for (runs of [1, 2, 3]) await service.create('u');
    runs = 4;
    await expect(service.create('u')).rejects.toEqual(httpStatus(429));
    expect(write).toHaveBeenCalledTimes(3);
  });

  it('refuses a second request while the first is being written', async () => {
    const service = makeService();
    let finish: (answer: unknown) => void = () => {};
    write.mockReturnValue(new Promise((done) => (finish = done)));
    const first = service.create('u');
    await new Promise((done) => setImmediate(done));
    await expect(service.create('u')).rejects.toEqual(httpStatus(409));
    finish({ model: 'test', answer: good });
    await first;
    expect(write).toHaveBeenCalledTimes(1);
  });

  it('counts an unusable answer, but not a failed connection', async () => {
    const service = makeService();
    write.mockResolvedValueOnce({ model: 'test', answer: null });
    await expect(service.create('u')).rejects.toEqual(httpStatus(502));
    expect((await service.get('u')).reportsLeftToday).toBe(2);

    write.mockRejectedValueOnce(new AiUnavailable('down'));
    await expect(service.create('u')).rejects.toEqual(httpStatus(503));
    expect((await service.get('u')).reportsLeftToday).toBe(2);
  });

  it('never asks the AI with too few matches or without a key', async () => {
    await expect(makeService(2).create('u')).rejects.toEqual(httpStatus(400));
    expect((await makeService(2).get('u')).matchesNeeded).toBe(1);
    ai.available = false;
    await expect(makeService().create('u')).rejects.toEqual(httpStatus(503));
    expect(write).not.toHaveBeenCalled();
    // the facts are still there
    expect((await makeService().get('u')).facts.length).toBeGreaterThan(0);
  });

  describe('for a team', () => {
    const won = { title: 'T', text: 'X', factId: 'result_won' };

    it('lets the captain make a report that the squad can read', async () => {
      write.mockResolvedValue({
        model: 'test',
        answer: { summary: 'S', strengths: [won], weaknesses: [], tips: [won] },
      });
      const service = makeService();
      const made = await service.createTeam('t', 'captain');
      expect(made).toMatchObject({ canCreate: true, reportsLeftToday: 2 });
      expect(rows[0]).toMatchObject({ teamId: 't' });
      const seen = await service.getTeam('t', 'player');
      expect(seen.canCreate).toBe(false);
      expect(seen.report).toMatchObject({ summary: 'S', upToDate: true });
    });

    it('does not let a player make one, or an outsider see it', async () => {
      const service = makeService();
      const forbidden = httpStatus(403);
      await expect(service.createTeam('t', 'player')).rejects.toEqual(
        forbidden,
      );
      inSquad = false;
      await expect(service.getTeam('t', 'stranger')).rejects.toEqual(forbidden);
      expect(write).not.toHaveBeenCalled();
    });
  });
});
