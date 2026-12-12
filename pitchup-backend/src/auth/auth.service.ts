import {
  ConflictException,
  ForbiddenException,
  UnauthorizedException,
  Injectable,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SignupDto } from './dto/signup.dto';
import { LoginDto } from './dto/login.dto';
import { VerifyEmailDto } from './dto/verify-email.dto';
import { ResendCodeDto } from './dto/resend-code.dto';
import * as bcrypt from 'bcrypt';
import { JwtService } from '@nestjs/jwt';
import { AccountStatus } from '../../generated/prisma/enums';
import { EmailVerificationService } from './email-verification.service';

// The app looks for this code to send the user to the "enter code" screen.
export const EMAIL_NOT_VERIFIED = 'EMAIL_NOT_VERIFIED';

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwt: JwtService,
    private verification: EmailVerificationService,
  ) {}

  /**
   * Creates an UNVERIFIED account and emails a 6-digit code.
   * No token is returned: the user must verify their email first.
   */
  async signup(signupDto: SignupDto) {
    const { name, email } = signupDto; // email is already trimmed + lowercased
    const existing = await this.prisma.user.findUnique({ where: { email } });

    if (existing?.emailVerified) {
      throw new ConflictException('Email already in use');
    }

    const password = await bcrypt.hash(signupDto.password, 10);
    let user: { id: string; email: string; name: string };

    if (existing) {
      // An unverified account with this email exists, maybe a typo by its real
      // owner, maybe someone squatting on an address that isn't theirs.
      // Nobody has proved ownership yet, so the new sign-up replaces it.
      user = await this.prisma.user.update({
        where: { id: existing.id },
        data: { name, password },
      });
    } else {
      try {
        user = await this.prisma.user.create({
          data: { name, email, password },
        });
      } catch (err) {
        // Two sign-ups with the same email at the same instant: both passed the
        // findUnique check above, and the database's unique rule stopped one.
        if ((err as { code?: string }).code === 'P2002') {
          throw new ConflictException('Email already in use');
        }
        throw err;
      }
    }

    await this.verification.sendCode(user, { skipIfRecent: true });

    return {
      email: user.email,
      message: `We sent a 6-digit code to ${user.email}.`,
    };
  }

  async login(loginDto: LoginDto) {
    const user = await this.prisma.user.findUnique({
      where: { email: loginDto.email },
    });

    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const passwordMatches = await bcrypt.compare(
      loginDto.password,
      user.password,
    );

    if (!passwordMatches) {
      throw new UnauthorizedException('Invalid credentials');
    }

    // Checked only AFTER the password is correct, so strangers cannot use
    // this message to find out which emails belong to suspended accounts.
    if (user.status === AccountStatus.SUSPENDED) {
      throw new ForbiddenException(
        'This account has been suspended. Please contact support.',
      );
    }

    if (!user.emailVerified) {
      // Make sure they have a working code waiting in their inbox.
      await this.verification.sendCode(user, { skipIfRecent: true });
      throw new ForbiddenException({
        statusCode: 403,
        error: 'Forbidden',
        code: EMAIL_NOT_VERIFIED,
        message: `Please verify your email first. We sent a code to ${user.email}.`,
      });
    }

    return this.issueToken(user);
  }

  /** Checks the emailed code; on success marks the email verified and logs the user in. */
  async verifyEmail(dto: VerifyEmailDto) {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });

    if (!user || !(await bcrypt.compare(dto.password, user.password))) {
      throw new UnauthorizedException('Invalid credentials');
    }

    if (user.status === AccountStatus.SUSPENDED) {
      throw new ForbiddenException(
        'This account has been suspended. Please contact support.',
      );
    }

    if (!user.emailVerified) {
      await this.verification.checkCode(user.id, dto.code);
      // Both writes succeed together or not at all.
      await this.prisma.$transaction([
        this.prisma.user.update({
          where: { id: user.id },
          data: { emailVerified: true },
        }),
        this.prisma.emailOtp.delete({ where: { userId: user.id } }),
      ]);
    }

    return this.issueToken(user);
  }

  /** Emails a fresh code (at most once a minute). */
  async resendCode(dto: ResendCodeDto) {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });

    if (user && !user.emailVerified) {
      await this.verification.sendCode(user);
    }

    // Same answer whether or not the account exists.
    return {
      message: 'If that account needs verifying, a new code is on its way.',
    };
  }

  private async issueToken(user: { id: string; email: string }) {
    const payload = { sub: user.id, email: user.email };
    return { access_token: await this.jwt.signAsync(payload) };
  }
}
