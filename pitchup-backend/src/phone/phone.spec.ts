import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { UpdateProfileDto } from '../user/dto/update-profile.dto';
import { UserService } from '../user/user.service';
import { requirePhone, tidyPhone } from './phone';

describe('tidyPhone', () => {
  it.each([
    '0300 1234567',
    '0300-1234567',
    '3001234567',
    '923001234567',
    '+92 300 1234567',
    '+92 (0)300 1234567',
    '0092 300 1234567',
  ])('writes "%s" as +923001234567', (raw) => {
    expect(tidyPhone(raw)).toBe('+923001234567');
  });

  it('keeps a foreign number', () => {
    expect(tidyPhone('+44 7911 123456')).toBe('+447911123456');
    expect(tidyPhone('+39 123 456 78')).toBe('+3912345678');
  });
});

describe('phone in the profile', () => {
  const isValid = (phone: string | null) =>
    validateSync(plainToInstance(UpdateProfileDto, { phone })).length === 0;

  it.each(['0300 1234567', '+44 7911 123456', '', null])(
    'accepts %p',
    (phone) => expect(isValid(phone)).toBe(true),
  );

  // too short, a landline, too long, no country code, letters
  it.each(['0300 12345', '051 1234567', '0300 12345678', '7911123456', 'abc'])(
    'refuses "%s"',
    (phone) => expect(isValid(phone)).toBe(false),
  );
});

describe('requirePhone', () => {
  const check = (user: object | null) =>
    requirePhone(
      { user: { findUnique: jest.fn().mockResolvedValue(user) } } as never,
      'u1',
    );

  it('lets a captain with a number go on', async () => {
    await expect(check({ phone: '+923001234567' })).resolves.toBeUndefined();
  });

  it('tells the app to ask when there is none', async () => {
    await expect(check({ phone: null })).rejects.toMatchObject({
      response: { code: 'PHONE_REQUIRED' },
    });
  });
});

describe('removing the number', () => {
  const save = (phoneBefore: string | null, teams: number) => {
    const prisma = {
      user: {
        findUnique: jest.fn().mockResolvedValue({
          phone: phoneBefore,
        }),
        update: jest.fn(),
      },
      team: { count: jest.fn().mockResolvedValue(teams) },
      teamMember: { updateMany: jest.fn() },
      $transaction: jest.fn().mockResolvedValue([{ id: 'u1' }]),
    };
    return new UserService(prisma as never, {} as never).updateProfile(
      { phone: null },
      'u1',
    );
  };

  it('is refused for a captain', async () => {
    await expect(save('+923001234567', 1)).rejects.toThrow('phone number');
  });

  it('is fine for a player, and for a captain who never had one', async () => {
    await expect(save('+923001234567', 0)).resolves.toEqual({ id: 'u1' });
    await expect(save(null, 1)).resolves.toEqual({ id: 'u1' });
  });
});
