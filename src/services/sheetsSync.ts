import {
  ActivityLevel,
  Gender,
  MeasurementRecord,
  RemoteSheetMeasurementDeleteRef,
  RemoteSheetMeasurementRow,
  RemoteSheetProfileRow,
  SyncConfig,
  SyncConnectionResult,
  SyncProvider,
  SyncProviderId,
  SyncPullResult,
  SyncPushPayload,
  SyncPushResult,
  SyncQueueItem,
  SyncRunResult,
  SyncStatus,
  UserProfile
} from '../types';
import {
  StorageService,
  buildMeasurementFromOkokFields,
  extractOkokCsvRow,
  getTimestampDedupKey,
  parseOptionalNumber,
  parseRowTimestamp
} from './storage';
import {
  connectGoogleOAuth as startGoogleOAuth,
  disconnectGoogleOAuth as revokeGoogleOAuth,
  handleOAuthCallbackUrl,
  isGoogleOAuthConfigured
} from './googleOAuth';
import { OAuthSheetsProvider, ProvisionedSpreadsheet } from './oauthSheetsProvider';

export const SYNC_STORAGE_KEYS = {
  CONFIG: 'smart_scale_sync_config',
  QUEUE: 'smart_scale_sync_queue'
} as const;

const DEFAULT_TIMEOUT_MS = 15_000;
const BASE_RETRY_DELAY_MS = 5_000;
const MAX_RETRY_DELAY_MS = 15 * 60_000;
const PRODUCTION_WORKER_ENDPOINT = 'https://scale.apenasgabs.dev/api/sheets-sync';
const SPREADSHEET_ID_REGEX = /^[A-Za-z0-9_-]{20,120}$/;

export const getDefaultSyncProvider = (): SyncProviderId =>
  isGoogleOAuthConfigured() ? 'google_oauth' : 'service_account';

export const DEFAULT_SYNC_CONFIG: SyncConfig = {
  provider: 'service_account',
  enabled: false,
  webAppUrl: '',
  secretToken: '',
  spreadsheetUrl: '',
  spreadsheetId: '',
  autoSync: true
};

export interface UrlValidationResult {
  valid: boolean;
  normalizedUrl?: string;
  error?: string;
}

export interface SpreadsheetUrlValidationResult extends UrlValidationResult {
  spreadsheetId?: string;
}

export interface SheetsWorkerInfo {
  configured: boolean;
  serviceAccountEmail: string;
  templateSpreadsheetUrl: string;
}

const normalizeEnvValue = (val: unknown): string =>
  typeof val === 'string' ? val.trim() : '';

export const resolveSheetsWorkerEndpoint = (): string => {
  // Exact static access is required so Vite injects VITE_* at build time
  const envUrl = normalizeEnvValue(import.meta.env.VITE_SHEETS_WORKER_URL);
  if (envUrl) return envUrl;

  if (typeof window !== 'undefined') {
    const origin = window.location?.origin ?? '';
    if (origin === 'https://localhost' || origin.startsWith('capacitor://')) {
      return PRODUCTION_WORKER_ENDPOINT;
    }
  }

  return '/api/sheets-sync';
};

export const getEnvServiceAccountEmail = (): string =>
  normalizeEnvValue(import.meta.env.VITE_GOOGLE_SERVICE_ACCOUNT_EMAIL);

export const getEnvTemplateSpreadsheetUrl = (): string =>
  normalizeEnvValue(import.meta.env.VITE_SHEETS_TEMPLATE_URL);

/**
 * Extrai e valida o spreadsheetId a partir de uma URL normal do Google Sheets
 * (https://docs.google.com/spreadsheets/d/<id>/edit) ou de um ID direto.
 */
export const validateSpreadsheetUrl = (rawInput: string): SpreadsheetUrlValidationResult => {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { valid: false, error: 'Cole a URL da sua planilha do Google Sheets.' };
  }

  if (SPREADSHEET_ID_REGEX.test(trimmed)) {
    return {
      valid: true,
      spreadsheetId: trimmed,
      normalizedUrl: `https://docs.google.com/spreadsheets/d/${trimmed}/edit`
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, error: 'URL inválida. Copie o link da barra de endereços da planilha.' };
  }

  if (parsed.protocol !== 'https:') {
    return { valid: false, error: 'A URL da planilha deve usar HTTPS.' };
  }

  if (parsed.username || parsed.password) {
    return { valid: false, error: 'A URL não deve conter credenciais embutidas.' };
  }

  if (parsed.hostname.toLowerCase() !== 'docs.google.com') {
    return {
      valid: false,
      error: 'Domínio não permitido. Use uma URL oficial de docs.google.com/spreadsheets.'
    };
  }

  if (parsed.pathname.startsWith('/spreadsheets/d/e/')) {
    return {
      valid: false,
      error:
        'Esse é um link de publicação na web (/d/e/...). Copie a URL normal de edição/compartilhamento (/spreadsheets/d/...).'
    };
  }

  const match = /^\/spreadsheets\/d\/([A-Za-z0-9_-]{20,120})(?:\/|$)/.exec(parsed.pathname);
  if (!match) {
    return {
      valid: false,
      error: 'Não foi possível identificar o ID da planilha na URL informada.'
    };
  }

  const spreadsheetId = match[1];
  return {
    valid: true,
    spreadsheetId,
    normalizedUrl: `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`
  };
};

/**
 * Valida estritamente URLs de Web App do Google Apps Script:
 * https://script.google.com/macros/s/<id>/exec
 */
