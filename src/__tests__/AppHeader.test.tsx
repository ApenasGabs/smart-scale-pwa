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

  it('renderiza container raiz com overflow-x-clip e header compacto para mobile sem overflow', () => {
    const html = renderToStaticMarkup(<App />);

    expect(html).toContain('overflow-x-clip');
    expect(html).toContain('<header');
    expect(html).not.toContain('backdrop-blur');
    expect(html).toContain('hidden sm:block');
    expect(html).toContain('aria-label="Perfil:');
    expect(html).toContain('hidden sm:inline max-w-[90px] truncate');
  });
});
