import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { randomInt } from 'crypto';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service';
import { MailService } from '../mail/mail.service';

export const CODE_TTL_MS = 10 * 60 * 1000; // a code works for 10 minutes
export const RESEND_COOLDOWN_MS = 60 * 1000; // at most one email per minute
export const MAX_ATTEMPTS = 5; // wrong guesses allowed per code

type UserForCode = { id: string; email: string; name: string };

/**
 * Creates, emails and checks the 6-digit codes that prove a user owns
 * their email address.
 */
@Injectable()
export class EmailVerificationService {
  private readonly logger = new Logger(EmailVerificationService.name);

  constructor(
    private prisma: PrismaService,
    private mail: MailService,
  ) {}

  /**
   * Makes a new code for the user, replacing any old one, and emails it.
   * If a code was sent less than a minute ago:
   *  - skipIfRecent: true  → do nothing (the earlier code still works)
   *  - otherwise           → 429 "please wait"
   */
  async sendCode(user: UserForCode, { skipIfRecent = false } = {}) {
    const existing = await this.prisma.emailOtp.findUnique({
      where: { userId: user.id },
    });
    if (existing) {
      const waitMs =
        existing.lastSentAt.getTime() + RESEND_COOLDOWN_MS - Date.now();
      if (waitMs > 0) {
        if (skipIfRecent) return;
        throw new HttpException(
          `Please wait ${Math.ceil(waitMs / 1000)} seconds before requesting a new code.`,
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }
    }

    // crypto.randomInt is cryptographically secure; Math.random() is not.
    const code = randomInt(0, 1_000_000).toString().padStart(6, '0');
    const codeHash = await bcrypt.hash(code, 10);
    const now = new Date();
    const fields = {
      codeHash,
      expiresAt: new Date(now.getTime() + CODE_TTL_MS),
      attempts: 0,
      lastSentAt: now,
    };
    await this.prisma.emailOtp.upsert({
      where: { userId: user.id },
      create: { userId: user.id, ...fields },
      update: fields,
    });

    try {
      await this.mail.sendVerificationCode(user.email, user.name, code);
    } catch (err) {
      this.logger.error(`Failed to email code to ${user.email}`, err);
      // Remove the unsent code so the user can retry straight away.
      await this.prisma.emailOtp.deleteMany({ where: { userId: user.id } });
      throw new ServiceUnavailableException(
        'Could not send the verification email. Please try again.',
      );
    }
  }

  /** Throws unless `code` is the user's current, unexpired code. */
  async checkCode(userId: string, code: string) {
    const otp = await this.prisma.emailOtp.findUnique({ where: { userId } });
    if (!otp || otp.expiresAt.getTime() < Date.now()) {
      throw new BadRequestException(
        'This code has expired. Request a new one.',
      );
    }

    // Count the attempt BEFORE comparing, in one atomic database update.
    // If two guesses arrive at the same moment, both still count, so nobody
    // can sneak past the limit with parallel requests.
    const { count } = await this.prisma.emailOtp.updateMany({
      where: { userId, attempts: { lt: MAX_ATTEMPTS } },
      data: { attempts: { increment: 1 } },
    });
    if (count === 0) {
      throw new BadRequestException(
        'Too many wrong attempts. Request a new code.',
      );
    }

    if (!(await bcrypt.compare(code, otp.codeHash))) {
      const left = MAX_ATTEMPTS - (otp.attempts + 1);
      throw new BadRequestException(
        left > 0
          ? `Incorrect code. ${left} attempt${left === 1 ? '' : 's'} left.`
          : 'Too many wrong attempts. Request a new code.',
      );
    }
  }
}
