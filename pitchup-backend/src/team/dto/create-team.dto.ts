import {
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { SkillLevel, PreferredFormat } from '../../../generated/prisma/enums';
import { IsCity } from '../../city/city';
import { IsArea, IsMapsLink } from '../../location/location';
import { Trim } from '../../validation/trim';

export class CreateTeamDto {
  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Team name is required' })
  @MaxLength(40)
  name!: string;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(150)
  homeGround?: string;

  @IsOptional()
  @IsArea()
  homeArea?: string | null;

  @IsOptional()
  @IsMapsLink()
  homeMapsLink?: string | null;

  @IsOptional()
  @IsEnum(SkillLevel)
  skillLevel?: SkillLevel;

  @IsOptional()
  @IsEnum(PreferredFormat)
  preferredFormat?: PreferredFormat;

  @IsOptional()
  @IsCity()
  city?: string;
}
