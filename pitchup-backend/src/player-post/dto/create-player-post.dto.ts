import { Transform } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { Role } from '../../../generated/prisma/enums';

export class CreatePlayerPostDto {
  @IsString()
  matchId!: string;

  // how many are still wanted
  @IsInt()
  @Min(1)
  @Max(10)
  playersNeeded!: number;

  @IsOptional()
  @IsEnum(Role)
  role?: Role;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() || undefined : value,
  )
  @IsString()
  @MaxLength(150)
  note?: string;
}
