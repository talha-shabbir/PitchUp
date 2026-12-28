import { Linking } from 'react-native';

/** Where a match is played. Parts that were not given are ''. */
export interface Place {
  ground: string;
  /** area or address, e.g. "Near Koral Chowk" */
  area: string;
  city: string;
  /** Google Maps link, for grounds a search can't find */
  mapsLink: string;
}

export type PlaceErrors = Partial<Record<keyof Place, string>>;

/** "Dream Arena, Near Koral Chowk, Rawalpindi" */
export const placeName = ({ ground, area, city }: Place) => [ground, area, city].filter(Boolean).join(', ');

// same rule as the backend's src/location/location.ts
const MAPS_LINK =
  /^https:\/\/(maps\.app\.goo\.gl\/|goo\.gl\/maps\/|maps\.google\.com\/|(www\.)?google\.com(\.pk)?\/maps[/?])\S+$/;

/** Sharing from Google Maps can copy the place's name too; this keeps only the link. */
export const onlyLink = (text: string) => text.match(/https:\/\/\S+/)?.[0] ?? text.trim();

export function tidyPlace(place: Place): Place {
  return {
    ground: place.ground.trim(),
    area: place.area.trim(),
    city: place.city,
    mapsLink: onlyLink(place.mapsLink),
  };
}

/** What is wrong with a tidied place, by field; null when it is fine. */
export function checkPlace(place: Place, required: boolean): PlaceErrors | null {
  const errors: PlaceErrors = {};
  if (required && !place.ground) errors.ground = 'Enter the ground or venue name';
  if (required && !place.area) errors.area = 'Enter the area, so the other team can find it';
  if (required && !place.city) errors.city = 'Choose the city';
  if (place.mapsLink && !MAPS_LINK.test(place.mapsLink)) errors.mapsLink = 'Paste a link from Google Maps, or leave this empty';
  return Object.keys(errors).length ? errors : null;
}

/** Opens the host's link, or searches the phone's maps for the written location. */
export function openInMaps(place: Place) {
  return Linking.openURL(
    place.mapsLink || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(placeName(place))}`,
  );
}
