export const colors = {
  primary: '#1B5E20',
  primaryDark: '#124417',
  primaryLight: '#E8F5E9',

  textDark: '#17211B',
  textMuted: '#718078',

  border: '#DDE3DF',
  background: '#FFFFFF',
  surface: '#F8FAF8',

  error: '#C62828',
};

export const spacing = {
  xs: 8,
  sm: 16,
  md: 24,
  lg: 32,
  xl: 40,
};

export const typography = {
  title: {
    fontSize: 34,
    fontWeight: '800' as const,
  },
  subtitle: {
    fontSize: 16,
    fontWeight: 'normal' as const,
    lineHeight: 24,
  },
  label: {
    fontSize: 14,
    fontWeight: '600' as const,
  },
  body: {
    fontSize: 16,
    fontWeight: 'normal' as const,
  },
  button: {
    fontSize: 17,
    fontWeight: '700' as const,
  },
  muted: {
    fontSize: 13,
    fontWeight: 'normal' as const,
  },
  link: {
    fontSize: 14,
    fontWeight: '600' as const,
  },
};

export const radius = {
  default: 16,
};

export const shadow = {
  default: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.12,
    shadowRadius: 10,
    elevation: 4,
  },
};