import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Patch,
  Post,
  Request,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { MAX_PHOTO_BYTES } from './photo-storage';
import { UserService } from './user.service';
import { UpdateProfileDto } from './dto/update-profile.dto';

@Controller('user')
export class UserController {
  constructor(private userService: UserService) {}

  @UseGuards(JwtAuthGuard)
  @Get('me')
  getMe(@Request() req) {
    return this.userService.getProfile(req.user.userId);
  }

  @UseGuards(JwtAuthGuard)
  @Patch()
  update(@Body() updateProfileDto: UpdateProfileDto, @Request() req) {
    return this.userService.updateProfile(updateProfileDto, req.user.userId);
  }

  // The photo arrives as a form upload, in a field called "photo".
  @UseGuards(JwtAuthGuard)
  @Post('photo')
  @UseInterceptors(
    FileInterceptor('photo', { limits: { fileSize: MAX_PHOTO_BYTES } }),
  )
  setPhoto(
    @UploadedFile() file: { buffer: Buffer } | undefined,
    @Request() req,
  ) {
    if (!file) throw new BadRequestException('No photo was sent');
    return this.userService.setPhoto(req.user.userId, file.buffer);
  }

  @UseGuards(JwtAuthGuard)
  @Delete('photo')
  removePhoto(@Request() req) {
    return this.userService.removePhoto(req.user.userId);
  }
}
