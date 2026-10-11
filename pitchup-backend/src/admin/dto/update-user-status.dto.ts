import { IsEnum, IsNotEmpty } from 'class-validator';
import { AccountStatus } from '../../../generated/prisma/enums';

export class UpdateUserStatusDto {
  @IsNotEmpty()
  @IsEnum(AccountStatus)
  status: AccountStatus;
}
