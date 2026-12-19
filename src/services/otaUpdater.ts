import { Capacitor } from '@capacitor/core';
import { CapacitorUpdater } from '@capgo/capacitor-updater';

export const DEFAULT_VERSION_MANIFEST_URL = 'https://scale.apenasgabs.dev/version.json';
export const DEFAULT_APK_DOWNLOAD_URL =
  'https://github.com/ApenasGabs/smart-scale-pwa/releases/latest/download/SmartScale-android.apk';

export interface RemoteVersionManifest {
  webVersion: string;
  nativeVersion: string;
  bundleUrl: string;
  apkUrl: string;
}

export type OtaUpdateStatus =
  | 'idle'
  | 'checking'
  | 'up-to-date'
  | 'downloading'
  | 'ready'
  | 'native-update-required'
  | 'error'
  | 'unsupported';

export interface OtaVersionInfo {
  isNative: boolean;
  webVersion: string;
  nativeVersion: string | null;
  bundleId: string | null;
}

export interface OtaCheckResult {
  status: OtaUpdateStatus;
  current: OtaVersionInfo;
  remote?: RemoteVersionManifest;
  apkUrl?: string;
  message?: string;
}

const normalizeEnvValue = (val: unknown): string =>
  typeof val === 'string' ? val.trim() : '';

export const normalizeVersionString = (version: string): string =>
  version.trim().replace(/^v/i, '');

export const getBuiltInWebVersion = (): string => {
  // Exact static access is required so Vite `define` replaces VITE_APP_VERSION at build time
  const envVersion = normalizeEnvValue(import.meta.env.VITE_APP_VERSION);
  return envVersion ? normalizeVersionString(envVersion) : '1.0.0';
};

export const resolveVersionManifestUrl = (): string => {
  const envUrl = normalizeEnvValue(import.meta.env.VITE_OTA_VERSION_URL);
  return envUrl || DEFAULT_VERSION_MANIFEST_URL;
};

/**
 * Compares two dot-separated version strings (e.g. "1.2.0" vs "1.1.9").
 * Returns > 0 if a > b, < 0 if a < b, 0 if equal.
 */
export const compareVersions = (a: string, b: string): number => {
  const parseParts = (v: string): number[] =>
    normalizeVersionString(v)
      .split('-')[0]
      .split('.')
      .map((part) => {
        const parsed = Number.parseInt(part, 10);
        return Number.isNaN(parsed) ? 0 : parsed;
      });

  const partsA = parseParts(a);
  const partsB = parseParts(b);
  const maxLen = Math.max(partsA.length, partsB.length);

  for (let i = 0; i < maxLen; i++) {
    const numA = partsA[i] ?? 0;
    const numB = partsB[i] ?? 0;
    if (numA !== numB) {
      return numA > numB ? 1 : -1;
    }
  }
  return 0;
};

