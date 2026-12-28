import { NotFoundException } from '@nestjs/common';
import { NotificationService } from './notification.service';

function setup() {
  const db = {
    notification: {
      createMany: jest.fn().mockResolvedValue({ count: 1 }),
      findMany: jest.fn().mockResolvedValue([]),
      findUnique: jest.fn(),
      count: jest.fn().mockResolvedValue(3),
      update: jest
        .fn()
        .mockImplementation(({ data }: { data: { readAt: Date } }) => ({
          id: 'n1',
          ...data,
        })),
      updateMany: jest.fn().mockResolvedValue({ count: 2 }),
    },
  };
  const send = jest.fn().mockResolvedValue(undefined);
  return {
    db,
    send,
    service: new NotificationService(db as any, { send } as any),
  };
}

const row = {
  userId: 'u1',
  type: 'CHALLENGE_RECEIVED' as const,
  title: 't',
  body: 'b',
};

describe('NotificationService', () => {
  it('saves one or many notifications in a single query', async () => {
    const { db, service } = setup();
    await service.notify(row);
    await service.notify([row, { ...row, userId: 'u2' }]);
    expect(db.notification.createMany).toHaveBeenNthCalledWith(1, {
      data: [row],
    });
    expect(db.notification.createMany).toHaveBeenNthCalledWith(2, {
      data: [row, { ...row, userId: 'u2' }],
    });
  });

  it('also sends saved notifications to phones', async () => {
    const { db, send, service } = setup();
    await service.notify(row);
    expect(send).toHaveBeenCalledWith([row]);
    db.notification.createMany.mockRejectedValueOnce(new Error('db down'));
    await service.notify(row);
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('does nothing for an empty list', async () => {
    const { db, service } = setup();
    await service.notify([]);
    expect(db.notification.createMany).not.toHaveBeenCalled();
  });

  it('never throws when saving fails, so the original action still succeeds', async () => {
    const { db, service } = setup();
    db.notification.createMany.mockRejectedValueOnce(new Error('db down'));
    await expect(service.notify(row)).resolves.toBeUndefined();
  });

  it('counts only unread rows for that user', async () => {
    const { db, service } = setup();
    await expect(service.unreadCount('u1')).resolves.toEqual({ count: 3 });
    expect(db.notification.count).toHaveBeenCalledWith({
      where: { userId: 'u1', readAt: null },
    });
  });

  it('lists the latest 50, newest first, for that user only', async () => {
    const { db, service } = setup();
    await service.findMine('u1');
    expect(db.notification.findMany).toHaveBeenCalledWith({
      where: { userId: 'u1' },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
  });

  it("refuses to mark someone else's notification as read", async () => {
    const { db, service } = setup();
    db.notification.findUnique.mockResolvedValue({
      id: 'n1',
      userId: 'u2',
      readAt: null,
    });
    await expect(service.markRead('n1', 'u1')).rejects.toThrow(
      NotFoundException,
    );
    expect(db.notification.update).not.toHaveBeenCalled();
  });

  it('marks your own unread notification as read', async () => {
    const { db, service } = setup();
    db.notification.findUnique.mockResolvedValue({
      id: 'n1',
      userId: 'u1',
      readAt: null,
    });
    const result = await service.markRead('n1', 'u1');
    expect(result.readAt).toBeInstanceOf(Date);
  });

  it('marks all of a user’s unread notifications as read', async () => {
    const { db, service } = setup();
    await expect(service.markAllRead('u1')).resolves.toEqual({ count: 2 });
    expect(db.notification.updateMany).toHaveBeenCalledWith({
      where: { userId: 'u1', readAt: null },
      data: { readAt: expect.any(Date) as Date },
    });
  });
});