export const validateAppsScriptUrl = (rawUrl: string): UrlValidationResult => {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { valid: false, error: 'Informe a URL do Web App do Google Apps Script.' };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, error: 'URL inválida. Verifique o endereço copiado do Apps Script.' };
  }

  if (parsed.protocol !== 'https:') {
    return { valid: false, error: 'A URL do Apps Script deve usar HTTPS.' };
  }

  if (parsed.username || parsed.password) {
    return { valid: false, error: 'A URL não deve conter credenciais embutidas.' };
  }

  if (parsed.hostname.toLowerCase() !== 'script.google.com') {
    return {
      valid: false,
      error: 'Domínio não permitido. Use uma URL oficial de script.google.com.'
    };
  }

  if (!/^\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(parsed.pathname)) {
    return {
      valid: false,
      error: 'Formato inválido. A URL deve seguir https://script.google.com/macros/s/.../exec'
    };
  }

  return {
    valid: true,
    normalizedUrl: `${parsed.origin}${parsed.pathname}`
  };
};

interface AppsScriptResponseEnvelope {
  ok?: boolean;
  error?: string;
  message?: string;
  sheetNames?: string[];
  templateVersion?: string;
  pushedMeasurements?: number;
  pushedProfiles?: number;
  deletedMeasurements?: number;
  measurements?: RemoteSheetMeasurementRow[];
  profiles?: RemoteSheetProfileRow[];
}

const postToAppsScript = async (
  config: SyncConfig,
  body: Record<string, unknown>,
  timeoutMs = DEFAULT_TIMEOUT_MS
): Promise<AppsScriptResponseEnvelope> => {
  const validation = validateAppsScriptUrl(config.webAppUrl);
  if (!validation.valid || !validation.normalizedUrl) {
    throw new Error(validation.error || 'URL do Google Apps Script inválida.');
  }

  const controller = new AbortController();
  const timeoutId = globalThis.setTimeout(() => controller.abort(), timeoutMs);

  try {
    // Content-Type text/plain evita CORS preflight (OPTIONS), que o Apps Script não suporta.
    const response = await fetch(validation.normalizedUrl, {
      method: 'POST',
      redirect: 'follow',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8'
      },
      body: JSON.stringify({
        ...body,
        ...(config.secretToken?.trim() ? { token: config.secretToken.trim() } : {})
      }),
      signal: controller.signal
    });

    if (!response.ok) {
      throw new Error(`Erro HTTP ${response.status} ao comunicar com o Google Apps Script.`);
    }

    const rawText = await response.text();
    let parsed: AppsScriptResponseEnvelope;
    try {
      parsed = JSON.parse(rawText) as AppsScriptResponseEnvelope;
    } catch {
      throw new Error(
        'Resposta inválida do Apps Script. Confirme se o Web App foi implantado com acesso "Qualquer pessoa".'
      );
    }

    if (parsed.ok === false) {
      throw new Error(parsed.error || 'O Google Apps Script recusou a requisição.');
    }

    return parsed;
  } catch (err: unknown) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error('Tempo limite excedido ao conectar com o Google Apps Script.');
    }
    throw err instanceof Error ? err : new Error('Falha desconhecida ao comunicar com o Google Apps Script.');
  } finally {
    globalThis.clearTimeout(timeoutId);
  }
};

export class AppsScriptSyncProvider implements SyncProvider {
  readonly id = 'apps_script' as const;
  readonly name = 'Google Apps Script (Webhook Pessoal)';

  constructor(private readonly timeoutMs = DEFAULT_TIMEOUT_MS) {}

  isConfigured(config: SyncConfig): boolean {
    return Boolean(config.enabled && validateAppsScriptUrl(config.webAppUrl).valid);
  }

  async testConnection(config: SyncConfig): Promise<SyncConnectionResult> {
    const res = await postToAppsScript(config, { action: 'ping' }, this.timeoutMs);
    return {
      ok: true,
      message: res.message || 'Conexão validada com sucesso.',
      sheetNames: Array.isArray(res.sheetNames) ? res.sheetNames : undefined,
      templateVersion: typeof res.templateVersion === 'string' ? res.templateVersion : undefined
    };
  }

  async push(config: SyncConfig, payload: SyncPushPayload): Promise<SyncPushResult> {
    const deletedMeasurements = payload.deletedMeasurements ?? [];
    if (
      payload.measurements.length === 0 &&
      payload.profiles.length === 0 &&
      deletedMeasurements.length === 0
    ) {
      return { pushedMeasurements: 0, pushedProfiles: 0, deletedMeasurements: 0 };
    }

    const res = await postToAppsScript(
      config,
      {
        action: 'push',
        measurements: payload.measurements,
        profiles: payload.profiles,
        ...(deletedMeasurements.length > 0 ? { deletedMeasurements } : {})
      },
      this.timeoutMs
    );

    return {
      pushedMeasurements:
        typeof res.pushedMeasurements === 'number'
          ? res.pushedMeasurements
          : payload.measurements.length,
      pushedProfiles:
        typeof res.pushedProfiles === 'number' ? res.pushedProfiles : payload.profiles.length,
      deletedMeasurements:
        typeof res.deletedMeasurements === 'number'
          ? res.deletedMeasurements
          : deletedMeasurements.length
    };
  }

  async pull(config: SyncConfig): Promise<SyncPullResult> {
    const res = await postToAppsScript(config, { action: 'pull' }, this.timeoutMs);
    return {
      measurements: Array.isArray(res.measurements) ? res.measurements : [],
      profiles: Array.isArray(res.profiles) ? res.profiles : []
    };
  }
}

export const fetchSheetsWorkerInfo = async (
  timeoutMs = 8_000
): Promise<SheetsWorkerInfo> => {
  const fallback: SheetsWorkerInfo = {
    configured: Boolean(getEnvServiceAccountEmail()),
    serviceAccountEmail: getEnvServiceAccountEmail(),
    templateSpreadsheetUrl: getEnvTemplateSpreadsheetUrl()
  };

  if (typeof fetch !== 'function') return fallback;

  const controller = new AbortController();
  const timeoutId = globalThis.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(resolveSheetsWorkerEndpoint(), {
      method: 'GET',
      signal: controller.signal
    });
    if (!response.ok) return fallback;
    const data = (await response.json()) as Partial<SheetsWorkerInfo>;
    return {
      configured: Boolean(data.configured ?? fallback.configured),
      serviceAccountEmail:
        typeof data.serviceAccountEmail === 'string' && data.serviceAccountEmail.trim()
          ? data.serviceAccountEmail.trim()
          : fallback.serviceAccountEmail,
      templateSpreadsheetUrl:
        typeof data.templateSpreadsheetUrl === 'string' && data.templateSpreadsheetUrl.trim()
          ? data.templateSpreadsheetUrl.trim()
          : fallback.templateSpreadsheetUrl
    };
  } catch {
    return fallback;
  } finally {
    globalThis.clearTimeout(timeoutId);
  }
};

