import { IsOptional, IsString } from 'class-validator';

// Fill an empty slot: a new batsman after a wicket, or the bowler for the next over.
export class SetPlayersDto {
  @IsOptional()
  @IsString()
  strikerId?: string;

  @IsOptional()
  @IsString()
  nonStrikerId?: string;

  @IsOptional()
  @IsString()
  bowlerId?: string;
}
