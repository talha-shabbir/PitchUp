import { IsEnum, IsOptional, IsString } from 'class-validator';
import { SkillLevel, PreferredFormat } from '../../../generated/prisma/enums';
import { IsCity } from '../../city/city';

export class UpdateTeamDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  homeGround?: string;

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
