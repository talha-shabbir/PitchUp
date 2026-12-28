import { IsEnum, IsOptional, IsString } from 'class-validator';
import { SkillLevel, PreferredFormat } from '../../../generated/prisma/enums';
import { IsCity } from '../../city/city';
import { IsArea, IsMapsLink } from '../../location/location';

// Leaving a field out keeps it; null empties it.
export class UpdateTeamDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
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
