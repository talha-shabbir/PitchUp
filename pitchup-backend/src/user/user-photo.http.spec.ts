import { ExecutionContext, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { existsSync, mkdtempSync, readdirSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import request from 'supertest';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PrismaService } from '../prisma/prisma.service';
import { MAX_PHOTO_BYTES, PhotoStorage } from './photo-storage';
import { UserController } from './user.controller';
import { UserService } from './user.service';

/**
 * Profile pictures over real HTTP, saved to a temporary folder.
 * Fake: the login check and the database (one user).
 */
const jpeg = (size = 100) =>
  Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(size)]);

describe('Profile photo (HTTP)', () => {
  let app: INestApplication;
  let dir: string;
  let user: { photo: string | null };
  const update = jest.fn();
  const oldUploadsDir = process.env.UPLOADS_DIR;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [UserController],
      providers: [
        UserService,
        PhotoStorage,
        {
          provide: PrismaService,
          useValue: {
            user: { findUniqueOrThrow: () => Promise.resolve(user), update },
          },
        },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({
        canActivate: (ctx: ExecutionContext) => {
          ctx.switchToHttp().getRequest().user = { userId: 'u1' };
          return true;
        },
      })
      .compile();
    app = moduleRef.createNestApplication();
    await app.init();
  });

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'pitchup-photos-'));
    process.env.UPLOADS_DIR = dir;
    user = { photo: null };
    update.mockReset().mockImplementation(({ data }) => {
      user = { ...user, ...data };
      return Promise.resolve(user);
    });
  });
  afterEach(() => rmSync(dir, { recursive: true, force: true }));
  afterAll(async () => {
    if (oldUploadsDir === undefined) delete process.env.UPLOADS_DIR;
    else process.env.UPLOADS_DIR = oldUploadsDir;
    await app.close();
  });

  const upload = (data: Buffer, filename = 'me.jpg') =>
    request(app.getHttpServer())
      .post('/user/photo')
      .attach('photo', data, { filename, contentType: 'image/jpeg' });

  it('saves the photo under a random name and stores that name', async () => {
    const res = await upload(jpeg(), '../../evil.jpg').expect(201);
    expect(res.body.photo).toMatch(/^[0-9a-f-]{36}\.jpg$/);
    expect(user.photo).toBe(res.body.photo);
    expect(readdirSync(dir)).toEqual([res.body.photo]);
  });

  it('deletes the old file when the photo is replaced', async () => {
    const first = (await upload(jpeg()).expect(201)).body.photo;
    const second = (await upload(jpeg()).expect(201)).body.photo;
    expect(second).not.toBe(first);
    expect(readdirSync(dir)).toEqual([second]);
  });

  it('removes the photo and its file', async () => {
    const { photo } = (await upload(jpeg()).expect(201)).body;
    await request(app.getHttpServer())
      .delete('/user/photo')
      .expect(200, { photo: null });
    expect(user.photo).toBeNull();
    expect(existsSync(join(dir, photo))).toBe(false);
  });

  it('rejects a file that only pretends to be an image', async () => {
    await upload(Buffer.from('<script>alert(1)</script>')).expect(400);
    expect(readdirSync(dir)).toEqual([]);
    expect(update).not.toHaveBeenCalled();
  });

  it('rejects a photo over the size limit', async () => {
    await upload(jpeg(MAX_PHOTO_BYTES)).expect(413);
    expect(readdirSync(dir)).toEqual([]);
  });

  it('rejects a request without a photo', async () => {
    await request(app.getHttpServer()).post('/user/photo').expect(400);
  });

  it('cleans up the new file when the database update fails', async () => {
    update.mockRejectedValue(new Error('db down'));
    await upload(jpeg()).expect(500);
    expect(readdirSync(dir)).toEqual([]);
  });
});
