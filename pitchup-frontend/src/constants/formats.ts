export const PREFERRED_FORMATS = ['TAPE_BALL', 'T20', 'ODI'] as const;
export type PreferredFormat = typeof PREFERRED_FORMATS[number];

export const formatLabels: Record<PreferredFormat, string> = {
  TAPE_BALL: 'Tape Ball',
  T20: 'T20',
  ODI: 'ODI',
};