// Powered by OnSpace.AI
export const Colors = {
  // Base
  background: '#0D0D1A',
  surface: '#13131F',
  surfaceElevated: '#1A1A2E',
  surfaceHigh: '#22223A',
  border: '#2A2A45',
  borderLight: '#3A3A5C',

  // Brand
  primary: '#8B5CF6',
  primaryLight: '#A78BFA',
  primaryDark: '#6D28D9',
  accent: '#EC4899',
  accentLight: '#F472B6',

  // Text
  textPrimary: '#F1F0FF',
  textSecondary: '#9B99B5',
  textMuted: '#5C5A75',
  textInverse: '#0D0D1A',

  // Semantic
  success: '#10B981',
  warning: '#F59E0B',
  error: '#EF4444',
  info: '#3B82F6',

  // Chat bubbles
  userBubble: '#6D28D9',
  userBubbleLight: '#8B5CF6',
  aiBubble: '#1A1A2E',
  aiBubbleBorder: '#2A2A45',
};

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
};

export const BorderRadius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 28,
  full: 999,
};

export const Typography = {
  // Sizes
  xs: 12,
  sm: 14,
  md: 16,
  lg: 18,
  xl: 20,
  xxl: 24,
  xxxl: 32,

  // Weights
  regular: '400' as const,
  medium: '500' as const,
  semiBold: '600' as const,
  bold: '700' as const,
  extraBold: '800' as const,
};

export const Shadows = {
  sm: {
    shadowColor: '#8B5CF6',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 3,
  },
  md: {
    shadowColor: '#8B5CF6',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 6,
  },
  lg: {
    shadowColor: '#8B5CF6',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 16,
    elevation: 12,
  },
};