const postToSheetsWorker = async (
  config: SyncConfig,
  body: Record<string, unknown>,
  timeoutMs = DEFAULT_TIMEOUT_MS
): Promise<AppsScriptResponseEnvelope> => {
  const validation = validateSpreadsheetUrl(config.spreadsheetUrl || config.spreadsheetId || '');
  if (!validation.valid || !validation.spreadsheetId) {
    throw new Error(validation.error || 'URL da planilha Google Sheets inválida.');
  }

  const controller = new AbortController();
  const timeoutId = globalThis.setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(resolveSheetsWorkerEndpoint(), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json; charset=utf-8'
      },
      body: JSON.stringify({
        ...body,
        spreadsheetId: validation.spreadsheetId
      }),
      signal: controller.signal
    });

    const rawText = await response.text();
    let parsed: AppsScriptResponseEnvelope;
    try {
      parsed = JSON.parse(rawText) as AppsScriptResponseEnvelope;
    } catch {
      throw new Error(
        `Resposta inválida do servidor de sincronização (HTTP ${response.status}).`
      );
    }

    if (!response.ok || parsed.ok === false) {
      throw new Error(
        parsed.error || `Erro HTTP ${response.status} ao sincronizar com Google Sheets.`
      );
    }

    return parsed;
  } catch (err: unknown) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error('Tempo limite excedido ao conectar com o servidor de sincronização.');
    }
    throw err instanceof Error
      ? err
      : new Error('Falha desconhecida ao comunicar com o servidor de sincronização.');
  } finally {
    globalThis.clearTimeout(timeoutId);
  }
};

export class ServiceAccountSyncProvider implements SyncProvider {
  readonly id = 'service_account' as const;
  readonly name = 'Planilha Padrão (Service Account)';

  constructor(private readonly timeoutMs = DEFAULT_TIMEOUT_MS) {}

  isConfigured(config: SyncConfig): boolean {
    return Boolean(
      config.enabled &&
        validateSpreadsheetUrl(config.spreadsheetUrl || config.spreadsheetId || '').valid
    );
  }

  async testConnection(config: SyncConfig): Promise<SyncConnectionResult> {
    const res = await postToSheetsWorker(config, { action: 'ping' }, this.timeoutMs);
    return {
      ok: true,
      message: res.message || 'Planilha conectada e abas verificadas.',
      sheetNames: Array.isArray(res.sheetNames) ? res.sheetNames : undefined,
      templateVersion: typeof res.templateVersion === 'string' ? res.templateVersion : undefined
    };
  }

  async push(config: SyncConfig, payload: SyncPushPayload): Promise<SyncPushResult> {
    const deletedMeasurements = payload.deletedMeasurements ?? [];
    if (
      payload.measurements.length === 0 &&
      payload.profiles.length === 0 &&
      deletedMeasurements.length === 0
    ) {
      return { pushedMeasurements: 0, pushedProfiles: 0, deletedMeasurements: 0 };
    }

    const res = await postToSheetsWorker(
      config,
      {
        action: 'push',
        measurements: payload.measurements,
        profiles: payload.profiles,
        ...(deletedMeasurements.length > 0 ? { deletedMeasurements } : {})
      },
      this.timeoutMs
    );

    return {
      pushedMeasurements:
        typeof res.pushedMeasurements === 'number'
          ? res.pushedMeasurements
          : payload.measurements.length,
      pushedProfiles:
        typeof res.pushedProfiles === 'number' ? res.pushedProfiles : payload.profiles.length,
      deletedMeasurements:
        typeof res.deletedMeasurements === 'number'
          ? res.deletedMeasurements
          : deletedMeasurements.length
    };
  }

  async pull(config: SyncConfig): Promise<SyncPullResult> {
    const res = await postToSheetsWorker(config, { action: 'pull' }, this.timeoutMs);
    return {
      measurements: Array.isArray(res.measurements) ? res.measurements : [],
      profiles: Array.isArray(res.profiles) ? res.profiles : []
    };
  }
}

export const measurementToSheetRow = (record: MeasurementRecord): RemoteSheetMeasurementRow => {
  const okokFields = extractOkokCsvRow(record);
  return {
    id: record.id,
    user_id: record.userId,
    timestamp: record.timestamp,
    ...okokFields,
    notes: record.notes ?? ''
  };
};

export const profileToSheetRow = (profile: UserProfile): RemoteSheetProfileRow => ({
  id: profile.id,
  name: profile.name,
  gender: profile.gender,
  height_cm: profile.heightCm,
  birth_date: profile.birthDate,
  activity_level: profile.activityLevel,
  target_weight_kg: profile.targetWeightKg ?? '',
  created_at: profile.createdAt
});

const isValidGender = (value: unknown): value is Gender => value === 'male' || value === 'female';

const isValidActivityLevel = (value: unknown): value is ActivityLevel =>
  value === 'sedentary' || value === 'moderate' || value === 'active' || value === 'athlete';

