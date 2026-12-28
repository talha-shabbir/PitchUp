import { IsString, IsOptional, IsEnum, IsDateString } from 'class-validator';
import { PreferredFormat, SkillLevel } from '../../../generated/prisma/enums';
import { IsCity } from '../../city/city';
import { IsArea, IsMapsLink } from '../../location/location';

export class CreateMatchRequestDto {
  @IsDateString()
  matchDateTime!: string;

  @IsString()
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
