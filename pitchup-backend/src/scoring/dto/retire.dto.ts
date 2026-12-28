import { IsString } from 'class-validator';

// A batsman at the crease who leaves the field hurt.
export class RetireDto {
  @IsString()
  batsmanId!: string;
}
