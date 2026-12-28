import { IsDateString, IsEnum, IsOptional } from 'class-validator';
import { PreferredFormat, SkillLevel } from '../../../generated/prisma/enums';
import { IsCity } from '../../city/city';

export class FilterMatchRequestDto {
  @IsOptional()
  @IsCity()
  city?: string;

  @IsOptional()
  @IsEnum(PreferredFormat)
  preferredFormat?: PreferredFormat;

  @IsOptional()
  @IsEnum(SkillLevel)
  skillLevel?: SkillLevel;

  @IsOptional()
  @IsDateString()
  dateFrom?: string;

  @IsOptional()
  @IsDateString()
  dateTo?: string;
}