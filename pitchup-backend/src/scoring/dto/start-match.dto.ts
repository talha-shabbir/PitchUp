import { IsIn, IsInt, IsString, Max, Min } from 'class-validator';

export class StartMatchDto {
  @IsString()
  tossWinnerTeamId!: string;

  @IsIn(['BAT', 'BOWL'])
  tossDecision!: 'BAT' | 'BOWL';

  @IsInt()
  @Min(1)
  @Max(50)
  oversPerInnings!: number;

  // opening batsmen and bowler (TeamMember ids)
  @IsString()
  strikerId!: string;

  @IsString()
  nonStrikerId!: string;

  @IsString()
  bowlerId!: string;
}
