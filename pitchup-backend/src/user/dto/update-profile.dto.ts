import { IsEnum, IsOptional, IsString } from 'class-validator';
import { Role, SkillLevel, PreferredFormat } from '../../../generated/prisma/enums';

export class UpdateProfileDto {
    @IsOptional()
    @IsEnum(Role)
    role?: Role;

    @IsOptional()
    @IsEnum(SkillLevel)
    skillLevel?: SkillLevel;

    @IsOptional()
    @IsEnum(PreferredFormat)
    preferredFormat?: PreferredFormat;

    @IsOptional()
    @IsString()
    city?: string;
}