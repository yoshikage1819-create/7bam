// M1 comparison values only. Replace them as a set after human visual acceptance.
// These values do not confirm a brand accent, font family, or spacing scale.
export const prototypeTokens = {
  color: {
    todayThemeSurface: '#E7E0D3',
    textPrimary: '#171717',
    textSecondary: '#4A4843',
    actionPrimary: '#171717',
    onActionPrimary: '#FFFFFF',
    actionPressed: '#353535',
  },
  space: {
    xs: 6,
    sm: 10,
    md: 16,
    lg: 24,
    xl: 36,
  },
  radius: {
    action: 14,
  },
  type: {
    context: {
      fontSize: 13,
      lineHeight: 18,
      fontWeight: '600' as const,
      letterSpacing: 0.4,
    },
    theme: {
      fontSize: 58,
      lineHeight: 66,
      fontWeight: '700' as const,
      letterSpacing: -1.2,
    },
    stateTitle: {
      fontSize: 28,
      lineHeight: 36,
      fontWeight: '700' as const,
      letterSpacing: -0.3,
    },
    body: {
      fontSize: 16,
      lineHeight: 24,
      fontWeight: '400' as const,
    },
    action: {
      fontSize: 17,
      lineHeight: 22,
      fontWeight: '700' as const,
    },
  },
} as const;
