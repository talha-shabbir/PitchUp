import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { JwtModule } from '@nestjs/jwt';
import request from 'supertest';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { OtpService, MAX_ATTEMPTS } from './otp.service';
import { PrismaService } from '../prisma/prisma.service';
import { MailService } from '../mail/mail.service';

/**
 * The emailed-code flows over real HTTP:
 *  - sign-up → email code → verify → login
 *  - forgot password → email code → reset → login with the new password
 * Real: ValidationPipe, controller, services, bcrypt, JWT.
 * Fake: the database (an in-memory map) and the mailer (records codes).
 */

type User = {
  id: string;
  name: string;
  email: string;
  password: string;
  status: 'ACTIVE' | 'SUSPENDED';
  emailVerified: boolean;
  passwordChangedAt?: Date;
};
type Otp = {
  userId: string;
  purpose: 'VERIFY_EMAIL' | 'RESET_PASSWORD';
  codeHash: string;
  expiresAt: Date;
  attempts: number;
  lastSentAt: Date;
};

function makeFakePrisma() {
  const users = new Map<string, User>(); // by id
  const otps = new Map<string, Otp>(); // by "userId:purpose"
  const otpKey = (w: any) =>
    w.userId_purpose
      ? `${w.userId_purpose.userId}:${w.userId_purpose.purpose}`
      : `${w.userId}:${w.purpose}`;
  // deleteMany: by userId (+ purpose if given)
  const deleteOtps = (w: any) => {
    let count = 0;
    for (const [k, o] of otps) {
      if (o.userId === w.userId && (!w.purpose || o.purpose === w.purpose)) {
        otps.delete(k);
        count++;
      }
    }
    return { count };
  };
  let nextId = 1;
  const byEmail = (email: string) =>
    [...users.values()].find((u) => u.email === email) ?? null;

  return {
    users,
    otps,
    user: {
      findUnique: async ({ where }: any) => byEmail(where.email),
      create: async ({ data }: any) => {
        if (byEmail(data.email))
          throw Object.assign(new Error(), { code: 'P2002' });
        const user: User = {
          id: `u${nextId++}`,
          status: 'ACTIVE',
          emailVerified: false,
          ...data,
        };
        users.set(user.id, user);
        return user;
      },
      update: async ({ where, data }: any) => {
        const user = { ...users.get(where.id)!, ...data };
        users.set(user.id, user);
        return user;
      },
    },
    pushToken: { deleteMany: async () => ({ count: 0 }) },
    emailOtp: {
      // Return a copy, like real Prisma does (not the stored object itself).
      findUnique: async ({ where }: any) => {
        const otp = otps.get(otpKey(where));
        return otp ? { ...otp } : null;
      },
      upsert: async ({ where, create, update }: any) => {
        const old = otps.get(otpKey(where));
        const otp = old ? { ...old, ...update } : { attempts: 0, ...create };
        otps.set(otpKey(where), otp);
        return otp;
      },
      updateMany: async ({ where }: any) => {
        const otp = otps.get(otpKey(where));
        if (!otp || otp.attempts >= where.attempts.lt) return { count: 0 };
        otp.attempts += 1;
        return { count: 1 };
      },
      deleteMany: async ({ where }: any) => deleteOtps(where),
    },
    $transaction: (ops: Promise<unknown>[]) => Promise.all(ops),
  };
}

