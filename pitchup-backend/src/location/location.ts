import { applyDecorators } from '@nestjs/common';
import { Transform } from 'class-transformer';
import { IsString, Matches, MaxLength } from 'class-validator';

// The other team opens this link, so it may only lead to Google Maps. The full
// host is spelled out: "google.<anything>" would let google.evil.com through.
const MAPS_LINK =
  /^https:\/\/(maps\.app\.goo\.gl\/|goo\.gl\/maps\/|maps\.google\.com\/|(www\.)?google\.com(\.pk)?\/maps[/?])\S+$/;

/** Empty text becomes null: "not given", or in an update, "remove it". */
const TrimToNull = () =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() || null : value,
  );

/** The area or address of a ground, e.g. "Near Koral Chowk". */
export const IsArea = () =>
  applyDecorators(TrimToNull(), IsString(), MaxLength(150));

/** A link shared from Google Maps. */
export const IsMapsLink = () =>
  applyDecorators(
    TrimToNull(),
    Matches(MAPS_LINK, { message: 'Please paste a link from Google Maps' }),
    MaxLength(500),
  );
