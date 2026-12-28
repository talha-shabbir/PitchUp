import {
  BadRequestException,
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
import { AccountStatus, OtpPurpose } from '../../generated/prisma/enums';
import { EXPIRED_MESSAGE, OtpService } from './otp.service';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';

// The app looks for this code to send the user to the "enter code" screen.
export const EMAIL_NOT_VERIFIED = 'EMAIL_NOT_VERIFIED';

// How long a login lasts. Players stay signed in on their phone; admins can
// suspend accounts and cancel matches, so they must log in again every day.
export const PLAYER_SESSION = '30d';
export const ADMIN_SESSION = '1d';

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwt: JwtService,
    private otp: OtpService,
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

    await this.otp.sendCode(user, OtpPurpose.VERIFY_EMAIL, {
      skipIfRecent: true,
    });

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
      await this.otp.sendCode(user, OtpPurpose.VERIFY_EMAIL, {
        skipIfRecent: true,
      });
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
      await this.otp.checkCode(user.id, OtpPurpose.VERIFY_EMAIL, dto.code);
      // Both writes succeed together or not at all.
      await this.prisma.$transaction([
        this.prisma.user.update({
          where: { id: user.id },
          data: { emailVerified: true },
        }),
        this.prisma.emailOtp.deleteMany({
          where: { userId: user.id, purpose: OtpPurpose.VERIFY_EMAIL },
        }),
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
      await this.otp.sendCode(user, OtpPurpose.VERIFY_EMAIL);
    }

    // Same answer whether or not the account exists.
    return {
      message: 'If that account needs verifying, a new code is on its way.',
    };
  }

  /**
   * Emails a password reset code. Always gives the same answer, so this
   * can't be used to find out which emails have accounts.
   */
  async forgotPassword(dto: ForgotPasswordDto) {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });

    if (user && user.status !== AccountStatus.SUSPENDED) {
      // skipIfRecent: asking twice within a minute just keeps the first code,
      // instead of a 429 that would reveal the account exists.
      await this.otp.sendCode(user, OtpPurpose.RESET_PASSWORD, {
        skipIfRecent: true,
      });
    }

    return {
      message:
        'If an account exists for that email, a reset code is on its way.',
    };
  }

  /**
   * Checks the reset code, saves the new password and logs the user in.
   * Every login token issued before now stops working (see JwtStrategy).
   */
  async resetPassword(dto: ResetPasswordDto) {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });

    // Same error as an expired code, so a stranger can't tell whether
    // the email has an account.
    if (!user || user.status === AccountStatus.SUSPENDED) {
      throw new BadRequestException(EXPIRED_MESSAGE);
    }

    await this.otp.checkCode(user.id, OtpPurpose.RESET_PASSWORD, dto.code);

    const password = await bcrypt.hash(dto.newPassword, 10);
    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: user.id },
        data: {
          password,
          passwordChangedAt: new Date(),
          // The code reached their inbox, so they own this email.
          emailVerified: true,
        },
      }),
      // Used codes are deleted; a pending sign-up code is no longer needed.
      this.prisma.emailOtp.deleteMany({ where: { userId: user.id } }),
      // Every phone is logged out, so none should keep getting alerts.
      this.prisma.pushToken.deleteMany({ where: { userId: user.id } }),
    ]);

    return this.issueToken(user);
  }

  private async issueToken(user: {
    id: string;
    email: string;
    isAdmin: boolean;
  }) {
    const payload = { sub: user.id, email: user.email };
    const expiresIn = user.isAdmin ? ADMIN_SESSION : PLAYER_SESSION;
    return { access_token: await this.jwt.signAsync(payload, { expiresIn }) };
  }
}