describe('Emailed codes (HTTP)', () => {
  let app: INestApplication;
  let db: ReturnType<typeof makeFakePrisma>;
  const sentCodes: Record<string, string> = {}; // last code emailed, by address
  const mail = {
    sendCode: jest.fn(
      async (to: string, _n: string, code: string, _purpose: string) => {
        sentCodes[to] = code;
      },
    ),
  };

  const post = (path: string, body: object) =>
    request(app.getHttpServer()).post(`/auth/${path}`).send(body);
  const signup = (email = 'Ali@Gmail.com ', password = 'password123') =>
    post('signup', { name: '  Ali Khan ', email, password });
  const wrongCode = (code: string) => (code === '000000' ? '111111' : '000000');
  // Pretend the last email was sent long ago, so the 60s cooldown is over.
  const endCooldown = () =>
    db.otps.forEach((o) => (o.lastSentAt = new Date(0)));

  beforeEach(async () => {
    db = makeFakePrisma();
    mail.sendCode.mockClear();
    const moduleRef = await Test.createTestingModule({
      imports: [JwtModule.register({ secret: 'test-secret' })],
      controllers: [AuthController],
      providers: [
        AuthService,
        OtpService,
        { provide: PrismaService, useValue: db },
        { provide: MailService, useValue: mail },
      ],
    }).compile();
    app = moduleRef.createNestApplication();
    // Same settings as main.ts
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
  });

  afterEach(() => app.close());

  it('signup saves a trimmed, lowercased, unverified account, emails a code, and gives no token', async () => {
    const res = await signup().expect(201);

    expect(res.body.access_token).toBeUndefined();
    expect(res.body.email).toBe('ali@gmail.com');
    const [user] = [...db.users.values()];
    expect(user).toMatchObject({
      name: 'Ali Khan',
      email: 'ali@gmail.com',
      emailVerified: false,
    });
    expect(sentCodes['ali@gmail.com']).toMatch(/^\d{6}$/);
    // Only a hash is stored, never the code itself.
    expect(db.otps.get(`${user.id}:VERIFY_EMAIL`)!.codeHash).not.toContain(
      sentCodes['ali@gmail.com'],
    );
  });

  it('rejects a blank name', async () => {
    await post('signup', {
      name: '   ',
      email: 'a@x.com',
      password: 'password123',
    }).expect(400);
  });

  it('login before verifying → 403 EMAIL_NOT_VERIFIED, no token', async () => {
    await signup();
    const res = await post('login', {
      email: 'ali@gmail.com',
      password: 'password123',
    }).expect(403);
    expect(res.body.code).toBe('EMAIL_NOT_VERIFIED');
    expect(res.body.access_token).toBeUndefined();
  });

  it('the right code + password verifies the email and logs in; later logins work with any email case', async () => {
    await signup();
    const code = sentCodes['ali@gmail.com'];

    const res = await post('verify-email', {
      email: 'ALI@gmail.com',
      code,
      password: 'password123',
    }).expect(200);
    expect(res.body.access_token).toEqual(expect.any(String));
    expect([...db.users.values()][0].emailVerified).toBe(true);
    expect(db.otps.size).toBe(0); // used code is deleted

    await post('login', {
      email: 'ALI@GMAIL.COM',
      password: 'password123',
    }).expect(201);
  });

  it('a wrong code says how many attempts are left; after the limit even the right code fails', async () => {
    await signup();
    const code = sentCodes['ali@gmail.com'];

    const first = await post('verify-email', {
      email: 'ali@gmail.com',
      code: wrongCode(code),
      password: 'password123',
    }).expect(400);
    expect(first.body.message).toBe(
      `Incorrect code. ${MAX_ATTEMPTS - 1} attempts left.`,
    );

    for (let i = 1; i < MAX_ATTEMPTS; i++) {
      await post('verify-email', {
        email: 'ali@gmail.com',
        code: wrongCode(code),
        password: 'password123',
      }).expect(400);
    }
    const locked = await post('verify-email', {
      email: 'ali@gmail.com',
      code,
      password: 'password123',
    }).expect(400);
    expect(locked.body.message).toMatch(/Too many wrong attempts/);
  });

  it('an expired code is rejected', async () => {
    await signup();
    db.otps.forEach((o) => (o.expiresAt = new Date(Date.now() - 1000)));
    const res = await post('verify-email', {
      email: 'ali@gmail.com',
      code: sentCodes['ali@gmail.com'],
      password: 'password123',
    }).expect(400);
    expect(res.body.message).toMatch(/expired/);
  });

  it('the right code with the wrong password is rejected (401)', async () => {
    await signup();
    await post('verify-email', {
      email: 'ali@gmail.com',
      code: sentCodes['ali@gmail.com'],
      password: 'not-my-password',
    }).expect(401);
    expect([...db.users.values()][0].emailVerified).toBe(false);
  });

  it('a verified email cannot be signed up again, whatever the letter case (409)', async () => {
    await signup();
    await post('verify-email', {
      email: 'ali@gmail.com',
      code: sentCodes['ali@gmail.com'],
      password: 'password123',
    }).expect(200);
    await signup('ALI@gmail.com', 'other-password').expect(409);
  });

  it('an UNverified email can be signed up again; the new password replaces the old one', async () => {
    await signup('ali@gmail.com', 'squatter-pass');
    await signup('ali@gmail.com', 'owners-pass').expect(201);
    expect(db.users.size).toBe(1);

    const code = sentCodes['ali@gmail.com'];
    await post('verify-email', {
      email: 'ali@gmail.com',
      code,
      password: 'squatter-pass',
    }).expect(401);
    await post('verify-email', {
      email: 'ali@gmail.com',
      code,
      password: 'owners-pass',
    }).expect(200);
  });

  it('resend is limited to once a minute, then sends a new code that replaces the old one', async () => {
    await signup();
    const oldCode = sentCodes['ali@gmail.com'];

    await post('resend-code', { email: 'ali@gmail.com' }).expect(429);

    endCooldown();
    await post('resend-code', { email: 'ali@gmail.com' }).expect(200);
    const newCode = sentCodes['ali@gmail.com'];
    expect(mail.sendCode).toHaveBeenCalledTimes(2);

    if (newCode !== oldCode) {
      await post('verify-email', {
        email: 'ali@gmail.com',
        code: oldCode,
        password: 'password123',
      }).expect(400);
    }
    await post('verify-email', {
      email: 'ali@gmail.com',
      code: newCode,
      password: 'password123',
    }).expect(200);
  });

  it('resend gives the same answer for an unknown email', async () => {
    const res = await post('resend-code', { email: 'nobody@x.com' }).expect(
      200,
    );
    expect(res.body.message).toMatch(/new code/);
    expect(mail.sendCode).not.toHaveBeenCalled();
  });

  it('if the email fails to send → 503, and the unsent code is removed so the user can retry at once', async () => {
    mail.sendCode.mockRejectedValueOnce(new Error('SMTP down'));
    await signup().expect(503);
    expect(db.otps.size).toBe(0);

    await post('resend-code', { email: 'ali@gmail.com' }).expect(200); // no 429
  });

  describe('forgot / reset password', () => {
    // A verified user "ali@gmail.com" with password "old-password".
    const verifiedUser = async () => {
      await signup('ali@gmail.com', 'old-password');
      await post('verify-email', {
        email: 'ali@gmail.com',
        code: sentCodes['ali@gmail.com'],
        password: 'old-password',
      }).expect(200);
      mail.sendCode.mockClear();
    };
    const forgot = (email = 'ALI@gmail.com') =>
      post('forgot-password', { email });
    const reset = (code: string, newPassword = 'new-password') =>
      post('reset-password', { email: 'ali@gmail.com', code, newPassword });

    it('emails a RESET_PASSWORD code; the right code sets the new password and logs in', async () => {
      await verifiedUser();
      await forgot().expect(200);
      expect(mail.sendCode).toHaveBeenCalledWith(
        'ali@gmail.com',
        'Ali Khan',
        expect.stringMatching(/^\d{6}$/),
        'RESET_PASSWORD',
      );

      const res = await reset(sentCodes['ali@gmail.com']).expect(200);
      expect(res.body.access_token).toEqual(expect.any(String));
      const [user] = [...db.users.values()];
      expect(user.passwordChangedAt).toBeInstanceOf(Date);
      expect(db.otps.size).toBe(0); // the used code is deleted

      await post('login', {
        email: 'ali@gmail.com',
        password: 'old-password',
      }).expect(401);
      await post('login', {
        email: 'ali@gmail.com',
        password: 'new-password',
      }).expect(201);
    });

    it('gives the same answer for an unknown email and sends nothing', async () => {
      await verifiedUser();
      const known = await forgot('ali@gmail.com').expect(200);
      const unknown = await forgot('nobody@x.com').expect(200);
      expect(unknown.body).toEqual(known.body);
      expect(mail.sendCode).toHaveBeenCalledTimes(1);
    });

    it('asking again within a minute keeps the first code instead of a 429', async () => {
      await verifiedUser();
      await forgot().expect(200);
      await forgot().expect(200);
      expect(mail.sendCode).toHaveBeenCalledTimes(1);
    });

    it('a sign-up code cannot be used to reset a password', async () => {
      await signup('ali@gmail.com', 'old-password'); // unverified: has a VERIFY_EMAIL code
      const res = await reset(sentCodes['ali@gmail.com']).expect(400);
      expect(res.body.message).toMatch(/expired/);
    });

    it('wrong reset codes are limited like sign-up codes', async () => {
      await verifiedUser();
      await forgot().expect(200);
      const code = sentCodes['ali@gmail.com'];
      for (let i = 0; i < MAX_ATTEMPTS; i++) {
        await reset(wrongCode(code)).expect(400);
      }
      const locked = await reset(code).expect(400);
      expect(locked.body.message).toMatch(/Too many wrong attempts/);
    });

    it('an unknown email gets the same error as an expired code', async () => {
      const res = await post('reset-password', {
        email: 'nobody@x.com',
        code: '123456',
        newPassword: 'new-password',
      }).expect(400);
      expect(res.body.message).toMatch(/expired/);
    });

    it('rejects a new password shorter than 8 characters', async () => {
      await verifiedUser();
      await forgot().expect(200);
      await reset(sentCodes['ali@gmail.com'], 'short').expect(400);
    });

    it('resetting also verifies an unverified email (the code proved ownership)', async () => {
      await signup('ali@gmail.com', 'forgot-this');
      endCooldown();
      await forgot().expect(200);
      await reset(sentCodes['ali@gmail.com']).expect(200);
      expect([...db.users.values()][0].emailVerified).toBe(true);
      await post('login', {
        email: 'ali@gmail.com',
        password: 'new-password',
      }).expect(201);
    });

    it('does not send a reset code to a suspended account', async () => {
      await verifiedUser();
      [...db.users.values()][0].status = 'SUSPENDED';
      await forgot().expect(200);
      expect(mail.sendCode).not.toHaveBeenCalled();
    });
  });
});
