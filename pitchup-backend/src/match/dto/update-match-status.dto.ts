import { IsEnum } from 'class-validator';
import { MatchStatus } from '../../../generated/prisma/enums.js';

export class UpdateMatchStatusDto {
  @IsEnum(MatchStatus)
  status!: MatchStatus;
}