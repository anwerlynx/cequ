import { theme } from './theme';

export const colors = {
  // Backgrounds
  background: theme.colors.canvas,
  card: theme.colors.card,
  cardElevated: theme.colors.cardElevated,
  cardBorder: theme.colors.border,
  cardBorderActive: theme.colors.borderHover,

  // Text
  text: theme.colors.textPrimary,
  textMuted: theme.colors.textMuted,
  textSubtle: theme.colors.textSubtle,
  textDisabled: theme.colors.textDisabled,

  // Primary Accent
  primary: theme.colors.primary,
  primaryHover: theme.colors.primaryHover,
  primaryGlow: 'rgba(0, 188, 255, 0.2)',

  // Functional Status
  success: theme.colors.success,
  successBg: theme.colors.successBg,
  successBorder: theme.colors.successBorder,

  error: theme.colors.error,
  errorBg: theme.colors.errorBg,
  errorBorder: theme.colors.errorBorder,

  warning: theme.colors.warning,
  warningBg: theme.colors.warningBg,
  warningBorder: theme.colors.warningBorder,

  info: theme.colors.info,
  infoBg: theme.colors.infoBg,

  // Badges & Pills
  badgeBg: theme.colors.badgeBg,
  badgeText: theme.colors.badgeText,

  // Separators
  divider: theme.colors.divider,
};

export { theme };
