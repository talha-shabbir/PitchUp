import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { AuthenticatedUser } from '../types/authenticated-user';

/**
 * Allows a request only if the logged-in user is an administrator.
 * Always use it AFTER JwtAuthGuard:
 *   @UseGuards(JwtAuthGuard, AdminGuard)
 * JwtAuthGuard answers "who are you?" (401 if unknown),
 * AdminGuard answers "are you allowed here?" (403 if not).
 */
@Injectable()
export class AdminGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context
      .switchToHttp()
      .getRequest<{ user?: AuthenticatedUser }>();

    if (request.user?.isAdmin === true) {
      return true;
    }
    throw new ForbiddenException('Administrator access required');
  }
}
