import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateProfileDto } from './dto/update-profile.dto';

@Injectable()
export class UserService {
    constructor(private prisma: PrismaService) {}

    async updateProfile(updateProfile: UpdateProfileDto, userId: string) {
        const updatedUser = await this.prisma.user.update({
            where: { id: userId},
            data: updateProfile,
        });

        const { password, ...safeUser} = updatedUser;
        return safeUser;
    }
}
