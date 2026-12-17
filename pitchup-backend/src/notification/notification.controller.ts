import {
  Controller,
  Get,
  Param,
  Patch,
  Request,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AuthenticatedUser } from '../auth/types/authenticated-user';
import { NotificationService } from './notification.service';

type Req = { user: AuthenticatedUser };

@UseGuards(JwtAuthGuard)
@Controller('notification')
export class NotificationController {
  constructor(private notifications: NotificationService) {}

  @Get()
  findMine(@Request() req: Req) {
    return this.notifications.findMine(req.user.userId);
  }

  @Get('unread-count')
  unreadCount(@Request() req: Req) {
    return this.notifications.unreadCount(req.user.userId);
  }

  // declared before ':id/read' so "read-all" is never treated as an id
  @Patch('read-all')
  markAllRead(@Request() req: Req) {
    return this.notifications.markAllRead(req.user.userId);
  }

  @Patch(':id/read')
  markRead(@Param('id') id: string, @Request() req: Req) {
    return this.notifications.markRead(id, req.user.userId);
  }
}
