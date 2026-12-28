import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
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

  // local rule: the last batsman may bat on alone
  @IsOptional()
  @IsBoolean()
  lastManStands?: boolean;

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
