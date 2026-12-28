import { IsEnum, IsOptional, Matches } from 'class-validator';
import {
  Role,
  SkillLevel,
  PreferredFormat,
} from '../../../generated/prisma/enums';
import { IsCity } from '../../city/city';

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
  @IsCity()
  city?: string;

  // shown to the opposing captain once a match is arranged
  @IsOptional()
  @Matches(/^\+?[0-9][0-9\s-]{6,19}$/, {
    message: 'phone must be a valid phone number, e.g. +92 300 1234567',
  })
  phone?: string;
}
