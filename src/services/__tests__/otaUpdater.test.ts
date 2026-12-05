import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  compareSemver,
  isNewerSemver,
  OtaUpdaterService,
  parseSemver,
  parseVersionManifest
} from '../otaUpdater';

describe('otaUpdater semver helpers', () => {
  it('faz parse de versões semver de 1, 2 e 3 partes com prefixo v opcional', () => {
    expect(parseSemver('v0.12.0')).toEqual([0, 12, 0]);
    expect(parseSemver('1.0')).toEqual([1, 0, 0]);
    expect(parseSemver('2')).toEqual([2, 0, 0]);
    expect(parseSemver('1.2.3-beta.1')).toEqual([1, 2, 3]);
    expect(parseSemver('invalid')).toBeNull();
    expect(parseSemver('')).toBeNull();
  });

  it('compara versões semver corretamente', () => {
    expect(compareSemver('0.12.0', '0.11.0')).toBe(1);
    expect(compareSemver('0.11.1', '0.11.0')).toBe(1);
    expect(compareSemver('1.0', '1.0.0')).toBe(0);
    expect(compareSemver('0.10.0', '0.11.0')).toBe(-1);
    expect(isNewerSemver('0.12.0', '0.11.0')).toBe(true);
    expect(isNewerSemver('0.11.0', '0.11.0')).toBe(false);
    expect(isNewerSemver('1.0.1', '1.0')).toBe(true);
  });

  it('valida manifesto version.json e rejeita URLs não-HTTPS', () => {
    const valid = parseVersionManifest({
      webVersion: '0.12.0',
      nativeVersion: '1.0.0',
      bundleUrl: 'https://scale.apenasgabs.dev/web-bundle.zip',
      apkUrl: 'https://github.com/ApenasGabs/smart-scale-pwa/releases/download/v0.12.0/SmartScale-android.apk',
      notes: 'Release v0.12.0'
    });
    expect(valid.webVersion).toBe('0.12.0');

    expect(() =>
      parseVersionManifest({
        webVersion: '0.12.0',
        nativeVersion: '1.0.0',
        bundleUrl: 'http://scale.apenasgabs.dev/web-bundle.zip',
        apkUrl: 'https://example.com/app.apk'
      })
    ).toThrow(/HTTPS/i);

    expect(() =>
      parseVersionManifest({
        webVersion: 'abc',
        nativeVersion: '1.0.0',
        bundleUrl: 'https://scale.apenasgabs.dev/web-bundle.zip',
        apkUrl: 'https://example.com/app.apk'
      })
    ).toThrow(/semver/i);
  });
});

