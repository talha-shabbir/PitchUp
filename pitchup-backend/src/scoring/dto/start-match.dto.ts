import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsInt,
  IsString,
  Max,
  Min,
} from 'class-validator';

export class StartMatchDto {
  @IsString()
  tossWinnerTeamId!: string;

  @IsIn(['BAT', 'BOWL'])
  tossDecision!: 'BAT' | 'BOWL';

  @IsInt()
  @Min(1)
  @Max(50)
  oversPerInnings!: number;

  // the playing XI of each team (TeamMember ids); sizes are checked in lineup.ts
  @IsArray()
  @ArrayMaxSize(50)
  @IsString({ each: true })
  homePlayerIds!: string[];

  @IsArray()
  @ArrayMaxSize(50)
  @IsString({ each: true })
  awayPlayerIds!: string[];

  // opening batsmen and bowler (TeamMember ids)
  @IsString()
  strikerId!: string;

  @IsString()
  nonStrikerId!: string;

  @IsString()
  bowlerId!: string;
}
