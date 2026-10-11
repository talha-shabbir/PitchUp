import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { PrismaService } from '../../prisma/prisma.service';
import { AccountStatus } from '../../../generated/prisma/enums';
import { AuthenticatedUser } from '../types/authenticated-user';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(private prisma: PrismaService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: process.env.JWT_SECRET!,
    });
  }

  // Runs after the token signature and expiry were verified.
  // We load the user so that a suspended or deleted account is rejected
  // immediately, even if its token has not expired yet.
  async validate(payload: {
    sub: string;
    email: string;
  }): Promise<AuthenticatedUser> {
    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      select: { id: true, email: true, isAdmin: true, status: true },
    });

    if (!user || user.status === AccountStatus.SUSPENDED) {
      throw new UnauthorizedException();
    }

    return { userId: user.id, email: user.email, isAdmin: user.isAdmin };
  }
}
