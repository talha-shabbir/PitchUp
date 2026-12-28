import { Transform } from 'class-transformer';
import {
  IsEnum,
  IsOptional,
  IsString,
  Length,
  Matches,
  ValidateIf,
} from 'class-validator';
import {
  Role,
  SkillLevel,
  PreferredFormat,
} from '../../../generated/prisma/enums';
import { IsCity } from '../../city/city';

// Leaving a field out keeps it; null empties it (except the name).
export class UpdateProfileDto {
  @ValidateIf((dto: UpdateProfileDto) => dto.name !== undefined)
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @Length(2, 60, { message: 'name must be 2 to 60 letters long' })
  name?: string;

  @IsOptional()
  @IsEnum(Role)
  role?: Role | null;

  @IsOptional()
  @IsEnum(SkillLevel)
  skillLevel?: SkillLevel | null;

  @IsOptional()
  @IsEnum(PreferredFormat)
  preferredFormat?: PreferredFormat | null;

  @IsOptional()
  @IsCity()
  city?: string | null;

  // shown to the opposing captain once a match is arranged
  @IsOptional()
  @Matches(/^\+?[0-9][0-9\s-]{6,19}$/, {
    message: 'phone must be a valid phone number, e.g. +92 300 1234567',
  })
  phone?: string | null;
}
