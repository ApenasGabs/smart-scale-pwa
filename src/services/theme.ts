import { ThemeMode } from '../types';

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

export const applyThemeToDocument = (mode: ThemeMode): EffectiveTheme => {
  const effective = resolveEffectiveTheme(mode);

  if (typeof document !== 'undefined') {
    const root = document.documentElement;
    if (effective === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    root.dataset.theme = effective;

    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', effective === 'dark' ? '#0f172a' : '#0d9488');
    }
  }

  return effective;
};

export const subscribeToSystemTheme = (
  mode: ThemeMode,
  onChange: (effective: EffectiveTheme) => void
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
    const effective = applyThemeToDocument(event.matches ? 'dark' : 'light');
    onChange(effective);
  };

  if (typeof mql.addEventListener === 'function') {
    mql.addEventListener('change', listener);
    return () => mql.removeEventListener('change', listener);
  }

  return () => {};
};
