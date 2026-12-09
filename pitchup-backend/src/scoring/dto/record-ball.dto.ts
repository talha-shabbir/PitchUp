import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';

export class RecordBallDto {
  // runs off the bat, or runs taken for wides / byes / leg-byes
  @IsInt()
  @Min(0)
  @Max(6)
  runs!: number;

  @IsIn(['NONE', 'WIDE', 'NO_BALL', 'BYE', 'LEG_BYE'])
  extraType!: 'NONE' | 'WIDE' | 'NO_BALL' | 'BYE' | 'LEG_BYE';

  @IsOptional()
  @IsBoolean()
  isWicket?: boolean;

  @IsOptional()
  @IsIn(['BOWLED', 'CAUGHT', 'LBW', 'RUN_OUT', 'STUMPED', 'HIT_WICKET'])
  wicketType?:
    'BOWLED' | 'CAUGHT' | 'LBW' | 'RUN_OUT' | 'STUMPED' | 'HIT_WICKET';

  // defaults to the striker; for a run out it can be the non-striker
  @IsOptional()
  @IsString()
  dismissedId?: string;

  // catcher, run-out thrower or wicket keeper
  @IsOptional()
  @IsString()
  fielderId?: string;
}