export const sheetRowToProfile = (row: RemoteSheetProfileRow): UserProfile | null => {
  const id = typeof row.id === 'string' ? row.id.trim() : '';
  const name = typeof row.name === 'string' ? row.name.trim() : '';
  if (!id || !name) return null;

  const heightCm = parseOptionalNumber(row.height_cm);
  const resolvedHeight =
    heightCm !== undefined && heightCm >= 50 && heightCm <= 250 ? Math.round(heightCm) : 175;
  const targetWeight = parseOptionalNumber(row.target_weight_kg);
  const birthDateRaw = typeof row.birth_date === 'string' ? row.birth_date.trim() : '';
  const birthDate = /^\d{4}-\d{2}-\d{2}/.test(birthDateRaw)
    ? birthDateRaw.slice(0, 10)
    : '1995-06-15';
  const createdAtRaw = typeof row.created_at === 'string' ? row.created_at.trim() : '';
  const createdAt =
    createdAtRaw && Number.isFinite(Date.parse(createdAtRaw))
      ? new Date(createdAtRaw).toISOString()
      : new Date().toISOString();

  return {
    id,
    name,
    gender: isValidGender(row.gender) ? row.gender : 'male',
    heightCm: resolvedHeight,
    birthDate,
    activityLevel: isValidActivityLevel(row.activity_level) ? row.activity_level : 'moderate',
    targetWeightKg: targetWeight !== undefined && targetWeight > 0 ? targetWeight : undefined,
    createdAt
  };
};

export const sheetRowToMeasurement = (
  row: RemoteSheetMeasurementRow,
  users: UserProfile[],
  fallbackUser: UserProfile
): MeasurementRecord | null => {
  const parsedDate = parseRowTimestamp(row.date, row.time, row.timestamp, false);
  if (!parsedDate) return null;

  const rawUserId = typeof row.user_id === 'string' ? row.user_id.trim() : '';
  const matchedUser = users.find((u) => u.id === rawUserId) ?? fallbackUser;
  const resolvedUser: UserProfile = rawUserId
    ? { ...matchedUser, id: rawUserId }
    : matchedUser;

  const rawId = typeof row.id === 'string' ? row.id.trim() : '';
  const recordId = rawId || `sheet-${resolvedUser.id}-${parsedDate.getTime()}`;
  const notes = typeof row.notes === 'string' ? row.notes : undefined;

  return buildMeasurementFromOkokFields(
    {
      weightKg: parseOptionalNumber(row.weight_kg),
      bmi: parseOptionalNumber(row.bmi),
      bodyFatPercentage: parseOptionalNumber(row.fat_percentage),
      fatMassKg: parseOptionalNumber(row.fat_mass_kg),
      obesityPercentage: parseOptionalNumber(row.obesity_percentage),
      musclePercentage: parseOptionalNumber(row.muscle_percentage),
      muscleMassKg: parseOptionalNumber(row.muscle_kg),
      skeletalMusclePercentage: parseOptionalNumber(row.skeletal_muscle_percentage),
      skeletalMuscleMassKg: parseOptionalNumber(row.skeletal_muscle_kg),
      proteinPercentage: parseOptionalNumber(row.protein_percentage),
      waterPercentage: parseOptionalNumber(row.water_percentage),
      waterLiters: parseOptionalNumber(row.water_liters),
      bmrKcal: parseOptionalNumber(row.bmr_kcal),
      boneMassKg: parseOptionalNumber(row.bone_kg),
      metabolicAge: parseOptionalNumber(row.metabolic_age),
      leanBodyMassKg: parseOptionalNumber(row.lean_body_mass_kg),
      visceralFat: parseOptionalNumber(row.visceral_fat),
      impedanceOhms: parseOptionalNumber(row.impedance_ohms),
      age: parseOptionalNumber(row.age),
      heightCm: parseOptionalNumber(row.height_cm),
      targetWeightKg: parseOptionalNumber(row.target_weight_kg),
      weightGoalDeltaKg: parseOptionalNumber(row.weight_goal_delta_kg)
    },
    resolvedUser,
    parsedDate,
    recordId,
    notes
  );
};

export const buildMeasurementUserTimestampKey = (userId: string, timestamp: string): string =>
  `${userId}::${getTimestampDedupKey(timestamp)}`;

const computeNextRetryIso = (attempts: number, nowMs = Date.now()): string => {
  const exponent = Math.max(0, attempts - 1);
  const delay = Math.min(MAX_RETRY_DELAY_MS, BASE_RETRY_DELAY_MS * Math.pow(2, exponent));
  return new Date(nowMs + delay).toISOString();
};

const isOnline = (): boolean =>
  typeof navigator === 'undefined' || navigator.onLine !== false;

type StatusListener = (status: SyncStatus) => void;

export class SheetsSyncService {
  private customProvider: SyncProvider | null;
  private readonly serviceAccountProvider = new ServiceAccountSyncProvider();
  private readonly appsScriptProvider = new AppsScriptSyncProvider();
  private readonly oauthProvider = new OAuthSheetsProvider();
  private statusListeners = new Set<StatusListener>();
  private inFlightSync: Promise<SyncRunResult> | null = null;
  private flushChain: Promise<unknown> = Promise.resolve();
  private isSyncingFlag = false;

  constructor(provider?: SyncProvider) {
    this.customProvider = provider ?? null;
  }

  setProvider(provider: SyncProvider): void {
    this.customProvider = provider;
  }

  private getProvider(config: SyncConfig): SyncProvider {
    if (this.customProvider) return this.customProvider;
    if (config.provider === 'apps_script') return this.appsScriptProvider;
    if (config.provider === 'google_oauth') return this.oauthProvider;
    return this.serviceAccountProvider;
  }

  async connectGoogleOAuth(): Promise<ProvisionedSpreadsheet> {
    const tokenState = await startGoogleOAuth();
    const current = this.getConfig();
    const provisioned = await this.oauthProvider.ensureSpreadsheet(
      { ...current, provider: 'google_oauth' },
      tokenState.accessToken
    );

    this.saveConfig({
      ...current,
      provider: 'google_oauth',
      enabled: true,
      spreadsheetId: provisioned.spreadsheetId,
      spreadsheetUrl: provisioned.spreadsheetUrl,
      lastError: undefined
    });

    return provisioned;
  }

