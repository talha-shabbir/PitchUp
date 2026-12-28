import { IsString, IsOptional, IsEnum, IsDateString } from 'class-validator';
import { PreferredFormat, SkillLevel } from '../../../generated/prisma/enums';
import { IsCity } from '../../city/city';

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

  @IsOptional()
  @IsCity()
  city?: string;
}