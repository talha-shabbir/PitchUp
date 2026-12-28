import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';

export class TeamScoreDto {
  @IsString()
  teamId!: string;

  @IsInt()
  @Min(0)
  @Max(999)
  runs!: number;

  @IsInt()
  @Min(0)
  @Max(10)
  wickets!: number;

  // "10" or "9.3"; checked in match-result.ts
  @IsString()
  @MaxLength(5)
  overs!: string;
}

export class EnterResultDto {
  // must be sent; null means a tie
  @ValidateIf((dto: EnterResultDto) => dto.winnerTeamId !== null)
  @IsString()
  winnerTeamId!: string | null;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(999)
  margin?: number;

  @IsOptional()
  @IsIn(['RUNS', 'WICKETS'])
  marginType?: 'RUNS' | 'WICKETS';

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(2)
  @ValidateNested({ each: true })
  @Type(() => TeamScoreDto)
  scores?: TeamScoreDto[];
}

// Which entered result the captain is answering, so nobody can confirm one that
// was replaced while they were reading it.
export class AnswerResultDto {
  @IsString()
  resultId!: string;
}
