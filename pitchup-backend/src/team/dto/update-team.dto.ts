import {
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  ValidateIf,
} from 'class-validator';
import { SkillLevel, PreferredFormat } from '../../../generated/prisma/enums';
import { IsCity } from '../../city/city';
import { IsArea, IsMapsLink } from '../../location/location';
import { Trim } from '../../validation/trim';

// Leaving a field out keeps it; null empties it.
export class UpdateTeamDto {
  // may be left out, but never emptied
  @ValidateIf((dto: UpdateTeamDto) => dto.name !== undefined)
  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Team name is required' })
  @MaxLength(40)
  name?: string;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(150)
  homeGround?: string | null;

  @IsOptional()
  @IsArea()
  homeArea?: string | null;

  @IsOptional()
  @IsMapsLink()
  homeMapsLink?: string | null;

  @IsOptional()
  @IsEnum(SkillLevel)
  skillLevel?: SkillLevel | null;

  @IsOptional()
  @IsEnum(PreferredFormat)
  preferredFormat?: PreferredFormat | null;

  @IsOptional()
  @IsCity()
  city?: string | null;
}
