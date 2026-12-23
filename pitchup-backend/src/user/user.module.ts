import { Module } from '@nestjs/common';
import { UserService } from './user.service';
import { UserController } from './user.controller';
import { PhotoStorage } from './photo-storage';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  providers: [UserService, PhotoStorage],
  controllers: [UserController],
})
export class UserModule {}
