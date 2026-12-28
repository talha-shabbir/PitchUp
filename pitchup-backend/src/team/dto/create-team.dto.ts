import { IsString, IsEnum, IsOptional } from 'class-validator';
import { SkillLevel, PreferredFormat } from '../../../generated/prisma/enums';
import { IsCity } from '../../city/city';
import { IsArea, IsMapsLink } from '../../location/location';

export class CreateTeamDto {
  @IsString()
  name!: string;

  @IsOptional()
  @IsString()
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
