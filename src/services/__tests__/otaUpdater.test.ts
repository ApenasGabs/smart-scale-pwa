import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  buildOtaManifest,
  extractNativeVersionFromGradle
} from '../../../scripts/generate-ota-manifest.mjs';

const mockIsNativePlatform = vi.fn<() => boolean>();
const mockNotifyAppReady = vi.fn();
const mockCurrent = vi.fn();
const mockDownload = vi.fn();
const mockSet = vi.fn();
const mockNext = vi.fn();

vi.mock('@capacitor/core', () => ({
  Capacitor: {
    isNativePlatform: () => mockIsNativePlatform()
  }
}));

vi.mock('@capgo/capacitor-updater', () => ({
  CapacitorUpdater: {
    notifyAppReady: (...args: unknown[]) => mockNotifyAppReady(...args),
    current: (...args: unknown[]) => mockCurrent(...args),
    download: (...args: unknown[]) => mockDownload(...args),
    set: (...args: unknown[]) => mockSet(...args),
    next: (...args: unknown[]) => mockNext(...args)
  }
}));

import {
  checkAndApplyOtaUpdate,
  compareVersions,
  getCurrentOtaVersionInfo,
  notifyNativeAppReady,
  parseRemoteVersionManifest
} from '../otaUpdater';

describe('otaUpdater', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.unstubAllGlobals();
  });

  it('compara versões semver corretamente', () => {
    expect(compareVersions('1.1.0', '1.0.0')).toBe(1);
    expect(compareVersions('v1.2.0', '1.2.0')).toBe(0);
    expect(compareVersions('1.0', '1.0.1')).toBe(-1);
    expect(compareVersions('2.0', '1.9.9')).toBe(1);
  });

  it('valida manifesto version.json e rejeita URLs inseguras ou campos ausentes', () => {
    const parsed = parseRemoteVersionManifest({
      webVersion: 'v0.12.0',
      nativeVersion: '1.0',
      bundleUrl: 'https://scale.apenasgabs.dev/web-bundle.zip',
      apkUrl: 'https://github.com/ApenasGabs/smart-scale-pwa/releases/latest/download/SmartScale-android.apk'
    });

    expect(parsed).toEqual({
      webVersion: '0.12.0',
      nativeVersion: '1.0',
      bundleUrl: 'https://scale.apenasgabs.dev/web-bundle.zip',
      apkUrl: 'https://github.com/ApenasGabs/smart-scale-pwa/releases/latest/download/SmartScale-android.apk'
    });

    expect(() =>
      parseRemoteVersionManifest({
        webVersion: '0.12.0',
        nativeVersion: '1.0',
        bundleUrl: 'http://insecure.example.com/bundle.zip'
      })
    ).toThrow();
  });

  it('notifyNativeAppReady é no-op na Web/PWA e chama CapacitorUpdater.notifyAppReady no nativo', async () => {
    mockIsNativePlatform.mockReturnValue(false);
    await expect(notifyNativeAppReady()).resolves.toEqual({ notified: false });
    expect(mockNotifyAppReady).not.toHaveBeenCalled();

    mockIsNativePlatform.mockReturnValue(true);
    mockNotifyAppReady.mockResolvedValue({ bundle: { id: 'builtin' } });
    await expect(notifyNativeAppReady()).resolves.toEqual({ notified: true });
    expect(mockNotifyAppReady).toHaveBeenCalledTimes(1);
  });

  it('retorna unsupported e mantém compatibilidade Web/PWA sem chamar plugin nativo', async () => {
    mockIsNativePlatform.mockReturnValue(false);
    const result = await checkAndApplyOtaUpdate();
    expect(result.status).toBe('unsupported');
    expect(result.current.isNative).toBe(false);
    expect(mockCurrent).not.toHaveBeenCalled();
    expect(mockDownload).not.toHaveBeenCalled();
  });

  it('baixa e aplica bundle OTA quando webVersion muda no Android nativo', async () => {
    mockIsNativePlatform.mockReturnValue(true);
    mockCurrent.mockResolvedValue({
      native: '1.0',
      bundle: { id: 'bundle-1', version: '0.11.0' }
    });
    mockDownload.mockResolvedValue({ id: 'bundle-2', version: '0.12.0' });
    mockSet.mockResolvedValue(undefined);

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        webVersion: '0.12.0',
        nativeVersion: '1.0',
        bundleUrl: 'https://scale.apenasgabs.dev/web-bundle.zip',
        apkUrl: 'https://github.com/ApenasGabs/smart-scale-pwa/releases/latest/download/SmartScale-android.apk'
      })
    });
    vi.stubGlobal('fetch', fetchMock);

    const result = await checkAndApplyOtaUpdate({ autoApply: true });
    expect(result.status).toBe('ready');
    expect(mockDownload).toHaveBeenCalledWith({
      url: 'https://scale.apenasgabs.dev/web-bundle.zip',
      version: '0.12.0'
    });
    expect(mockSet).toHaveBeenCalledWith({ id: 'bundle-2' });
  });

  it('exige atualização de APK quando nativeVersion remota for maior que a instalada', async () => {
    mockIsNativePlatform.mockReturnValue(true);
    mockCurrent.mockResolvedValue({
      native: '1.0',
      bundle: { id: 'builtin', version: 'builtin' }
    });

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        webVersion: '0.13.0',
        nativeVersion: '1.1',
        bundleUrl: 'https://scale.apenasgabs.dev/web-bundle.zip',
        apkUrl: 'https://github.com/ApenasGabs/smart-scale-pwa/releases/latest/download/SmartScale-android.apk'
      })
    });
    vi.stubGlobal('fetch', fetchMock);

    const result = await checkAndApplyOtaUpdate();
    expect(result.status).toBe('native-update-required');
    expect(result.apkUrl).toBe(
      'https://github.com/ApenasGabs/smart-scale-pwa/releases/latest/download/SmartScale-android.apk'
    );
    expect(mockDownload).not.toHaveBeenCalled();
    expect(mockSet).not.toHaveBeenCalled();
  });

  it('retorna error amigável quando offline sem quebrar o app', async () => {
    mockIsNativePlatform.mockReturnValue(true);
    mockCurrent.mockResolvedValue({
      native: '1.0',
      bundle: { id: 'bundle-1', version: '0.12.0' }
    });

    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Network offline')));

    const info = await getCurrentOtaVersionInfo();
    expect(info.webVersion).toBe('0.12.0');

    const result = await checkAndApplyOtaUpdate();
    expect(result.status).toBe('error');
    expect(result.message).toContain('Network offline');
  });

  it('gera version.json e extrai versionName do build.gradle no script de CI', () => {
    const gradle = `
      defaultConfig {
        versionCode 1
        versionName "1.0"
      }
    `;
    const nativeVersion = extractNativeVersionFromGradle(gradle);
    expect(nativeVersion).toBe('1.0');

    const manifest = buildOtaManifest({
      webVersion: 'v0.12.0',
      nativeVersion
    });
    expect(manifest).toEqual({
      webVersion: '0.12.0',
      nativeVersion: '1.0',
      bundleUrl: 'https://scale.apenasgabs.dev/web-bundle.zip',
      apkUrl: 'https://github.com/ApenasGabs/smart-scale-pwa/releases/latest/download/SmartScale-android.apk'
    });
  });
});