describe('OtaUpdaterService', () => {
  const createMockUpdater = () => ({
    notifyAppReady: vi.fn().mockResolvedValue({ bundle: { id: 'builtin' } }),
    current: vi.fn().mockResolvedValue({
      bundle: { id: 'builtin', version: '', downloaded: '', checksum: '', status: 'success' },
      native: '1.0.0'
    }),
    download: vi.fn().mockResolvedValue({
      id: 'bundle-0-12-0',
      version: '0.12.0',
      downloaded: '2026-12-05T00:00:00Z',
      checksum: 'abc',
      status: 'pending'
    }),
    next: vi.fn().mockResolvedValue({
      id: 'bundle-0-12-0',
      version: '0.12.0',
      downloaded: '2026-12-05T00:00:00Z',
      checksum: 'abc',
      status: 'pending'
    }),
    set: vi.fn().mockResolvedValue(undefined),
    reload: vi.fn().mockResolvedValue(undefined)
  });

  const sampleManifest = {
    webVersion: '0.12.0',
    nativeVersion: '1.0.0',
    bundleUrl: 'https://scale.apenasgabs.dev/web-bundle.zip',
    apkUrl: 'https://github.com/ApenasGabs/smart-scale-pwa/releases/download/v0.12.0/SmartScale-android.apk',
    notes: 'Melhorias OTA'
  };

  let mockUpdater: ReturnType<typeof createMockUpdater>;

  beforeEach(() => {
    mockUpdater = createMockUpdater();
  });

  it('não chama CapacitorUpdater no modo Web/PWA', async () => {
    const fetchFn = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => sampleManifest
    }) as unknown as typeof fetch;

    const service = new OtaUpdaterService({
      isNativePlatform: () => false,
      fetchFn,
      updater: mockUpdater
    });

    await service.notifyAppReady();
    expect(mockUpdater.notifyAppReady).not.toHaveBeenCalled();

    const dueResult = await service.checkForUpdatesIfDue();
    expect(dueResult).toBeNull();

    const manualState = await service.checkForUpdates();
    expect(manualState.status).toBe('up-to-date');
    expect(mockUpdater.download).not.toHaveBeenCalled();
    expect(mockUpdater.next).not.toHaveBeenCalled();

    await service.applyDownloadedUpdate();
    expect(mockUpdater.reload).not.toHaveBeenCalled();
  });

  it('notifica app ready no startup nativo', async () => {
    const service = new OtaUpdaterService({
      isNativePlatform: () => true,
      updater: mockUpdater
    });

    await service.notifyAppReady();
    expect(mockUpdater.notifyAppReady).toHaveBeenCalledTimes(1);
  });

  it('baixa e agenda novo bundle web quando webVersion muda no Android', async () => {
    mockUpdater.current.mockResolvedValue({
      bundle: { id: 'bundle-0-11-0', version: '0.11.0', downloaded: '', checksum: '', status: 'success' },
      native: '1.0.0'
    });

    const fetchFn = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => sampleManifest
    }) as unknown as typeof fetch;

    const service = new OtaUpdaterService({
      isNativePlatform: () => true,
      fetchFn,
      updater: mockUpdater
    });

    const state = await service.checkForUpdates();

    expect(mockUpdater.download).toHaveBeenCalledWith({
      url: sampleManifest.bundleUrl,
      version: '0.12.0'
    });
    expect(mockUpdater.next).toHaveBeenCalledWith({ id: 'bundle-0-12-0' });
    expect(mockUpdater.set).not.toHaveBeenCalled();
    expect(state.status).toBe('ready-to-reload');
    expect(state.downloadedVersion).toBe('0.12.0');

    await service.applyDownloadedUpdate();
    expect(mockUpdater.reload).toHaveBeenCalledTimes(1);
  });

  it('sinaliza native-update-available sem baixar bundle web quando nativeVersion muda', async () => {
    mockUpdater.current.mockResolvedValue({
      bundle: { id: 'builtin', version: '', downloaded: '', checksum: '', status: 'success' },
      native: '1.0.0'
    });

    const fetchFn = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        ...sampleManifest,
        nativeVersion: '1.1.0'
      })
    }) as unknown as typeof fetch;

    const service = new OtaUpdaterService({
      isNativePlatform: () => true,
      fetchFn,
      updater: mockUpdater
    });

    const state = await service.checkForUpdates();

    expect(state.status).toBe('native-update-available');
    expect(state.remoteManifest?.apkUrl).toBe(sampleManifest.apkUrl);
    expect(mockUpdater.download).not.toHaveBeenCalled();
  });

  it('retorna up-to-date quando bundle OTA já está na mesma versão', async () => {
    mockUpdater.current.mockResolvedValue({
      bundle: { id: 'bundle-0-12-0', version: '0.12.0', downloaded: '', checksum: '', status: 'success' },
      native: '1.0.0'
    });

    const fetchFn = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => sampleManifest
    }) as unknown as typeof fetch;

    const service = new OtaUpdaterService({
      isNativePlatform: () => true,
      fetchFn,
      updater: mockUpdater
    });

    const state = await service.checkForUpdates();
    expect(state.status).toBe('up-to-date');
    expect(mockUpdater.download).not.toHaveBeenCalled();
  });

  it('trata falha de rede de forma segura e respeita cooldown em resume', async () => {
    let currentTime = 1_000_000;
    const fetchFn = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ ...sampleManifest, webVersion: '0.0.0' })
      })
      .mockRejectedValueOnce(new Error('Offline')) as unknown as typeof fetch;

    const service = new OtaUpdaterService({
      isNativePlatform: () => true,
      fetchFn,
      updater: mockUpdater,
      now: () => currentTime
    });

    const first = await service.checkForUpdatesIfDue();
    expect(first?.status).toBe('up-to-date');

    // Dentro dos 5 min de cooldown não refaz requisição
    currentTime += 60_000;
    const skipped = await service.checkForUpdatesIfDue();
    expect(skipped).toBeNull();
    expect(fetchFn).toHaveBeenCalledTimes(1);

    // Após 5 min consulta novamente e trata erro offline
    currentTime += 5 * 60_000;
    const errored = await service.checkForUpdatesIfDue();
    expect(errored?.status).toBe('error');
    expect(errored?.errorMessage).toContain('Offline');
  });
});
