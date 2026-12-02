// PitchUp design tokens. Every screen and UI component reads from here.

export const colors = {
  primary: '#1B5E20',
  primaryDark: '#124417',
  primaryLight: '#E8F3EA',
  primaryMuted: '#4C7A52',

  textDark: '#111A14',
  text: '#2B3830',
  textMuted: '#6B7A71',
  textSubtle: '#98A59D',

  border: '#E3E8E5',
  borderStrong: '#CFD7D2',
  background: '#FFFFFF',
  surface: '#F8FAF9',
  screenBg: '#F3F6F4',

  error: '#B42318',
  dangerBg: '#FEF1F0',

  warningBg: '#FFF6E0',
  warningText: '#A15C07',

  infoBg: '#EAF2FF',
  infoText: '#1D4ED8',

  // tape-ball accent
  accentBg: '#FFF1E6',
  accentText: '#C2410C',

  divider: '#EEF2EF',
  pillBg: '#F1F4F2',
  inputBg: '#FFFFFF',
  tabTrackBg: '#EAEFEB',
  surfaceAlt: '#F8FAF9',
  overlay: 'rgba(10, 20, 14, 0.5)',
};

export const spacing = {
  xxs: 4,
  xs: 8,
  sm: 16,
  md: 24,
  lg: 32,
  xl: 40,
};

// Inter is loaded in app/_layout.tsx. Use a family per weight instead of
// fontWeight: Android ignores fontWeight for custom fonts.
export const fonts = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
  extrabold: 'Inter_800ExtraBold',
};

export const typography = {
  display: { fontFamily: fonts.bold, fontSize: 28, lineHeight: 34, letterSpacing: -0.5 },
  title: { fontFamily: fonts.bold, fontSize: 22, lineHeight: 28, letterSpacing: -0.3 },
  heading: { fontFamily: fonts.semibold, fontSize: 17, lineHeight: 22 },
  subheading: { fontFamily: fonts.semibold, fontSize: 15, lineHeight: 20 },
  body: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 22 },
  bodyMedium: { fontFamily: fonts.medium, fontSize: 15, lineHeight: 22 },
  subtitle: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 22 },
  caption: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 18 },
  captionMedium: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 18 },
  label: { fontFamily: fonts.semibold, fontSize: 13, lineHeight: 18 },
  overline: { fontFamily: fonts.semibold, fontSize: 11, lineHeight: 14, letterSpacing: 0.8, textTransform: 'uppercase' as const },
  button: { fontFamily: fonts.semibold, fontSize: 15, lineHeight: 20 },
  muted: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 18 },
  link: { fontFamily: fonts.semibold, fontSize: 14, lineHeight: 20 },
  stat: { fontFamily: fonts.bold, fontSize: 24, lineHeight: 28, letterSpacing: -0.5 },
};

export const radius = {
  sm: 8,
  md: 12,
  default: 14,
  lg: 20,
  pill: 999,
};

export const shadow = {
  default: {
    shadowColor: '#0B2412',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  raised: {
    shadowColor: '#0B2412',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 6,
  },
};
