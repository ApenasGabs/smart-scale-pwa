import { ThemeMode } from '../types';
import {
  ApplyGlassOptions,
  applyTokensToRoot,
  getThemeMetaColor
} from '../styles/tokens';

export type EffectiveTheme = 'light' | 'dark';

export const getSystemPrefersDark = (): boolean => {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return true;
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
};

export const resolveEffectiveTheme = (
  mode: ThemeMode,
  systemPrefersDark: boolean = getSystemPrefersDark()
): EffectiveTheme => {
  if (mode === 'light') return 'light';
  if (mode === 'dark') return 'dark';
  return systemPrefersDark ? 'dark' : 'light';
};

export const applyThemeToDocument = (
  mode: ThemeMode,
  options: ApplyGlassOptions = {}
): EffectiveTheme => {
  const effective = resolveEffectiveTheme(mode);

  if (typeof document !== 'undefined') {
    const root = document.documentElement;
    if (effective === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    applyTokensToRoot(root, effective, options);

    const metaColor = getThemeMetaColor(effective, Boolean(options.glassEnabled));

    if (root.style) {
      root.style.colorScheme = effective;
      root.style.backgroundColor = metaColor;
    }

    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', metaColor);
    }
  }

  return effective;
};

export const subscribeToSystemTheme = (
  mode: ThemeMode,
  onChange: (effective: EffectiveTheme) => void,
  options: ApplyGlassOptions = {}
): (() => void) => {
  if (
    mode !== 'system' ||
    typeof window === 'undefined' ||
    typeof window.matchMedia !== 'function'
  ) {
    return () => {};
  }

  const mql = window.matchMedia('(prefers-color-scheme: dark)');
  const listener = (event: MediaQueryListEvent) => {
    const effective = applyThemeToDocument(event.matches ? 'dark' : 'light', options);
    onChange(effective);
  };

  if (typeof mql.addEventListener === 'function') {
    mql.addEventListener('change', listener);
    return () => mql.removeEventListener('change', listener);
  }

  return () => {};
};
