import {
  IsEmail,
  IsEnum,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { Role } from '../../../generated/prisma/enums';
import { Trim } from '../../validation/trim';

// Either `email` (links a registered player) or `name` (unregistered player) is required.
export class AddMemberDto {
  @IsOptional()
  @IsEmail()
  email?: string;

  @IsOptional()
  @Trim()
  @IsString()
  @MinLength(2)
  @MaxLength(60)
  name?: string;

  @IsOptional()
  @IsEnum(Role)
  role?: Role;
}
