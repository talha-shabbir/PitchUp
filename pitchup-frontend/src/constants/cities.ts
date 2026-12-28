// Where PitchUp is available. To open a new city, add it here and in the
// backend's src/city/city.ts.
export const CITIES = ['Rawalpindi', 'Islamabad'] as const;
export type City = (typeof CITIES)[number];
