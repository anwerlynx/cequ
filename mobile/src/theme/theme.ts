// ==============================================================================
// cequ AI Mobile Design System & Tokens
// Extracted 1:1 from the root web application's Tailwind v4 & Shotbase design tokens
// ==============================================================================

export const theme = {
  colors: {
    // Canvas & Surfaces (Clean monochrome Zinc scale)
    canvas: '#09090b',          // Deep Zinc-950 canvas
    card: '#121214',            // Shotbase card surface
    cardElevated: '#18181b',    // Zinc-900 elevated surface / modals
    cardSubtle: '#1e1e22',      // Zinc-850 nested containers
    
    // Crisp 1px Borders (Zero colored shadows, 1px crisp borders)
    border: '#27272a',          // Zinc-800 standard 1px border
    borderSubtle: 'rgba(255, 255, 255, 0.08)',
    borderHover: '#3f3f46',      // Zinc-700 active border
    borderActive: '#00bcff',     // Focused input border

    // Typography (Zinc scale)
    textPrimary: '#ffffff',     // High-contrast heading text
    textSecondary: '#d4d4d8',   // Zinc-300 standard body
    textMuted: '#a1a1aa',       // Zinc-400 label text
    textSubtle: '#71717a',      // Zinc-500 meta & timestamp
    textDisabled: '#52525b',    // Zinc-600 disabled text

    // Primary Tactile Accent (Shotbase Electric Cyan)
    primary: '#00bcff',
    primaryHover: '#33caff',
    primaryPressed: '#009ce6',
    primaryText: '#ffffff',

    // Functional Status
    success: '#10b981',         // Emerald-500
    successBg: 'rgba(16, 185, 129, 0.12)',
    successBorder: 'rgba(16, 185, 129, 0.28)',

    error: '#ef4444',           // Red-500
    errorBg: 'rgba(239, 68, 68, 0.12)',
    errorBorder: 'rgba(239, 68, 68, 0.28)',

    warning: '#f59e0b',         // Amber-500
    warningBg: 'rgba(245, 158, 11, 0.12)',
    warningBorder: 'rgba(245, 158, 11, 0.28)',

    info: '#0ea5e9',            // Sky-500
    infoBg: 'rgba(14, 165, 233, 0.12)',
    infoBorder: 'rgba(14, 165, 233, 0.28)',

    // Badges & Pills
    badgeBg: '#1f1f23',
    badgeText: '#d4d4d8',
    divider: '#27272a',
  },

  // Spacing Rules (Explicitly: px-4 pt-3 pb-6, gap-3, p-4)
  spacing: {
    screenPx: 16,       // px-4 (16px)
    screenPt: 12,       // pt-3 (12px)
    screenPb: 24,       // pb-6 (24px)
    cardGap: 12,        // gap-3 (12px)
    cardPadding: 16,    // p-4 (16px)
    cardPaddingSm: 12,  // p-3 (12px)
    inputHeight: 46,    // h-11.5 (46px)
    btnHeight: 48,      // 48px - standard tactile button height
    btnHeightLg: 52,    // 52px - prominent action button height
  },

  // Radii
  radii: {
    xs: 6,
    sm: 8,
    md: 10,
    lg: 12,             // Inputs & standard buttons
    xl: 16,             // Course & lecture cards
    xxl: 20,            // Modals & main Auth Card
    full: 9999,
  },

  // Typography Scale
  fontSize: {
    xxs: 10,
    xs: 11,
    sm: 13,
    base: 14,
    md: 16,
    lg: 18,
    xl: 20,
    xxl: 24,
  },

  // Arabic Typography & RTL Helpers
  typography: {
    androidTextFix: {
      includeFontPadding: false,
      textAlignVertical: 'center' as const,
    },
    arabicText: {
      includeFontPadding: false,
      textAlign: 'auto' as const,
      writingDirection: 'rtl' as const,
    },
  },
};

export type Theme = typeof theme;
