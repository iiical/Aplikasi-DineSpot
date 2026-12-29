export const COLORS = {
  bgCanvas: '#F7F3EC',
  bgWarm: '#F0EAE0',
  surface: '#FFFDFA',
  surfaceSoft: '#F6F1E9',
  surfaceMuted: '#EAE3D8',
  inkDeep: '#1A1614',
  inkCharcoal: '#2A2320',
  primary: '#7D2A18',
  primaryDark: '#4D180D',
  primaryLight: '#F9ECE7',
  primaryBorder: '#E7C2B5',
  accentAmber: '#B7791F',
  brass: '#B8843B',
  brassLight: '#F8F0DF',
  brassBorder: '#E3CAA1',
  textPrimary: '#1A1614',
  textSecondary: '#615851',
  textMuted: '#92887F',
  border: '#DFD7CB',
  borderLight: '#ECE6DC',
  successBg: '#EBF4EE',
  successBorder: '#B7D4C1',
  successText: '#1F5C3F',
  warningBg: '#FBF4E4',
  warningBorder: '#E8CFA0',
  warningText: '#8A5612',
  errorBg: '#FBECEB',
  errorBorder: '#E6B7B3',
  errorText: '#96281F',
  infoBg: '#EDF2F7',
  infoBorder: '#BDD0E4',
  infoText: '#23496D',
};

export const FONTS = {
  regular: 'PlusJakartaSans-Regular',
  medium: 'PlusJakartaSans-Medium',
  semiBold: 'PlusJakartaSans-SemiBold',
  bold: 'PlusJakartaSans-Bold',
  extraBold: 'PlusJakartaSans-ExtraBold',
} as const;

export const FONT_DISPLAY = FONTS.extraBold;

export const SHADOW_SM = {
  elevation: 1,
  shadowColor: '#1A1614',
  shadowOffset: { width: 0, height: 2 },
  shadowOpacity: 0.045,
  shadowRadius: 6,
} as const;

export const SHADOW_MD = {
  elevation: 4,
  shadowColor: '#1A1614',
  shadowOffset: { width: 0, height: 6 },
  shadowOpacity: 0.08,
  shadowRadius: 14,
} as const;

export const SHADOW_DOCK = {
  elevation: 10,
  shadowColor: '#1A1614',
  shadowOffset: { width: 0, height: 8 },
  shadowOpacity: 0.14,
  shadowRadius: 20,
} as const;

export const RADIUS = {
  xs: 6,
  sm: 10,
  md: 14,
  lg: 18,
  xl: 24,
  full: 999,
} as const;
