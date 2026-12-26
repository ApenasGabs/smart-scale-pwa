import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { applyThemeToDocument, subscribeToSystemTheme } from '../theme';

describe('theme service', () => {
  const originalDocument = globalThis.document;
  const originalWindow = globalThis.window;

  let classSet: Set<string>;
  let styleMap: Map<string, string>;
  let colorSchemeValue: string;
  let backgroundColorValue: string;
  let dataset: Record<string, string>;
  let metaContent: string;

  beforeEach(() => {
    classSet = new Set<string>();
    styleMap = new Map<string, string>();
    colorSchemeValue = '';
    backgroundColorValue = '';
    dataset = {};
    metaContent = '';

    const fakeRoot = {
      dataset,
      classList: {
        add: (c: string) => classSet.add(c),
        remove: (c: string) => classSet.delete(c)
      },
      style: {
        set colorScheme(v: string) {
          colorSchemeValue = v;
        },
        get colorScheme(): string {
          return colorSchemeValue;
        },
        set backgroundColor(v: string) {
          backgroundColorValue = v;
        },
        get backgroundColor(): string {
          return backgroundColorValue;
        },
        setProperty: (k: string, v: string) => styleMap.set(k, v)
      }
    };

    const fakeMeta = {
      setAttribute: (_name: string, value: string) => {
        metaContent = value;
      }
    };

    Object.defineProperty(globalThis, 'document', {
      configurable: true,
      value: {
        documentElement: fakeRoot,
        querySelector: (selector: string) =>
          selector === 'meta[name="theme-color"]' ? fakeMeta : null
      }
    });
  });

  afterEach(() => {
    Object.defineProperty(globalThis, 'document', {
      configurable: true,
      value: originalDocument
    });
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      value: originalWindow
    });
  });

  it('aplica tema claro com vidro desligado por padrão e theme-color acompanhando o fundo #F8F9FA', () => {
    const effective = applyThemeToDocument('light');
    expect(effective).toBe('light');
    expect(classSet.has('dark')).toBe(false);
    expect(dataset.theme).toBe('light');
    expect(dataset.glass).toBe('off');
    expect(styleMap.get('--glass-opacity')).toBe('65%');
    expect(styleMap.get('--glass-frost')).toBe('16px');
    expect(colorSchemeValue).toBe('light');
    expect(backgroundColorValue).toBe('#F8F9FA');
    expect(metaContent).toBe('#F8F9FA');
  });

  it('aplica tema escuro com vidro ligado e opacidade padrão 12% ou personalizada', () => {
    const effectiveDefault = applyThemeToDocument('dark', {
      glassEnabled: true,
      glassOpacity: null
    });
    expect(effectiveDefault).toBe('dark');
    expect(classSet.has('dark')).toBe(true);
    expect(dataset.theme).toBe('dark');
    expect(dataset.glass).toBe('on');
    expect(styleMap.get('--glass-opacity')).toBe('12%');
    expect(colorSchemeValue).toBe('dark');
    expect(backgroundColorValue).toBe('#0A0E1B');
    expect(metaContent).toBe('#0A0E1B');

    applyThemeToDocument('dark', { glassEnabled: false });
    expect(backgroundColorValue).toBe('#0F172A');
    expect(metaContent).toBe('#0F172A');

    applyThemeToDocument('light', { glassEnabled: true });
    expect(backgroundColorValue).toBe('#EEF3FC');
    expect(metaContent).toBe('#EEF3FC');

    applyThemeToDocument('dark', { glassEnabled: true, glassOpacity: 48 });
    expect(styleMap.get('--glass-opacity')).toBe('48%');
  });

  it('reage a mudanças do tema do sistema preservando opções de vidro', () => {
    let registeredListener: ((ev: MediaQueryListEvent) => void) | null = null;
    let removed = false;

    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      value: {
        matchMedia: () => ({
          matches: false,
          addEventListener: (_type: string, fn: (ev: MediaQueryListEvent) => void) => {
            registeredListener = fn;
          },
          removeEventListener: () => {
            removed = true;
          }
        })
      }
    });

    const updates: string[] = [];
    const unsubscribe = subscribeToSystemTheme(
      'system',
      (eff) => updates.push(eff),
      { glassEnabled: true, glassOpacity: null }
    );

    expect(registeredListener).not.toBeNull();
    registeredListener!({ matches: true } as MediaQueryListEvent);

    expect(updates).toEqual(['dark']);
    expect(dataset.theme).toBe('dark');
    expect(dataset.glass).toBe('on');
    expect(styleMap.get('--glass-opacity')).toBe('12%');

    unsubscribe();
    expect(removed).toBe(true);
  });
});
