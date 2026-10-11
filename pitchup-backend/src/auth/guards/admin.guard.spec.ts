import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { AdminGuard } from './admin.guard';

function contextWithUser(user: unknown): ExecutionContext {
  return {
    switchToHttp: () => ({ getRequest: () => ({ user }) }),
  } as unknown as ExecutionContext;
}

describe('AdminGuard', () => {
  const guard = new AdminGuard();

  it('allows an administrator', () => {
    const ctx = contextWithUser({ userId: '1', email: 'a@x.com', isAdmin: true });
    expect(guard.canActivate(ctx)).toBe(true);
  });

  it('rejects a normal user with 403', () => {
    const ctx = contextWithUser({ userId: '2', email: 'b@x.com', isAdmin: false });
    expect(() => guard.canActivate(ctx)).toThrow(ForbiddenException);
  });

  it('rejects when there is no user on the request', () => {
    expect(() => guard.canActivate(contextWithUser(undefined))).toThrow(
      ForbiddenException,
    );
  });

  it('does not treat truthy non-boolean values as admin', () => {
    const ctx = contextWithUser({ userId: '3', email: 'c@x.com', isAdmin: 'true' });
    expect(() => guard.canActivate(ctx)).toThrow(ForbiddenException);
  });
});
