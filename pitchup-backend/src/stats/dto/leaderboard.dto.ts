import { IsIn, IsOptional } from 'class-validator';
import { IsCity, type City } from '../../city/city';

export const LISTS = ['batters', 'bowlers', 'teams'] as const;
export const PERIODS = ['year', 'all'] as const;

export class LeaderboardDto {
  @IsIn(LISTS)
  list!: (typeof LISTS)[number];

  /** left out = all time */
  @IsOptional()
  @IsIn(PERIODS)
  period?: (typeof PERIODS)[number];

  /** left out = everyone, also players without a city */
  @IsOptional()
  @IsCity()
  city?: City;
}
