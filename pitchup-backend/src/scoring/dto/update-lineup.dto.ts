import { ArrayMaxSize, IsArray, IsString } from 'class-validator';

// Corrects one team's playing XI after the match has started.
export class UpdateLineupDto {
  @IsString()
  teamId!: string;

  // the whole XI, not only the change (TeamMember ids)
  @IsArray()
  @ArrayMaxSize(50)
  @IsString({ each: true })
  playerIds!: string[];
}
