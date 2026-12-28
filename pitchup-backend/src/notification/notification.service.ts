import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationType } from '../../generated/prisma/enums';
import { PushService } from './push.service';

export interface NewNotification {
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  matchId?: string | null;
}

@Injectable()
export class NotificationService {
  private readonly logger = new Logger(NotificationService.name);

  constructor(
    private prisma: PrismaService,
    private push: PushService,
  ) {}

  // Called by other services (challenge, match, scoring) after their action
  // has succeeded. A notification is a side effect: if saving it fails we log
  // it, but we never undo or fail the challenge/match action that caused it.
  async notify(items: NewNotification | NewNotification[]) {
    const data = Array.isArray(items) ? items : [items];
    if (data.length === 0) return;
    try {
      await this.prisma.notification.createMany({ data });
      // not awaited: a slow push service must not hold up the user's action
      void this.push.send(data);
    } catch (err) {
      this.logger.error('Could not save notifications', err as Error);
    }
  }

  findMine(userId: string) {
    return this.prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
  }

  async unreadCount(userId: string) {
    const count = await this.prisma.notification.count({
      where: { userId, readAt: null },
    });
    return { count };
  }

  async markRead(id: string, userId: string) {
    const notification = await this.prisma.notification.findUnique({
      where: { id },
    });
    // someone else's notification looks the same as a missing one,
    // so ids can't be used to probe other users' data
    if (!notification || notification.userId !== userId) {
      throw new NotFoundException('Notification not found');
    }
    if (notification.readAt) return notification;
    return this.prisma.notification.update({
      where: { id },
      data: { readAt: new Date() },
    });
  }

  async markAllRead(userId: string) {
    const { count } = await this.prisma.notification.updateMany({
      where: { userId, readAt: null },
      data: { readAt: new Date() },
    });
    return { count };
  }
}
