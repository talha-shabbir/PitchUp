import { IsString, IsOptional, IsEnum } from 'class-validator'
import { PreferredFormat, SkillLevel } from '../../../generated/prisma/enums'

export class CreateMatchRequestDto {
    @IsOptional()
    @IsEnum(PreferredFormat)
    preferredFormat?: PreferredFormat;

    @IsOptional()
    @IsEnum(SkillLevel)
    skillLevel?: SkillLevel;

    @IsOptional()
    @IsString()
    city?: string;
}