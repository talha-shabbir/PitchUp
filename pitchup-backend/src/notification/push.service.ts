import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { NewNotification } from './notification.service';

// Expo passes our alerts on to Google (Android) and Apple (iPhone).
const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';
const MAX_PER_REQUEST = 100;
const TIMEOUT_MS = 10_000;

interface Ticket {
  status: 'ok' | 'error';
  message?: string;
  details?: { error?: string };
}

@Injectable()
export class PushService {
  private readonly logger = new Logger(PushService.name);

  constructor(private prisma: PrismaService) {}

  /** One phone belongs to one account: whoever logged in on it last. */
  async register(userId: string, token: string) {
    await this.prisma.pushToken.upsert({
      where: { token },
      create: { token, userId },
      update: { userId },
    });
    return { registered: true };
  }

  async unregister(userId: string, token: string) {
    await this.prisma.pushToken.deleteMany({ where: { userId, token } });
    return { registered: false };
  }

  /** Sends each notification to all phones of its user. Never throws. */
  async send(items: NewNotification[]) {
    try {
      const devices = await this.prisma.pushToken.findMany({
        where: {
          userId: { in: [...new Set(items.map((i) => i.userId))] },
          user: { status: 'ACTIVE' },
        },
      });
      const messages = items.flatMap((item) =>
        devices
          .filter((d) => d.userId === item.userId)
          .map((d) => ({
            to: d.token,
            title: item.title,
            body: item.body,
            sound: 'default',
            channelId: 'default',
            priority: 'high',
            // the app uses this to open the right screen
            data: { type: item.type, matchId: item.matchId ?? null },
          })),
      );
      for (let i = 0; i < messages.length; i += MAX_PER_REQUEST) {
        await this.sendBatch(messages.slice(i, i + MAX_PER_REQUEST));
      }
    } catch (err) {
      this.logger.error('Could not send push alerts', err as Error);
    }
  }

  private async sendBatch(messages: { to: string }[]) {
    const response = await fetch(process.env.EXPO_PUSH_URL ?? EXPO_PUSH_URL, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(messages),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) throw new Error(`Expo answered ${response.status}`);

    // one ticket per message, in the same order
    const { data } = (await response.json()) as { data: Ticket[] };
    const gone: string[] = [];
    data.forEach((ticket, i) => {
      if (ticket.status === 'ok') return;
      if (ticket.details?.error === 'DeviceNotRegistered') {
        gone.push(messages[i].to); // the app was removed from that phone
      } else {
        this.logger.warn(`Push alert refused: ${ticket.message}`);
      }
    });
    if (gone.length) {
      await this.prisma.pushToken.deleteMany({
        where: { token: { in: gone } },
      });
    }
  }
}