const isSafeHttpsUrl = (value: unknown): value is string => {
  if (typeof value !== 'string' || !value.trim()) return false;
  try {
    const parsed = new URL(value.trim());
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
};

export const parseRemoteVersionManifest = (data: unknown): RemoteVersionManifest => {
  if (!data || typeof data !== 'object') {
    throw new Error('Manifesto de versão inválido.');
  }

  const raw = data as Record<string, unknown>;
  const webVersion = typeof raw.webVersion === 'string' ? normalizeVersionString(raw.webVersion) : '';
  const nativeVersion =
    typeof raw.nativeVersion === 'string' ? normalizeVersionString(raw.nativeVersion) : '';
  const bundleUrl = isSafeHttpsUrl(raw.bundleUrl) ? raw.bundleUrl.trim() : '';
  const apkUrl = isSafeHttpsUrl(raw.apkUrl) ? raw.apkUrl.trim() : DEFAULT_APK_DOWNLOAD_URL;

  if (!webVersion || !nativeVersion || !bundleUrl) {
    throw new Error('Campos obrigatórios ausentes ou inválidos em version.json.');
  }

  return {
    webVersion,
    nativeVersion,
    bundleUrl,
    apkUrl
  };
};

/**
 * Notifies CapacitorUpdater on native startup that the active bundle booted
 * successfully, preventing automatic rollback to the previous bundle.
 */
export const notifyNativeAppReady = async (): Promise<{ notified: boolean }> => {
  if (!Capacitor.isNativePlatform()) {
    return { notified: false };
  }

  try {
    await CapacitorUpdater.notifyAppReady();
    return { notified: true };
  } catch (err) {
    console.warn('Falha ao notificar notifyAppReady() no CapacitorUpdater:', err);
    return { notified: false };
  }
};

export const getCurrentOtaVersionInfo = async (): Promise<OtaVersionInfo> => {
  const builtInVersion = getBuiltInWebVersion();

  if (!Capacitor.isNativePlatform()) {
    return {
      isNative: false,
      webVersion: builtInVersion,
      nativeVersion: null,
      bundleId: null
    };
  }

  try {
    const current = await CapacitorUpdater.current();
    const rawBundleVersion = current.bundle?.version;
    const webVersion =
      rawBundleVersion && rawBundleVersion !== 'builtin'
        ? normalizeVersionString(rawBundleVersion)
        : builtInVersion;

    return {
      isNative: true,
      webVersion,
      nativeVersion: current.native ? normalizeVersionString(current.native) : null,
      bundleId: current.bundle?.id ?? null
    };
  } catch (err) {
    console.warn('Falha ao consultar versão atual no CapacitorUpdater:', err);
    return {
      isNative: true,
      webVersion: builtInVersion,
      nativeVersion: null,
      bundleId: null
    };
  }
};

export const fetchRemoteVersionManifest = async (
  manifestUrl: string = resolveVersionManifestUrl()
): Promise<RemoteVersionManifest> => {
  const response = await fetch(manifestUrl, {
    cache: 'no-store',
    headers: { Accept: 'application/json' }
  });

  if (!response.ok) {
    throw new Error(`Falha ao buscar version.json (HTTP ${response.status}).`);
  }

  const payload: unknown = await response.json();
  return parseRemoteVersionManifest(payload);
};

let activeCheckPromise: Promise<OtaCheckResult> | null = null;

export interface CheckOtaOptions {
  autoApply?: boolean;
  manifestUrl?: string;
  onStatusChange?: (status: OtaUpdateStatus) => void;
}

export const checkAndApplyOtaUpdate = async (
  options: CheckOtaOptions = {}
): Promise<OtaCheckResult> => {
  if (activeCheckPromise) {
    return activeCheckPromise;
  }

  const run = async (): Promise<OtaCheckResult> => {
    const { autoApply = true, manifestUrl, onStatusChange } = options;
    const current = await getCurrentOtaVersionInfo();

    if (!current.isNative) {
      if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
        try {
          const registration = await navigator.serviceWorker.getRegistration();
          await registration?.update();
        } catch {
          // Offline or SW unavailable: keep PWA resilient
        }
      }

      return {
        status: 'unsupported',
        current,
        message: 'Atualizações OTA nativas disponíveis apenas no APK Android. No PWA, o navegador atualiza automaticamente.'
      };
    }

    onStatusChange?.('checking');

    let remote: RemoteVersionManifest;
    try {
      remote = await fetchRemoteVersionManifest(manifestUrl);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Não foi possível verificar atualizações.';
      onStatusChange?.('error');
      return {
        status: 'error',
        current,
        message: `Offline ou erro ao verificar atualizações: ${msg}`
      };
    }

    // Native APK update takes precedence over web bundle OTA
    if (
      current.nativeVersion &&
      compareVersions(remote.nativeVersion, current.nativeVersion) > 0
    ) {
      onStatusChange?.('native-update-required');
      return {
        status: 'native-update-required',
        current,
        remote,
        apkUrl: remote.apkUrl,
        message: `Nova versão do APK (v${remote.nativeVersion}) disponível para download.`
      };
    }

    if (remote.webVersion !== current.webVersion) {
      try {
        onStatusChange?.('downloading');
        const downloaded = await CapacitorUpdater.download({
          url: remote.bundleUrl,
          version: remote.webVersion
        });

        if (autoApply) {
          await CapacitorUpdater.set({ id: downloaded.id });
        } else {
          await CapacitorUpdater.next({ id: downloaded.id });
        }

        onStatusChange?.('ready');
        return {
          status: 'ready',
          current,
          remote,
          message: `Atualização v${remote.webVersion} baixada e aplicada.`
        };
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : 'Falha ao baixar bundle OTA.';
        onStatusChange?.('error');
        return {
          status: 'error',
          current,
          remote,
          message: `Erro ao aplicar atualização OTA: ${msg}`
        };
      }
    }

    onStatusChange?.('up-to-date');
    return {
      status: 'up-to-date',
      current,
      remote,
      message: `Você já está na versão mais recente (v${current.webVersion}).`
    };
  };

  activeCheckPromise = run().finally(() => {
    activeCheckPromise = null;
  });

  return activeCheckPromise;
};
