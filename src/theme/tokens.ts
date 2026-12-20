export const COLORS = {
  bgCanvas: '#F6F3EE',
  surface: '#FFFFFF',
  surfaceSoft: '#FAF8F5',
  surfaceMuted: '#EFECE6',
  primary: '#8C2D19',
  primaryDark: '#5C1B0E',
  primaryLight: '#FDF2EE',
  primaryBorder: '#F3C6B8',
  accentAmber: '#D97706',
  textPrimary: '#181615',
  textSecondary: '#6B6560',
  textMuted: '#9E9791',
  border: '#E7E2DA',
  borderLight: '#F1EDE6',
  successBg: '#ECFDF5',
  successBorder: '#86EFAC',
  successText: '#15803D',
  warningBg: '#FFFBEB',
  warningBorder: '#FCD34D',
  warningText: '#B45309',
  errorBg: '#FEF2F2',
  errorBorder: '#FCA5A5',
  errorText: '#B91C1C',
  infoBg: '#EFF6FF',
  infoBorder: '#93C5FD',
  infoText: '#1D4ED8',
};

export const SHADOW_SM = {
  elevation: 1,
  shadowColor: '#181615',
  shadowOffset: { width: 0, height: 1 },
  shadowOpacity: 0.05,
  shadowRadius: 3,
} as const;

export const SHADOW_MD = {
  elevation: 3,
  shadowColor: '#181615',
  shadowOffset: { width: 0, height: 3 },
  shadowOpacity: 0.08,
  shadowRadius: 8,
} as const;
