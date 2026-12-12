import { IsEmail } from 'class-validator';
import { NormalizeEmail } from './normalize-email';

export class ResendCodeDto {
  @NormalizeEmail()
  @IsEmail()
  email!: string;
}
