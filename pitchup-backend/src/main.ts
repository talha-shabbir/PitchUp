import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';
import { uploadsDir } from './user/photo-storage';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  // Profile pictures: GET /uploads/<file name>. Image tags can't send a login
  // token, so these are public, but the random names can't be guessed.
  app.useStaticAssets(uploadsDir(), {
    prefix: '/uploads/',
    index: false,
    immutable: true, // a file never changes: a new photo gets a new name
    maxAge: '30d',
  });
  // CORS: lets the admin website (a browser app on another origin) call this
  // API. Only the origins listed in CORS_ORIGINS are allowed (comma-separated).
  // The mobile app is not affected by CORS.
  const allowedOrigins = (process.env.CORS_ORIGINS ?? 'http://localhost:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
  app.enableCors({
    origin: allowedOrigins,
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  });
  await app.listen(process.env.PORT ?? 3000, '0.0.0.0');
}
bootstrap();