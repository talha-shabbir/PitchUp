import { IsDateString, IsEnum, IsOptional, IsString } from 'class-validator';
import { PreferredFormat, SkillLevel } from '../../../generated/prisma/enums';

export class FilterMatchRequestDto {
  @IsOptional()
  @IsString()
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