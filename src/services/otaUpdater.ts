import { Capacitor } from '@capacitor/core';
import { CapacitorUpdater } from '@capgo/capacitor-updater';

export const OTA_VERSION_URL = 'https://scale.apenasgabs.dev/version.json';
const RESUME_CHECK_COOLDOWN_MS = 5 * 60 * 1000;

export interface RemoteVersionManifest {
  webVersion: string;
  nativeVersion: string;
  bundleUrl: string;
  apkUrl: string;
  notes?: string;
}

export type OtaUpdateStatus =
  | 'idle'
  | 'checking'
  | 'up-to-date'
  | 'downloading'
  | 'ready-to-reload'
  | 'native-update-available'
  | 'error';

export interface OtaUpdateState {
  status: OtaUpdateStatus;
  currentWebVersion: string;
  currentNativeVersion: string | null;
  remoteManifest: RemoteVersionManifest | null;
  downloadedVersion: string | null;
  errorMessage: string | null;
  lastCheckedAt: string | null;
}

export const getAppWebVersion = (): string => {
  if (typeof __APP_WEB_VERSION__ !== 'undefined' && __APP_WEB_VERSION__) {
    return __APP_WEB_VERSION__.replace(/^v/i, '');
  }
  return '0.0.0';
};

export const parseSemver = (version: string): [number, number, number] | null => {
  const cleaned = version.trim().replace(/^v/i, '').split(/[-+]/)[0];
  if (!cleaned) return null;

  const parts = cleaned.split('.');
  if (parts.length === 0 || parts.length > 3) return null;

  const nums: number[] = [];
  for (const part of parts) {
    if (!/^\d+$/.test(part)) return null;
    nums.push(Number.parseInt(part, 10));
  }

  return [nums[0] ?? 0, nums[1] ?? 0, nums[2] ?? 0];
};

export const compareSemver = (a: string, b: string): number => {
  const parsedA = parseSemver(a);
  const parsedB = parseSemver(b);
  if (!parsedA || !parsedB) return 0;

  for (let i = 0; i < 3; i += 1) {
    if (parsedA[i] > parsedB[i]) return 1;
    if (parsedA[i] < parsedB[i]) return -1;
  }
  return 0;
};

export const isNewerSemver = (candidate: string, current: string): boolean => {
  return compareSemver(candidate, current) > 0;
};

export const isValidHttpsUrl = (rawUrl: string): boolean => {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
};

export const parseVersionManifest = (payload: unknown): RemoteVersionManifest => {
  if (!payload || typeof payload !== 'object') {
    throw new Error('Manifesto de versão inválido.');
  }

  const data = payload as Record<string, unknown>;
  const webVersion = typeof data.webVersion === 'string' ? data.webVersion.trim() : '';
  const nativeVersion = typeof data.nativeVersion === 'string' ? data.nativeVersion.trim() : '';
  const bundleUrl = typeof data.bundleUrl === 'string' ? data.bundleUrl.trim() : '';
  const apkUrl = typeof data.apkUrl === 'string' ? data.apkUrl.trim() : '';
  const notes = typeof data.notes === 'string' ? data.notes.trim() : undefined;

  if (!parseSemver(webVersion) || !parseSemver(nativeVersion)) {
    throw new Error('Versões semver ausentes ou inválidas em version.json.');
  }
  if (!isValidHttpsUrl(bundleUrl) || !isValidHttpsUrl(apkUrl)) {
    throw new Error('URLs de atualização devem usar HTTPS.');
  }

  return { webVersion, nativeVersion, bundleUrl, apkUrl, notes };
};

export interface OtaUpdaterDeps {
  isNativePlatform?: () => boolean;
  fetchFn?: typeof fetch;
  updater?: Pick<typeof CapacitorUpdater, 'notifyAppReady' | 'current' | 'download' | 'next' | 'set' | 'reload'>;
  now?: () => number;
  versionUrl?: string;
}

export class OtaUpdaterService {
  private state: OtaUpdateState;
  private listeners = new Set<(state: OtaUpdateState) => void>();
  private inFlightCheck: Promise<OtaUpdateState> | null = null;
  private lastCheckTimestamp = 0;
  private deps: Required<OtaUpdaterDeps>;

  constructor(deps: OtaUpdaterDeps = {}) {
    this.deps = {
      isNativePlatform: deps.isNativePlatform ?? (() => Capacitor.isNativePlatform()),
      fetchFn: deps.fetchFn ?? ((input, init) => fetch(input, init)),
      updater: deps.updater ?? CapacitorUpdater,
      now: deps.now ?? (() => Date.now()),
      versionUrl: deps.versionUrl ?? OTA_VERSION_URL
    };

    this.state = {
      status: 'idle',
      currentWebVersion: getAppWebVersion(),
      currentNativeVersion: null,
      remoteManifest: null,
      downloadedVersion: null,
      errorMessage: null,
      lastCheckedAt: null
    };
  }

