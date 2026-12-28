import { PushService } from './push.service';

const item = {
  userId: 'u1',
  type: 'CHALLENGE_RECEIVED' as const,
  title: 'New challenge',
  body: 'Lions challenged you',
};

function setup(devices: { token: string; userId: string }[]) {
  const pushToken = {
    findMany: jest.fn().mockResolvedValue(devices),
    deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
  };
  const reply = jest.fn();
  global.fetch = jest.fn(
    (_url: string, init: RequestInit): Promise<Response> => {
      const messages = JSON.parse(init.body as string) as { to: string }[];
      return Promise.resolve({
        ok: true,
        json: () => ({
          data: messages.map((m) => (reply(m) as object) ?? { status: 'ok' }),
        }),
      } as unknown as Response);
    },
  ) as never;
  return { pushToken, reply, service: new PushService({ pushToken } as never) };
}

describe('PushService', () => {
  it('reaches every phone of the user', async () => {
    const { service, reply } = setup([
      { token: 'a', userId: 'u1' },
      { token: 'b', userId: 'u1' },
    ]);
    await service.send([{ ...item, matchId: 'm1' }]);
    expect(reply.mock.calls.map(([m]: [{ to: string }]) => m.to)).toEqual([
      'a',
      'b',
    ]);
    expect(reply).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'New challenge',
        data: { type: 'CHALLENGE_RECEIVED', matchId: 'm1' },
      }),
    );
  });

  it('sends nothing when nobody has a phone registered', async () => {
    const { service } = setup([]);
    await service.send([item]);
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('sends at most 100 at a time', async () => {
    const { service } = setup(
      Array.from({ length: 150 }, (_, i) => ({ token: `t${i}`, userId: 'u1' })),
    );
    await service.send([item]);
    expect(global.fetch).toHaveBeenCalledTimes(2);
  });

  it('forgets a phone that removed the app', async () => {
    const { service, reply, pushToken } = setup([
      { token: 'gone', userId: 'u1' },
      { token: 'here', userId: 'u1' },
    ]);
    reply.mockReturnValueOnce({
      status: 'error',
      details: { error: 'DeviceNotRegistered' },
    });
    await service.send([item]);
    expect(pushToken.deleteMany).toHaveBeenCalledWith({
      where: { token: { in: ['gone'] } },
    });
  });

  it('never throws when Expo can not be reached', async () => {
    const { service } = setup([{ token: 'a', userId: 'u1' }]);
    global.fetch = jest.fn().mockRejectedValue(new Error('offline'));
    await expect(service.send([item])).resolves.toBeUndefined();
  });
});
