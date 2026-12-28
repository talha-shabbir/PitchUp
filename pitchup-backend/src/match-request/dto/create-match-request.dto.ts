import {
  IsDateString,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { PreferredFormat, SkillLevel } from '../../../generated/prisma/enums';
import { IsCity } from '../../city/city';
import { IsArea, IsMapsLink } from '../../location/location';
import { Trim } from '../../validation/trim';

export class CreateMatchRequestDto {
  @IsDateString()
  matchDateTime!: string;

  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Ground is required' })
  @MaxLength(150)
  ground!: string;

  @IsOptional()
  @IsEnum(PreferredFormat)
  preferredFormat?: PreferredFormat;

  @IsOptional()
  @IsEnum(SkillLevel)
  skillLevel?: SkillLevel;

  @IsCity()
  city!: string;

  // a name alone may not be on any map, or may have several branches
  @IsArea()
  area!: string;

  @IsOptional()
  @IsMapsLink()
  mapsLink?: string;
}