  getState(): OtaUpdateState {
    return { ...this.state };
  }

  subscribe(listener: (state: OtaUpdateState) => void): () => void {
    this.listeners.add(listener);
    listener(this.getState());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private setState(patch: Partial<OtaUpdateState>): OtaUpdateState {
    this.state = { ...this.state, ...patch };
    const snapshot = this.getState();
    this.listeners.forEach((listener) => listener(snapshot));
    return snapshot;
  }

  async notifyAppReady(): Promise<void> {
    if (!this.deps.isNativePlatform()) return;
    try {
      await this.deps.updater.notifyAppReady();
    } catch (error) {
      console.warn('[OTA] Falha ao notificar app ready:', error);
    }
  }

  async getCurrentVersions(): Promise<{ webVersion: string; nativeVersion: string | null }> {
    const builtinWeb = getAppWebVersion();
    if (!this.deps.isNativePlatform()) {
      return { webVersion: builtinWeb, nativeVersion: null };
    }

    try {
      const current = await this.deps.updater.current();
      const bundleVersion =
        current.bundle && current.bundle.id !== 'builtin' && current.bundle.version
          ? current.bundle.version.replace(/^v/i, '')
          : builtinWeb;
      const nativeVersion = current.native ? current.native.replace(/^v/i, '') : null;

      return {
        webVersion: bundleVersion,
        nativeVersion
      };
    } catch (error) {
      console.warn('[OTA] Falha ao ler versão atual do CapacitorUpdater:', error);
      return { webVersion: builtinWeb, nativeVersion: null };
    }
  }

  async refreshCurrentVersions(): Promise<OtaUpdateState> {
    const versions = await this.getCurrentVersions();
    return this.setState({
      currentWebVersion: versions.webVersion,
      currentNativeVersion: versions.nativeVersion
    });
  }

  async checkForUpdatesIfDue(): Promise<OtaUpdateState | null> {
    if (!this.deps.isNativePlatform()) return null;
    const elapsed = this.deps.now() - this.lastCheckTimestamp;
    if (this.lastCheckTimestamp > 0 && elapsed < RESUME_CHECK_COOLDOWN_MS) {
      return null;
    }
    return this.checkForUpdates();
  }

  async checkForUpdates(options: { applyImmediately?: boolean } = {}): Promise<OtaUpdateState> {
    if (this.inFlightCheck) {
      return this.inFlightCheck;
    }

    this.inFlightCheck = this.runCheckForUpdates(options).finally(() => {
      this.inFlightCheck = null;
    });
    return this.inFlightCheck;
  }

  private async runCheckForUpdates(options: { applyImmediately?: boolean }): Promise<OtaUpdateState> {
    const isNative = this.deps.isNativePlatform();
    const { webVersion, nativeVersion } = await this.getCurrentVersions();

    this.setState({
      status: 'checking',
      currentWebVersion: webVersion,
      currentNativeVersion: nativeVersion,
      errorMessage: null
    });

    try {
      const response = await this.deps.fetchFn(this.deps.versionUrl, { cache: 'no-store' });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status} ao consultar versão.`);
      }
      const rawJson: unknown = await response.json();
      const manifest = parseVersionManifest(rawJson);
      const checkedAt = new Date(this.deps.now()).toISOString();
      this.lastCheckTimestamp = this.deps.now();

      if (isNative && nativeVersion && isNewerSemver(manifest.nativeVersion, nativeVersion)) {
        return this.setState({
          status: 'native-update-available',
          remoteManifest: manifest,
          lastCheckedAt: checkedAt
        });
      }

      if (isNative && isNewerSemver(manifest.webVersion, webVersion)) {
        if (this.state.downloadedVersion === manifest.webVersion && !options.applyImmediately) {
          return this.setState({
            status: 'ready-to-reload',
            remoteManifest: manifest,
            lastCheckedAt: checkedAt
          });
        }

        this.setState({
          status: 'downloading',
          remoteManifest: manifest,
          lastCheckedAt: checkedAt
        });

        const bundle = await this.deps.updater.download({
          url: manifest.bundleUrl,
          version: manifest.webVersion
        });

        if (options.applyImmediately) {
          await this.deps.updater.set({ id: bundle.id });
        } else {
          await this.deps.updater.next({ id: bundle.id });
        }

        return this.setState({
          status: 'ready-to-reload',
          remoteManifest: manifest,
          downloadedVersion: manifest.webVersion,
          lastCheckedAt: checkedAt
        });
      }

      return this.setState({
        status: 'up-to-date',
        remoteManifest: manifest,
        lastCheckedAt: checkedAt
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Erro ao verificar atualizações.';
      return this.setState({
        status: 'error',
        errorMessage: message
      });
    }
  }

  async applyDownloadedUpdate(): Promise<void> {
    if (!this.deps.isNativePlatform()) return;
    await this.deps.updater.reload();
  }
}

export const otaUpdaterService = new OtaUpdaterService();
