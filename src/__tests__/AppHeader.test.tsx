import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import App from '../App';

vi.mock('../services/otaUpdater', () => ({
  getCurrentVersionInfo: () => ({
    webVersion: '1.0.0',
    nativeVersion: '1.0.0',
    isNative: false,
  }),
  initOtaUpdater: vi.fn().mockResolvedValue(undefined),
  checkForUpdates: vi.fn().mockResolvedValue({ status: 'up-to-date' }),
}));

describe('App Header Responsivo (Issue #32)', () => {
  const store = new Map<string, string>();

  beforeEach(() => {
    store.clear();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, String(v));
      },
      removeItem: (k: string) => {
        store.delete(k);
      },
      clear: () => store.clear(),
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('renderiza container raiz com overflow-x-clip e header da Home sem barra legada nem backdrop-blur', () => {
    const html = renderToStaticMarkup(<App />);

    expect(html).toContain('overflow-x-clip');
    expect(html).toContain('<header');
    expect(html).not.toContain('backdrop-blur');
    expect(html).not.toContain('SmartScale');
    expect(html).toContain('aria-label="Perfil:');
    expect(html).toContain('aria-label="Sincronização Google Sheets"');
    expect(html).toContain('data-testid="privacy-toggle"');
    expect(html).toContain('flex items-center gap-2 shrink-0');
    expect(html).toContain('min-w-[44px] min-h-[44px]');
    expect(html).toContain('bg-surface border border-border');
  });
});