  async disconnectGoogleOAuth(): Promise<void> {
    await revokeGoogleOAuth();
    const current = this.getConfig();
    if (current.provider === 'google_oauth') {
      this.saveConfig({
        ...current,
        enabled: false,
        lastError: undefined
      });
    } else {
      this.notifyListeners();
    }
  }

  async completeGoogleOAuthCallback(callbackUrl: string): Promise<boolean> {
    const tokenState = await handleOAuthCallbackUrl(callbackUrl);
    if (!tokenState) return false;

    const current = this.getConfig();
    const provisioned = await this.oauthProvider.ensureSpreadsheet(
      { ...current, provider: 'google_oauth' },
      tokenState.accessToken
    );

    this.saveConfig({
      ...current,
      provider: 'google_oauth',
      enabled: true,
      spreadsheetId: provisioned.spreadsheetId,
      spreadsheetUrl: provisioned.spreadsheetUrl,
      lastError: undefined
    });

    await this.syncNow({ force: true });
    return true;
  }

  getConfig(): SyncConfig {
    try {
      const raw = localStorage.getItem(SYNC_STORAGE_KEYS.CONFIG);
      if (!raw) {
        return {
          ...DEFAULT_SYNC_CONFIG,
          provider: getDefaultSyncProvider()
        };
      }
      const parsed = JSON.parse(raw) as Partial<SyncConfig>;
      const webAppUrl = typeof parsed.webAppUrl === 'string' ? parsed.webAppUrl : '';
      const spreadsheetUrl =
        typeof parsed.spreadsheetUrl === 'string' ? parsed.spreadsheetUrl : '';
      const spreadsheetId =
        typeof parsed.spreadsheetId === 'string' ? parsed.spreadsheetId : '';
      const provider =
        parsed.provider === 'service_account' ||
        parsed.provider === 'apps_script' ||
        parsed.provider === 'google_oauth'
          ? parsed.provider
          : webAppUrl
            ? 'apps_script'
            : getDefaultSyncProvider();

      return {
        provider,
        enabled: Boolean(parsed.enabled),
        webAppUrl,
        secretToken: typeof parsed.secretToken === 'string' ? parsed.secretToken : '',
        spreadsheetUrl,
        spreadsheetId,
        autoSync: parsed.autoSync !== undefined ? Boolean(parsed.autoSync) : true,
        lastSyncAt: typeof parsed.lastSyncAt === 'string' ? parsed.lastSyncAt : undefined,
        lastError: typeof parsed.lastError === 'string' ? parsed.lastError : undefined
      };
    } catch {
      return {
        ...DEFAULT_SYNC_CONFIG,
        provider: getDefaultSyncProvider()
      };
    }
  }

  saveConfig(next: SyncConfig): SyncConfig {
    const webAppValidation = next.webAppUrl.trim()
      ? validateAppsScriptUrl(next.webAppUrl)
      : { valid: false, normalizedUrl: '' };
    const sheetValidation = (next.spreadsheetUrl ?? '').trim()
      ? validateSpreadsheetUrl(next.spreadsheetUrl ?? '')
      : next.spreadsheetId?.trim()
        ? validateSpreadsheetUrl(next.spreadsheetId)
        : { valid: false, normalizedUrl: '', spreadsheetId: '' };

    const sanitized: SyncConfig = {
      ...next,
      webAppUrl: webAppValidation.normalizedUrl ?? next.webAppUrl.trim(),
      secretToken: next.secretToken?.trim() ?? '',
      spreadsheetUrl: sheetValidation.normalizedUrl ?? (next.spreadsheetUrl?.trim() ?? ''),
      spreadsheetId: sheetValidation.spreadsheetId ?? (next.spreadsheetId?.trim() ?? '')
    };
    localStorage.setItem(SYNC_STORAGE_KEYS.CONFIG, JSON.stringify(sanitized));
    this.notifyListeners();
    return sanitized;
  }

  getQueue(): SyncQueueItem[] {
    try {
      const raw = localStorage.getItem(SYNC_STORAGE_KEYS.QUEUE);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed.filter(
        (item): item is SyncQueueItem =>
          Boolean(
            item &&
              typeof item === 'object' &&
              typeof item.id === 'string' &&
              (item.entityType === 'measurement' || item.entityType === 'profile') &&
              typeof item.payloadId === 'string'
          )
      );
    } catch {
      return [];
    }
  }

  private saveQueue(queue: SyncQueueItem[]): void {
    localStorage.setItem(SYNC_STORAGE_KEYS.QUEUE, JSON.stringify(queue));
    this.notifyListeners();
  }

  clearQueue(): void {
    localStorage.removeItem(SYNC_STORAGE_KEYS.QUEUE);
    this.notifyListeners();
  }

  getStatus(): SyncStatus {
    const config = this.getConfig();
    const queue = this.getQueue();

    const provider = this.getProvider(config);
    if (!provider.isConfigured(config)) {
      return {
        kind: 'unconfigured',
        pendingCount: queue.length,
        lastSyncAt: config.lastSyncAt,
        lastError: config.lastError
      };
    }

    if (this.isSyncingFlag) {
      return {
        kind: 'syncing',
        pendingCount: queue.length,
        lastSyncAt: config.lastSyncAt,
        lastError: config.lastError
      };
    }

    if (config.lastError) {
      return {
        kind: 'error',
        pendingCount: queue.length,
        lastSyncAt: config.lastSyncAt,
        lastError: config.lastError
      };
    }

    if (queue.length > 0) {
      return {
        kind: 'pending',
        pendingCount: queue.length,
        lastSyncAt: config.lastSyncAt
      };
    }

    return {
      kind: config.lastSyncAt ? 'synced' : 'idle',
      pendingCount: 0,
      lastSyncAt: config.lastSyncAt
    };
  }

  subscribeStatus(listener: StatusListener): () => void {
    this.statusListeners.add(listener);
    return () => {
      this.statusListeners.delete(listener);
    };
  }

