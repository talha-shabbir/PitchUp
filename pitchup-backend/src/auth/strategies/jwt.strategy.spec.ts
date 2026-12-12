import { UnauthorizedException } from '@nestjs/common';
import { JwtStrategy } from './jwt.strategy';

describe('JwtStrategy.validate', () => {
  const findUnique = jest.fn();
  let strategy: JwtStrategy;

  beforeAll(() => {
    process.env.JWT_SECRET = 'unit-test-secret';
  });

  beforeEach(() => {
    findUnique.mockReset();
    strategy = new JwtStrategy({ user: { findUnique } } as any);
  });

  it('returns the user built from the database for an ACTIVE account', async () => {
    findUnique.mockResolvedValue({
      id: 'u1',
      email: 'u1@x.com',
      isAdmin: true,
      status: 'ACTIVE',
    });
    await expect(
      strategy.validate({ sub: 'u1', email: 'old-email-in-token@x.com' }),
    ).resolves.toEqual({ userId: 'u1', email: 'u1@x.com', isAdmin: true });
  });

  it('rejects a SUSPENDED account even though its token is still valid', async () => {
    findUnique.mockResolvedValue({
      id: 'u1',
      email: 'u1@x.com',
      isAdmin: false,
      status: 'SUSPENDED',
    });
    await expect(
      strategy.validate({ sub: 'u1', email: 'u1@x.com' }),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('rejects a token whose user no longer exists', async () => {
    findUnique.mockResolvedValue(null);
    await expect(
      strategy.validate({ sub: 'ghost', email: 'g@x.com' }),
    ).rejects.toThrow(UnauthorizedException);
  });

  describe('after a password reset', () => {
    const resetAt = new Date('2026-12-12T10:00:00Z');
    const resetSec = resetAt.getTime() / 1000;
    beforeEach(() =>
      findUnique.mockResolvedValue({
        id: 'u1',
        email: 'u1@x.com',
        isAdmin: false,
        status: 'ACTIVE',
        passwordChangedAt: resetAt,
      }),
    );

    it('rejects a token issued before the reset (logs out other devices)', async () => {
      await expect(
        strategy.validate({ sub: 'u1', email: 'u1@x.com', iat: resetSec - 60 }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('accepts a token issued in the same second as the reset or later', async () => {
      await expect(
        strategy.validate({ sub: 'u1', email: 'u1@x.com', iat: resetSec }),
      ).resolves.toMatchObject({ userId: 'u1' });
    });
  });

  it('never selects the password column', async () => {
    findUnique.mockResolvedValue({
      id: 'u1',
      email: 'u1@x.com',
      isAdmin: false,
      status: 'ACTIVE',
    });
    await strategy.validate({ sub: 'u1', email: 'u1@x.com' });
    const args = findUnique.mock.calls[0][0];
    expect(args.select).toBeDefined();
    expect(args.select.password).toBeUndefined();
  });
});
