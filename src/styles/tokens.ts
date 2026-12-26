export type ThemeVariant = 'light' | 'dark';

export interface ClinicalColorPalette {
  'bg-app': string;
  surface: string;
  border: string;
  brand: string;
  'brand-tint': string;
  'on-brand': string;
  'text-primary': string;
  'text-secondary': string;
  'text-muted': string;
  success: string;
  warning: string;
  'warning-tint': string;
  danger: string;
  'danger-tint': string;
  'range-healthy': string;
  'range-low': string;
  'range-over': string;
  'range-obese': string;
  scrim: string;
  'glass-border': string;
}

export interface ClinicalGlassTokens {
  'opacity-light': number;
  'opacity-dark': number;
  frost: number;
}

export interface ClinicalPrecisionTokens {
  color: Record<ThemeVariant, ClinicalColorPalette>;
  glass: ClinicalGlassTokens;
}

export const CLINICAL_PRECISION_TOKENS: ClinicalPrecisionTokens = {
  color: {
    light: {
      'bg-app': '#F8F9FA',
      surface: '#FFFFFF',
      border: '#E2E8F0',
      brand: '#1D63ED',
      'brand-tint': '#EBF2FE',
      'on-brand': '#FFFFFF',
      'text-primary': '#0F172A',
      'text-secondary': '#3A465A',
      'text-muted': '#64748B',
      success: '#15803D',
      warning: '#B45309',
      'warning-tint': '#FEF3C7',
      danger: '#B91C1C',
      'danger-tint': '#FEE2E2',
      'range-healthy': '#DCFCE7',
      'range-low': '#93C5FD',
      'range-over': '#FEF3C7',
      'range-obese': '#F4A3A3',
      scrim: '#0F172A',
      'glass-border': '#FFFFFF'
    },
    dark: {
      'bg-app': '#0F172A',
      surface: '#112247',
      border: '#354156',
      brand: '#1D63ED',
      'brand-tint': '#122855',
      'on-brand': '#FFFFFF',
      'text-primary': '#F8F9FA',
      'text-secondary': '#E2E8F0',
      'text-muted': '#8E9BAE',
      success: '#4ADE80',
      warning: '#FBBF24',
      'warning-tint': '#3A2A0E',
      danger: '#F87171',
      'danger-tint': '#3B1818',
      'range-healthy': '#124C34',
      'range-low': '#1E3A5F',
      'range-over': '#59321B',
      'range-obese': '#5E2424',
      scrim: '#04100D',
      'glass-border': '#FFFFFF'
    }
  },
  glass: {
    'opacity-light': 65,
    'opacity-dark': 12,
    frost: 16
  }
} as const;

export const hexToRgbChannels = (hex: string): string => {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((ch) => ch + ch)
          .join('')
      : clean;

  if (!/^[0-9a-fA-F]{6}$/.test(full)) {
    return '255 255 255';
  }

  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  return `${r} ${g} ${b}`;
};

export const getThemeMetaColor = (theme: ThemeVariant, glassEnabled = false): string => {
  if (glassEnabled) {
    return theme === 'dark' ? '#0A0E1B' : '#EEF3FC';
  }
  return theme === 'dark'
    ? CLINICAL_PRECISION_TOKENS.color.dark['bg-app']
    : CLINICAL_PRECISION_TOKENS.color.light['bg-app'];
};

export const getDefaultGlassOpacity = (theme: ThemeVariant): number =>
  theme === 'dark'
    ? CLINICAL_PRECISION_TOKENS.glass['opacity-dark']
    : CLINICAL_PRECISION_TOKENS.glass['opacity-light'];

export const normalizeGlassOpacity = (value: unknown): number | null => {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return null;
  }
  return Math.round(Math.min(100, Math.max(0, value)));
};

export const resolveGlassOpacity = (
  theme: ThemeVariant,
  customOpacity?: number | null
): number => {
  const normalized = normalizeGlassOpacity(customOpacity);
  return normalized !== null ? normalized : getDefaultGlassOpacity(theme);
};

export interface ApplyGlassOptions {
  glassEnabled?: boolean;
  glassOpacity?: number | null;
}

export const applyTokensToRoot = (
  root: HTMLElement,
  theme: ThemeVariant,
  options: ApplyGlassOptions = {}
): void => {
  const palette = CLINICAL_PRECISION_TOKENS.color[theme];
  const opacity = resolveGlassOpacity(theme, options.glassOpacity);
  const glassEnabled = Boolean(options.glassEnabled);

  if (root.dataset) {
    root.dataset.theme = theme;
    root.dataset.glass = glassEnabled ? 'on' : 'off';
  }

  if (!root.style || typeof root.style.setProperty !== 'function') {
    return;
  }

  (Object.keys(palette) as Array<keyof ClinicalColorPalette>).forEach((key) => {
    root.style.setProperty(`--color-${key}`, palette[key]);
    root.style.setProperty(`--color-${key}-rgb`, hexToRgbChannels(palette[key]));
  });

  root.style.setProperty('--color-glass-border-rgb', hexToRgbChannels(palette['glass-border']));
  root.style.setProperty('--glass-frost', `${CLINICAL_PRECISION_TOKENS.glass.frost}px`);
  root.style.setProperty('--glass-opacity', `${opacity}%`);
};