  private notifyListeners(): void {
    const status = this.getStatus();
    this.statusListeners.forEach((listener) => listener(status));
  }

  /**
   * Enfileira apenas medições estabilizadas (nunca pacotes BLE intermediários).
   */
  enqueueMeasurement(record: MeasurementRecord): boolean {
    if (!record.isStabilized) {
      return false;
    }
    return this.upsertQueueItem('measurement', record.id);
  }

  enqueueProfile(profile: UserProfile): boolean {
    return this.upsertQueueItem('profile', profile.id);
  }

  /**
   * Enfileira exclusão de medição para sincronizar com o Google Sheets (offline-first).
   * Substitui qualquer item de upsert pendente do mesmo registro na fila local.
   */
  enqueueMeasurementDeletion(
    record: Pick<MeasurementRecord, 'id'> & Partial<Pick<MeasurementRecord, 'userId' | 'timestamp'>>
  ): boolean {
    const id = record.id?.trim();
    if (!id) return false;

    const nowIso = new Date().toISOString();
    const queue = this.getQueue();
    const existingIdx = queue.findIndex(
      (item) => item.entityType === 'measurement' && item.payloadId === id
    );

    const deleteItem: SyncQueueItem = {
      id: `q-measurement-${id}`,
      entityType: 'measurement',
      action: 'delete',
      payloadId: id,
      ...(record.userId ? { userId: record.userId } : {}),
      ...(record.timestamp ? { timestamp: record.timestamp } : {}),
      enqueuedAt: nowIso,
      attempts: 0,
      nextRetryAt: nowIso
    };

    if (existingIdx >= 0) {
      queue[existingIdx] = deleteItem;
    } else {
      queue.push(deleteItem);
    }

    this.saveQueue(queue);
    return true;
  }

  private upsertQueueItem(entityType: 'measurement' | 'profile', payloadId: string): boolean {
    const nowIso = new Date().toISOString();
    const queue = this.getQueue();
    const existingIdx = queue.findIndex(
      (item) => item.entityType === entityType && item.payloadId === payloadId
    );

    if (existingIdx >= 0) {
      queue[existingIdx] = {
        ...queue[existingIdx],
        action: 'upsert',
        userId: undefined,
        timestamp: undefined,
        enqueuedAt: nowIso,
        nextRetryAt: nowIso
      };
    } else {
      queue.push({
        id: `q-${entityType}-${payloadId}`,
        entityType,
        action: 'upsert',
        payloadId,
        enqueuedAt: nowIso,
        attempts: 0,
        nextRetryAt: nowIso
      });
    }

    this.saveQueue(queue);
    return true;
  }

  async testConnection(overrideConfig?: SyncConfig): Promise<SyncConnectionResult> {
    const config = overrideConfig ?? this.getConfig();
    return this.getProvider(config).testConnection(config);
  }

  async flushQueue(options: { force?: boolean; nowMs?: number } = {}): Promise<{
    pushedMeasurements: number;
    pushedProfiles: number;
    deletedMeasurements: number;
    pushedMeasurementIds: string[];
    pushedProfileIds: string[];
    deletedMeasurementIds: string[];
    remainingQueue: number;
  }> {
    // Serializa chamadas concorrentes de flushQueue para evitar dois provider.push()
    // simultâneos lendo/mutando índices de linhas da mesma planilha.
    const nextRun = this.flushChain
      .catch(() => undefined)
      .then(() => this.executeFlushQueue(options));
    this.flushChain = nextRun.catch(() => undefined);
    return nextRun;
  }

