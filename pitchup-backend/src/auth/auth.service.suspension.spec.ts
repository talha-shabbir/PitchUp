import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { AuthService } from './auth.service';

describe('AuthService.login and account status', () => {
  const findUnique = jest.fn();
  const signAsync = jest.fn().mockResolvedValue('signed-token');
  let service: AuthService;
  let hash: string;

  beforeAll(async () => {
    hash = await bcrypt.hash('correct-password', 4); // low cost: fast tests
  });

  beforeEach(() => {
    findUnique.mockReset();
    signAsync.mockClear();
    service = new AuthService(
      { user: { findUnique } } as any,
      { signAsync } as any,
      {} as any, // email verification is not used: these users are verified
    );
  });

  const user = (status: string) => ({
    id: 'u1',
    email: 'u1@x.com',
    password: hash,
    status,
    emailVerified: true,
  });

  it('logs in an ACTIVE user and returns a token', async () => {
    findUnique.mockResolvedValue(user('ACTIVE'));
    await expect(
      service.login({ email: 'u1@x.com', password: 'correct-password' }),
    ).resolves.toEqual({ access_token: 'signed-token' });
  });

  it.each([
    ['player', false, '30d'],
    ['admin', true, '1d'],
  ])('gives a %s the right session length', async (_who, isAdmin, expiresIn) => {
    findUnique.mockResolvedValue({ ...user('ACTIVE'), isAdmin });
    await service.login({ email: 'u1@x.com', password: 'correct-password' });
    expect(signAsync).toHaveBeenCalledWith(expect.anything(), { expiresIn });
  });

  it('blocks a SUSPENDED user with the correct password (403) and issues no token', async () => {
    findUnique.mockResolvedValue(user('SUSPENDED'));
    await expect(
      service.login({ email: 'u1@x.com', password: 'correct-password' }),
    ).rejects.toThrow(ForbiddenException);
    expect(signAsync).not.toHaveBeenCalled();
  });

  it('does not reveal suspension to someone with the wrong password (401)', async () => {
    findUnique.mockResolvedValue(user('SUSPENDED'));
    await expect(
      service.login({ email: 'u1@x.com', password: 'wrong-password' }),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('keeps rejecting unknown emails with 401', async () => {
    findUnique.mockResolvedValue(null);
    await expect(
      service.login({ email: 'nobody@x.com', password: 'whatever' }),
    ).rejects.toThrow(UnauthorizedException);
  });
});
