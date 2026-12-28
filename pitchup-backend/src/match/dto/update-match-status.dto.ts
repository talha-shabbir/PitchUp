import { Transform } from 'class-transformer';
import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
import { MatchStatus } from '../../../generated/prisma/enums.js';

export class UpdateMatchStatusDto {
  @IsEnum(MatchStatus)
  status!: MatchStatus;

  // only used when cancelling, e.g. "Rain"; an empty text counts as no reason
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() || undefined : value,
  )
  @IsString()
  @MaxLength(120)
  reason?: string;
}
