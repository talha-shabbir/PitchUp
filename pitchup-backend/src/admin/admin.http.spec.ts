import { INestApplication } from '@nestjs/common';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { JwtStrategy } from '../auth/strategies/jwt.strategy';
import { PrismaService } from '../prisma/prisma.service';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';

const SECRET = 'http-test-secret';

// A tiny in-memory "database". It honours `select` like real Prisma does,
// so if the service forgot to exclude `password`, the test below would fail.
const users: Record<string, any> = {
  admin1: {
    id: 'admin1', name: 'Alice Admin', email: 'alice@x.com',
    password: 'HASH-MUST-NEVER-LEAK', isAdmin: true, status: 'ACTIVE',
    createdAt: new Date('2026-01-01T00:00:00Z'),
  },
  player1: {
    id: 'player1', name: 'Pat Player', email: 'pat@x.com',
    password: 'HASH-MUST-NEVER-LEAK', isAdmin: false, status: 'ACTIVE',
    createdAt: new Date('2026-01-02T00:00:00Z'),
  },
  suspendedAdmin: {
    id: 'suspendedAdmin', name: 'Sam Suspended', email: 'sam@x.com',
    password: 'HASH-MUST-NEVER-LEAK', isAdmin: true, status: 'SUSPENDED',
    createdAt: new Date('2026-01-03T00:00:00Z'),
  },
};


const prismaMock = {
  user: {
    findUnique: jest.fn(async ({ where, select }: any) => {
      const row = users[where.id];
      if (!row) return null;
      if (!select) return row;
      return Object.fromEntries(
        Object.keys(select)
          .filter((key) => select[key])
          .map((key) => [key, row[key]]),
      );
    }),
    count: jest.fn(async () => Object.keys(users).length),
    findMany: jest.fn(async () => []),
  },
  team: {
    count: jest.fn(async () => 3),
    findMany: jest.fn(async () => []),
  },
  matchRequest: {
    count: jest.fn(async () => 5),
    findMany: jest.fn(async () => []),
  },
  match: {
    count: jest.fn(async () => 2),
    findMany: jest.fn(async () => []),
  },
};


describe('GET /admin/me (real JWT + guards, mocked database)', () => {
  let app: INestApplication;
  let jwt: JwtService;

  beforeAll(async () => {
    process.env.JWT_SECRET = SECRET; // read by JwtStrategy when it is created
    const moduleRef = await Test.createTestingModule({
      imports: [PassportModule, JwtModule.register({ secret: SECRET })],
      controllers: [AdminController],
      providers: [
        AdminService,
        JwtStrategy,
        { provide: PrismaService, useValue: prismaMock },
      ],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
    jwt = moduleRef.get(JwtService);
  });


  it('401 for dashboard when no token is sent', async () => {
    await request(app.getHttpServer())
      .get('/admin/dashboard')
      .expect(401);
  });

  it('403 for dashboard when a non-admin user sends a valid token', async () => {
    await request(app.getHttpServer())
      .get('/admin/dashboard')
      .set('Authorization', `Bearer ${tokenFor('player1')}`)
      .expect(403);
  });

  it('returns dashboard statistics to an authenticated admin without sensitive user data', async () => {
    const res = await request(app.getHttpServer())
      .get('/admin/dashboard')
      .set('Authorization', `Bearer ${tokenFor('admin1')}`)
      .expect(200);

    expect(res.body.stats).toEqual({
      totalUsers: 3,
      totalTeams: 3,
      totalMatchRequests: 5,
      completedMatches: 2,
    });

    expect(res.body.chart).toHaveLength(7);
    expect(res.body).toHaveProperty('recentActivity');
    expect(JSON.stringify(res.body)).not.toContain('HASH-MUST-NEVER-LEAK');
  });

  afterAll(async () => {
    await app.close();
  });

  const tokenFor = (id: string) =>
    jwt.sign({ sub: id, email: users[id]?.email ?? 'x@x.com' });

  it('401 when no token is sent', async () => {
    await request(app.getHttpServer()).get('/admin/me').expect(401);
  });

  it('401 for a token signed with the wrong secret (tampered)', async () => {
    const forged = new JwtService({ secret: 'attacker-secret' }).sign({
      sub: 'admin1', email: 'alice@x.com',
    });
    await request(app.getHttpServer())
      .get('/admin/me')
      .set('Authorization', `Bearer ${forged}`)
      .expect(401);
  });

  it('401 for an expired token', async () => {
    const expired = jwt.sign({
      sub: 'admin1', email: 'alice@x.com',
      exp: Math.floor(Date.now() / 1000) - 60,
    });
    await request(app.getHttpServer())
      .get('/admin/me')
      .set('Authorization', `Bearer ${expired}`)
      .expect(401);
  });

  it('403 for a valid token that belongs to a NON-admin user', async () => {
    await request(app.getHttpServer())
      .get('/admin/me')
      .set('Authorization', `Bearer ${tokenFor('player1')}`)
      .expect(403);
  });

  it('401 for a SUSPENDED admin who still holds an unexpired token', async () => {
    await request(app.getHttpServer())
      .get('/admin/me')
      .set('Authorization', `Bearer ${tokenFor('suspendedAdmin')}`)
      .expect(401);
  });

  it('401 when the token refers to a user that does not exist', async () => {
    const ghost = jwt.sign({ sub: 'does-not-exist', email: 'g@x.com' });
    await request(app.getHttpServer())
      .get('/admin/me')
      .set('Authorization', `Bearer ${ghost}`)
      .expect(401);
  });

  it('200 for an active administrator, and the password hash is never returned', async () => {
    const res = await request(app.getHttpServer())
      .get('/admin/me')
      .set('Authorization', `Bearer ${tokenFor('admin1')}`)
      .expect(200);

    expect(res.body).toMatchObject({
      id: 'admin1', name: 'Alice Admin', email: 'alice@x.com', isAdmin: true,
    });
    expect(res.body).not.toHaveProperty('password');
    expect(JSON.stringify(res.body)).not.toContain('HASH-MUST-NEVER-LEAK');
  });
});