  private async executeFlushQueue(options: { force?: boolean; nowMs?: number } = {}): Promise<{
    pushedMeasurements: number;
    pushedProfiles: number;
    deletedMeasurements: number;
    pushedMeasurementIds: string[];
    pushedProfileIds: string[];
    deletedMeasurementIds: string[];
    remainingQueue: number;
  }> {
    const config = this.getConfig();
    const provider = this.getProvider(config);
    const queue = this.getQueue();
    if (!provider.isConfigured(config) || queue.length === 0) {
      return {
        pushedMeasurements: 0,
        pushedProfiles: 0,
        deletedMeasurements: 0,
        pushedMeasurementIds: [],
        pushedProfileIds: [],
        deletedMeasurementIds: [],
        remainingQueue: queue.length
      };
    }

    const nowMs = options.nowMs ?? Date.now();
    const readyItems = options.force
      ? queue
      : queue.filter((item) => {
          const retryAtMs = Date.parse(item.nextRetryAt);
          return !Number.isFinite(retryAtMs) || retryAtMs <= nowMs;
        });

    if (readyItems.length === 0) {
      return {
        pushedMeasurements: 0,
        pushedProfiles: 0,
        deletedMeasurements: 0,
        pushedMeasurementIds: [],
        pushedProfileIds: [],
        deletedMeasurementIds: [],
        remainingQueue: queue.length
      };
    }

    if (!isOnline()) {
      const errorMsg = 'Sem conexão com a internet. Os dados permanecem na fila offline.';
      this.markItemsFailed(readyItems, errorMsg, nowMs);
      throw new Error(errorMsg);
    }

    const allMeasurements = StorageService.getMeasurements();
    const allUsers = StorageService.getUsers();
    const measurementMap = new Map(allMeasurements.map((m) => [m.id, m]));
    const userMap = new Map(allUsers.map((u) => [u.id, u]));

    const measurementsToPush: RemoteSheetMeasurementRow[] = [];
    const profilesToPush: RemoteSheetProfileRow[] = [];
    const deletedMeasurementsToPush: RemoteSheetMeasurementDeleteRef[] = [];
    const pushedMeasurementIds: string[] = [];
    const pushedProfileIds: string[] = [];
    const deletedMeasurementIds: string[] = [];
    const sentItemSnapshots = new Map<
      string,
      { action: SyncQueueItem['action']; enqueuedAt: string }
    >();

    for (const item of readyItems) {
      if (item.entityType === 'measurement' && item.action === 'delete') {
        deletedMeasurementsToPush.push({
          id: item.payloadId,
          ...(item.userId ? { user_id: item.userId } : {}),
          ...(item.timestamp ? { timestamp: item.timestamp } : {})
        });
        deletedMeasurementIds.push(item.payloadId);
        sentItemSnapshots.set(item.id, { action: item.action, enqueuedAt: item.enqueuedAt });
      } else if (item.entityType === 'measurement') {
        const record = measurementMap.get(item.payloadId);
        if (record && record.isStabilized) {
          measurementsToPush.push(measurementToSheetRow(record));
          pushedMeasurementIds.push(record.id);
        }
        sentItemSnapshots.set(item.id, { action: item.action, enqueuedAt: item.enqueuedAt });
      } else if (item.entityType === 'profile') {
        const user = userMap.get(item.payloadId);
        if (user) {
          profilesToPush.push(profileToSheetRow(user));
          pushedProfileIds.push(user.id);
        }
        sentItemSnapshots.set(item.id, { action: item.action, enqueuedAt: item.enqueuedAt });
      }
    }

    try {
      const result = await provider.push(config, {
        measurements: measurementsToPush,
        profiles: profilesToPush,
        ...(deletedMeasurementsToPush.length > 0
          ? { deletedMeasurements: deletedMeasurementsToPush }
          : {})
      });

      const remaining = this.getQueue().filter((item) => {
        const snap = sentItemSnapshots.get(item.id);
        if (!snap) return true;
        // Só remove se o item ainda for exatamente o mesmo snapshot enviado
        // (protege delete enfileirado enquanto um upsert do mesmo id estava em voo).
        return item.action !== snap.action || item.enqueuedAt !== snap.enqueuedAt;
      });
      this.saveQueue(remaining);
      this.saveConfig({
        ...this.getConfig(),
        lastError: undefined
      });

      return {
        pushedMeasurements: result.pushedMeasurements,
        pushedProfiles: result.pushedProfiles,
        deletedMeasurements:
          typeof result.deletedMeasurements === 'number'
            ? result.deletedMeasurements
            : deletedMeasurementsToPush.length,
        pushedMeasurementIds,
        pushedProfileIds,
        deletedMeasurementIds,
        remainingQueue: remaining.length
      };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Erro ao enviar fila de sincronização.';
      this.markItemsFailed(readyItems, msg, nowMs);
      throw err instanceof Error ? err : new Error(msg);
    }
  }

  private markItemsFailed(failedItems: SyncQueueItem[], errorMessage: string, nowMs: number): void {
    const failedSnapshots = new Map(
      failedItems.map((i) => [i.id, { action: i.action, enqueuedAt: i.enqueuedAt }])
    );
    const updatedQueue = this.getQueue().map((item) => {
      const snap = failedSnapshots.get(item.id);
      if (!snap || item.action !== snap.action || item.enqueuedAt !== snap.enqueuedAt) {
        return item;
      }
      const attempts = item.attempts + 1;
      return {
        ...item,
        attempts,
        nextRetryAt: computeNextRetryIso(attempts, nowMs),
        lastError: errorMessage
      };
    });
    this.saveQueue(updatedQueue);
    this.saveConfig({
      ...this.getConfig(),
      lastError: errorMessage
    });
  }

  /**
   * Executa sincronização bidirecional completa (Push da fila + Pull + Backfill local).
   */
  async syncNow(options: { force?: boolean } = {}): Promise<SyncRunResult> {
    if (this.inFlightSync) {
      return this.inFlightSync;
    }

    const runPromise = this.executeSyncNow(options);
    this.inFlightSync = runPromise;
    try {
      return await runPromise;
    } finally {
      this.inFlightSync = null;
    }
  }

