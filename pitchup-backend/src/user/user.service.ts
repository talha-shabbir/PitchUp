import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { PhotoStorage } from './photo-storage';
import { UpdateProfileDto } from './dto/update-profile.dto';

@Injectable()
export class UserService {
  constructor(
    private prisma: PrismaService,
    private photos: PhotoStorage,
  ) {}

  async getProfile(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        skillLevel: true,
        preferredFormat: true,
        city: true,
        phone: true,
        photo: true,
        createdAt: true,
      },
    });

    return user;
  }

  async updateProfile(updateProfile: UpdateProfileDto, userId: string) {
    if (updateProfile.phone === null) await this.assertMayRemovePhone(userId);
    const { name } = updateProfile;
    const [updatedUser] = await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: userId },
        data: updateProfile,
      }),
      // squads keep their own copy of the name; finished matches keep the old one
      this.prisma.teamMember.updateMany({
        where: { userId },
        data: name ? { name } : {},
      }),
    ]);

    const { password, ...safeUser } = updatedUser;
    return safeUser;
  }

  // opponents of a captain who gave a number still need it
  private async assertMayRemovePhone(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { phone: true },
    });
    if (!user?.phone) return; // nothing to remove
    if (await this.prisma.team.count({ where: { captainId: userId } })) {
      throw new BadRequestException(
        'Captains need a phone number, so other captains can reach them',
      );
    }
  }

  /** Saves a new profile picture, then deletes the one it replaces. */
  async setPhoto(userId: string, data: Buffer) {
    const photo = await this.photos.save(data);
    try {
      return await this.replacePhoto(userId, photo);
    } catch (err) {
      await this.photos.remove(photo); // don't leave a file nobody uses
      throw err;
    }
  }

  removePhoto(userId: string) {
    return this.replacePhoto(userId, null);
  }

  private async replacePhoto(userId: string, photo: string | null) {
    const before = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { photo: true },
    });
    await this.prisma.user.update({ where: { id: userId }, data: { photo } });
    if (before.photo) await this.photos.remove(before.photo);
    return { photo };
  }
}
