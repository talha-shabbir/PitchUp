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
import { OtpPurpose } from '../../generated/prisma/enums';

export const CODE_TTL_MS = 10 * 60 * 1000; // a code works for 10 minutes
export const RESEND_COOLDOWN_MS = 60 * 1000; // at most one email per minute
export const MAX_ATTEMPTS = 5; // wrong guesses allowed per code

type UserForCode = { id: string; email: string; name: string };

/**
 * Creates, emails and checks the 6-digit codes we send by email.
 * Each code has a purpose (VERIFY_EMAIL or RESET_PASSWORD); a user has at
 * most one code per purpose, and a code only works for its own purpose.
 */
@Injectable()
export class OtpService {
  private readonly logger = new Logger(OtpService.name);

  constructor(
    private prisma: PrismaService,
    private mail: MailService,
  ) {}

  /**
   * Makes a new code for the user, replacing any old one with the same
   * purpose, and emails it. If one was sent less than a minute ago:
   *  - skipIfRecent: true  → do nothing (the earlier code still works)
   *  - otherwise           → 429 "please wait"
   */
  async sendCode(
    user: UserForCode,
    purpose: OtpPurpose,
    { skipIfRecent = false } = {},
  ) {
    const key = { userId_purpose: { userId: user.id, purpose } };
    const existing = await this.prisma.emailOtp.findUnique({ where: key });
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
      where: key,
      create: { userId: user.id, purpose, ...fields },
      update: fields,
    });

    try {
      await this.mail.sendCode(user.email, user.name, code, purpose);
    } catch (err) {
      this.logger.error(`Failed to email code to ${user.email}`, err);
      // Remove the unsent code so the user can retry straight away.
      await this.prisma.emailOtp.deleteMany({
        where: { userId: user.id, purpose },
      });
      throw new ServiceUnavailableException(
        'Could not send the email. Please try again.',
      );
    }
  }

  /** Throws unless `code` is the user's current, unexpired code for `purpose`. */
  async checkCode(userId: string, purpose: OtpPurpose, code: string) {
    const otp = await this.prisma.emailOtp.findUnique({
      where: { userId_purpose: { userId, purpose } },
    });
    if (!otp || otp.expiresAt.getTime() < Date.now()) {
      throw new BadRequestException(EXPIRED_MESSAGE);
    }

    // Count the attempt BEFORE comparing, in one atomic database update.
    // If two guesses arrive at the same moment, both still count, so nobody
    // can sneak past the limit with parallel requests.
    const { count } = await this.prisma.emailOtp.updateMany({
      where: { userId, purpose, attempts: { lt: MAX_ATTEMPTS } },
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

export const EXPIRED_MESSAGE = 'This code has expired. Request a new one.';