  private async executeSyncNow(options: { force?: boolean }): Promise<SyncRunResult> {
    const config = this.getConfig();
    const provider = this.getProvider(config);
    if (!provider.isConfigured(config)) {
      throw new Error('Sincronização com Google Sheets não configurada ou desativada.');
    }

    if (!isOnline()) {
      const offlineMsg = 'Dispositivo offline. As alterações continuarão na fila até a conexão retornar.';
      this.saveConfig({ ...config, lastError: offlineMsg });
      throw new Error(offlineMsg);
    }

    this.isSyncingFlag = true;
    this.notifyListeners();

    try {
      const force = options.force !== false;
      const queuedResult = await this.flushQueue({ force });
      let pushedMeasurements = queuedResult.pushedMeasurements;
      let pushedProfiles = queuedResult.pushedProfiles;
      const deletedMeasurements = queuedResult.deletedMeasurements;

      const pulled = await provider.pull(this.getConfig());

      // 1. Merge profiles remotos com deduplicação por id
      const pendingProfileIds = new Set(
        this.getQueue()
          .filter((q) => q.entityType === 'profile')
          .map((q) => q.payloadId)
      );
      const localUsers = StorageService.getUsers();
      const localUserIds = new Set(localUsers.map((u) => u.id));
      const newProfiles: UserProfile[] = [];
      const remoteProfileIds = new Set<string>();

      for (const rawProfile of pulled.profiles) {
        const parsed = sheetRowToProfile(rawProfile);
        if (!parsed) continue;
        remoteProfileIds.add(parsed.id);
        if (!localUserIds.has(parsed.id) && !pendingProfileIds.has(parsed.id)) {
          localUserIds.add(parsed.id);
          newProfiles.push(parsed);
        }
      }

      if (newProfiles.length > 0) {
        StorageService.saveUsers([...localUsers, ...newProfiles]);
      }

      // 2. Merge medições remotas com deduplicação por id e fallback (userId, timestamp)
      const updatedUsers = StorageService.getUsers();
      const activeUser = StorageService.getActiveUser();
      const localMeasurements = StorageService.getMeasurements();

      const localIdSet = new Set(localMeasurements.map((m) => m.id));
      const localUserTsSet = new Set(
        localMeasurements.map((m) => buildMeasurementUserTimestampKey(m.userId, m.timestamp))
      );

      // Evita ressuscitar medições cuja exclusão ainda esteja pendente na fila
      const pendingDeleteItems = this.getQueue().filter(
        (q) => q.entityType === 'measurement' && q.action === 'delete'
      );
      const pendingDeleteIds = new Set(pendingDeleteItems.map((q) => q.payloadId));
      const pendingDeleteUserTsKeys = new Set(
        pendingDeleteItems
          .filter((q) => q.userId && q.timestamp)
          .map((q) => buildMeasurementUserTimestampKey(q.userId as string, q.timestamp as string))
      );

      const remoteIdSet = new Set<string>();
      const remoteUserTsSet = new Set<string>();
      const newMeasurements: MeasurementRecord[] = [];
      let skippedDuplicates = 0;

      for (const rawRow of pulled.measurements) {
        const parsed = sheetRowToMeasurement(rawRow, updatedUsers, activeUser);
        if (!parsed) continue;

        const userTsKey = buildMeasurementUserTimestampKey(parsed.userId, parsed.timestamp);
        remoteIdSet.add(parsed.id);
        remoteUserTsSet.add(userTsKey);

        if (
          pendingDeleteIds.has(parsed.id) ||
          pendingDeleteUserTsKeys.has(userTsKey)
        ) {
          skippedDuplicates++;
          continue;
        }

        if (localIdSet.has(parsed.id) || localUserTsSet.has(userTsKey)) {
          skippedDuplicates++;
          continue;
        }

        localIdSet.add(parsed.id);
        localUserTsSet.add(userTsKey);
        newMeasurements.push(parsed);
      }

      if (newMeasurements.length > 0) {
        StorageService.mergeMeasurements(newMeasurements);
      }

      // 3. Backfill: envia registros locais estabilizados que ainda não estão na planilha
      const justPushedMeasurementIds = new Set(queuedResult.pushedMeasurementIds);
      const justPushedProfileIds = new Set(queuedResult.pushedProfileIds);

      const missingMeasurements = localMeasurements
        .filter((m) => m.isStabilized && !justPushedMeasurementIds.has(m.id))
        .filter(
          (m) =>
            !remoteIdSet.has(m.id) &&
            !remoteUserTsSet.has(buildMeasurementUserTimestampKey(m.userId, m.timestamp))
        )
        .map(measurementToSheetRow);

      const missingProfiles = updatedUsers
        .filter((u) => !remoteProfileIds.has(u.id) && !justPushedProfileIds.has(u.id))
        .map(profileToSheetRow);

      if (missingMeasurements.length > 0 || missingProfiles.length > 0) {
        const backfillRes = await provider.push(this.getConfig(), {
          measurements: missingMeasurements,
          profiles: missingProfiles
        });
        pushedMeasurements += backfillRes.pushedMeasurements;
        pushedProfiles += backfillRes.pushedProfiles;
      }

      const syncedAt = new Date().toISOString();
      this.saveConfig({
        ...this.getConfig(),
        lastSyncAt: syncedAt,
        lastError: undefined
      });

      return {
        pushedMeasurements,
        pushedProfiles,
        deletedMeasurements,
        pulledMeasurements: newMeasurements.length,
        pulledProfiles: newProfiles.length,
        skippedDuplicates,
        remainingQueue: this.getQueue().length,
        syncedAt
      };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Falha na sincronização com Google Sheets.';
      this.saveConfig({
        ...this.getConfig(),
        lastError: msg
      });
      throw err instanceof Error ? err : new Error(msg);
    } finally {
      this.isSyncingFlag = false;
      this.notifyListeners();
    }
  }

  private async flushIfAutoSyncEnabled(): Promise<void> {
    const config = this.getConfig();
    if (!this.getProvider(config).isConfigured(config) || !config.autoSync) return;
    try {
      await this.flushQueue({ force: false });
      this.saveConfig({
        ...this.getConfig(),
        lastSyncAt: new Date().toISOString(),
        lastError: undefined
      });
    } catch {
      // Erro já registrado na fila/config com backoff para retry automático.
    }
  }

  /**
   * Dispara sincronização em segundo plano para medições estabilizadas sem bloquear a UI.
   */
  async enqueueAndSyncMeasurement(record: MeasurementRecord): Promise<void> {
    if (!this.enqueueMeasurement(record)) return;
    await this.flushIfAutoSyncEnabled();
  }

  async enqueueAndSyncMeasurementDeletion(
    record: Pick<MeasurementRecord, 'id'> & Partial<Pick<MeasurementRecord, 'userId' | 'timestamp'>>
  ): Promise<void> {
    if (!this.enqueueMeasurementDeletion(record)) return;
    await this.flushIfAutoSyncEnabled();
  }

  async enqueueAndSyncProfile(profile: UserProfile): Promise<void> {
    this.enqueueProfile(profile);
    await this.flushIfAutoSyncEnabled();
  }

  initAutoSyncListeners(onSyncComplete?: () => void): () => void {
    if (typeof window === 'undefined') return () => {};

    const handleOnline = () => {
      const config = this.getConfig();
      if (!this.getProvider(config).isConfigured(config) || !config.autoSync) return;
      if (this.getQueue().length === 0) return;

      void this.flushQueue({ force: true })
        .then(() => {
          this.saveConfig({
            ...this.getConfig(),
            lastSyncAt: new Date().toISOString(),
            lastError: undefined
          });
          onSyncComplete?.();
        })
        .catch(() => {
          // Mantém itens na fila com próximo retry agendado.
        });
    };

    window.addEventListener('online', handleOnline);
    return () => {
      window.removeEventListener('online', handleOnline);
    };
  }
}

export const sheetsSyncService = new SheetsSyncService();
