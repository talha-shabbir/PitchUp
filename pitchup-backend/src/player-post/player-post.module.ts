import { Module } from '@nestjs/common';
import { NotificationModule } from '../notification/notification.module';
import { PrismaModule } from '../prisma/prisma.module';
import { PlayerPostController } from './player-post.controller';
import { PlayerPostService } from './player-post.service';

@Module({
  imports: [PrismaModule, NotificationModule],
  controllers: [PlayerPostController],
  providers: [PlayerPostService],
})
export class PlayerPostModule {}
