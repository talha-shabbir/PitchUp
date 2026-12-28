import { applyDecorators, ForbiddenException } from '@nestjs/common';
import { Transform } from 'class-transformer';
import { Matches } from 'class-validator';
import type { PrismaService } from '../prisma/prisma.service';

/** The app looks for this code to ask the captain for a number. */
export const PHONE_REQUIRED = 'PHONE_REQUIRED';

/**
 * One way to write each number, because WhatsApp links need the country code:
 * "0300 1234567" and "0092-300-1234567" -> "+923001234567". Anything that isn't
 * a Pakistani mobile keeps its digits, for the validation to judge.
 */
export function tidyPhone(raw: string): string {
  const number = raw.replace(/[\s().-]/g, '').replace(/^00/, '+');
  const mobile = /^(?:\+920?|920?|0)?(3\d{9})$/.exec(number);
  return mobile ? `+92${mobile[1]}` : number;
}

/** A mobile number: a Pakistani one, or a foreign one with its country code. */
export const IsPhone = () =>
  applyDecorators(
    Transform(({ value }: { value: unknown }) =>
      typeof value === 'string' ? tidyPhone(value) || null : value,
    ),
    Matches(/^\+(923\d{9}|(?!92|0)\d{8,15})$/, {
      message: 'Enter a mobile phone number, e.g. 0300 1234567',
    }),
  );

/** Captains must be reachable before they host, challenge or accept. */
export async function requirePhone(prisma: PrismaService, userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { phone: true },
  });
  if (!user?.phone) {
    throw new ForbiddenException({
      statusCode: 403,
      error: 'Forbidden',
      code: PHONE_REQUIRED,
      message:
        'Add your phone number first, so the other captain can reach you',
    });
  }
}
