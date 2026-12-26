import { describe, it, expect } from 'vitest';
import {
  CLINICAL_PRECISION_TOKENS,
  applyTokensToRoot,
  getDefaultGlassOpacity,
  getThemeMetaColor,
  hexToRgbChannels,
  normalizeGlassOpacity,
  resolveGlassOpacity
} from '../tokens';

describe('Clinical Precision Tokens (43 tokens)', () => {
  it('declara exatamente 43 tokens oficiais (20 light + 20 dark + 3 glass)', () => {
    const lightKeys = Object.keys(CLINICAL_PRECISION_TOKENS.color.light);
    const darkKeys = Object.keys(CLINICAL_PRECISION_TOKENS.color.dark);
    const glassKeys = Object.keys(CLINICAL_PRECISION_TOKENS.glass);

    expect(lightKeys).toHaveLength(20);
    expect(darkKeys).toHaveLength(20);
    expect(glassKeys).toHaveLength(3);
    expect(lightKeys.length + darkKeys.length + glassKeys.length).toBe(43);

    expect(CLINICAL_PRECISION_TOKENS.color.light).toEqual({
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
    });

    expect(CLINICAL_PRECISION_TOKENS.color.dark).toEqual({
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
    });

    expect(CLINICAL_PRECISION_TOKENS.glass).toEqual({
      'opacity-light': 65,
      'opacity-dark': 12,
      frost: 16
    });
  });

  it('converte hex em canais RGB e resolve defaults por tema', () => {
    expect(hexToRgbChannels('#FFFFFF')).toBe('255 255 255');
    expect(hexToRgbChannels('#112247')).toBe('17 34 71');
    expect(getThemeMetaColor('light')).toBe('#F8F9FA');
    expect(getThemeMetaColor('dark')).toBe('#0F172A');
    expect(getThemeMetaColor('light', true)).toBe('#EEF3FC');
    expect(getThemeMetaColor('dark', true)).toBe('#0A0E1B');
    expect(getDefaultGlassOpacity('light')).toBe(65);
    expect(getDefaultGlassOpacity('dark')).toBe(12);
  });

  it('normaliza e resolve translucidez dentro de 0..100', () => {
    expect(normalizeGlassOpacity(null)).toBeNull();
    expect(normalizeGlassOpacity(Number.NaN)).toBeNull();
    expect(normalizeGlassOpacity(-10)).toBe(0);
    expect(normalizeGlassOpacity(150)).toBe(100);
    expect(normalizeGlassOpacity(42.6)).toBe(43);

    expect(resolveGlassOpacity('light', null)).toBe(65);
    expect(resolveGlassOpacity('dark', null)).toBe(12);
    expect(resolveGlassOpacity('dark', 40)).toBe(40);
  });

  it('aplica todas as CSS variables e data-glass no root', () => {
    const styleMap = new Map<string, string>();
    const fakeRoot = {
      dataset: {} as DOMStringMap,
      style: {
        setProperty: (k: string, v: string) => {
          styleMap.set(k, v);
        }
      }
    } as unknown as HTMLElement;

    applyTokensToRoot(fakeRoot, 'dark', { glassEnabled: true, glassOpacity: null });
    expect(fakeRoot.dataset.theme).toBe('dark');
    expect(fakeRoot.dataset.glass).toBe('on');
    expect(styleMap.get('--color-bg-app')).toBe('#0F172A');
    expect(styleMap.get('--color-surface')).toBe('#112247');
    expect(styleMap.get('--color-surface-rgb')).toBe('17 34 71');
    expect(styleMap.get('--color-scrim')).toBe('#04100D');
    expect(styleMap.get('--color-scrim-rgb')).toBe('4 16 13');
    expect(styleMap.get('--color-danger')).toBe('#F87171');
    expect(styleMap.get('--color-danger-tint')).toBe('#3B1818');
    expect(styleMap.get('--color-glass-border')).toBe('#FFFFFF');
    expect(styleMap.get('--glass-frost')).toBe('16px');
    expect(styleMap.get('--glass-opacity')).toBe('12%');

    applyTokensToRoot(fakeRoot, 'light', { glassEnabled: false, glassOpacity: 80 });
    expect(fakeRoot.dataset.theme).toBe('light');
    expect(fakeRoot.dataset.glass).toBe('off');
    expect(styleMap.get('--color-brand')).toBe('#1D63ED');
    expect(styleMap.get('--color-brand-rgb')).toBe('29 99 237');
    expect(styleMap.get('--color-surface-rgb')).toBe('255 255 255');
    expect(styleMap.get('--color-scrim-rgb')).toBe('15 23 42');
    expect(styleMap.get('--glass-opacity')).toBe('80%');
  });
});
