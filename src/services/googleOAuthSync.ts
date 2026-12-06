import {
  MEDICOES_SHEET_HEADERS,
  PERFIL_SHEET_HEADERS,
  SHEET_SCHEMA_MAP,
  SheetTabName,
  rowsToObjects
} from '../shared/sheetsSchema';
import {
  RemoteSheetMeasurementRow,
  RemoteSheetProfileRow,
  SyncConfig,
  SyncConnectionResult,
  SyncProvider,
  SyncPullResult,
  SyncPushPayload,
  SyncPushResult
} from '../types';

export const GOOGLE_DRIVE_FILE_SCOPE = 'https://www.googleapis.com/auth/drive.file';
export const DEFAULT_OAUTH_SPREADSHEET_NAME = 'SmartScale - Histórico';
export const DEFAULT_OAUTH_PHOTOS_FOLDER_NAME = 'SmartScale - Fotos';
export const OAUTH_SESSION_STORAGE_KEY = 'smart_scale_google_oauth_session';

const GOOGLE_GIS_SCRIPT_URL = 'https://accounts.google.com/gsi/client';
const GOOGLE_AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const DRIVE_FILES_API = 'https://www.googleapis.com/drive/v3/files';
const DRIVE_UPLOAD_API = 'https://www.googleapis.com/upload/drive/v3/files';
const SHEETS_API_BASE = 'https://sheets.googleapis.com/v4/spreadsheets';
const DEFAULT_TIMEOUT_MS = 15_000;
const TOKEN_EXPIRY_MARGIN_MS = 60_000;
const SPREADSHEET_ID_REGEX = /^[A-Za-z0-9_-]{20,120}$/;

export interface GoogleOAuthSession {
  accessToken: string;
  expiresAtMs: number;
  scope: string;
  obtainedAtIso: string;
}

export interface ProvisionedSpreadsheetResult {
  spreadsheetId: string;
  spreadsheetUrl: string;
  created: boolean;
}

export interface ProgressPhotoUploadResult {
  fileId: string;
  webViewLink?: string;
}

interface GoogleTokenClientResponse {
  access_token?: string;
  expires_in?: number | string;
  scope?: string;
  error?: string;
  error_description?: string;
}

interface GoogleTokenClient {
  requestAccessToken: (overrideConfig?: { prompt?: string }) => void;
}

interface GoogleAccountsOAuth2 {
  initTokenClient: (config: {
    client_id: string;
    scope: string;
    prompt?: string;
    callback: (response: GoogleTokenClientResponse) => void;
    error_callback?: (error: { type?: string; message?: string }) => void;
  }) => GoogleTokenClient;
  revoke?: (token: string, done?: () => void) => void;
}

type WindowWithGoogleAndCapacitor = Window & {
  google?: {
    accounts?: {
      oauth2?: GoogleAccountsOAuth2;
    };
  };
  Capacitor?: {
    isNativePlatform?: () => boolean;
    getPlatform?: () => string;
  };
};

export const getEnvGoogleClientId = (): string => {
  const meta = import.meta as ImportMeta & { env?: Record<string, unknown> };
  const val = meta.env?.VITE_GOOGLE_CLIENT_ID;
  return typeof val === 'string' ? val.trim() : '';
};

export const isNativeCapacitor = (): boolean => {
  if (typeof window === 'undefined') return false;
  const win = window as WindowWithGoogleAndCapacitor;
  try {
    return Boolean(win.Capacitor?.isNativePlatform?.());
  } catch {
    return false;
  }
};

const extractSpreadsheetId = (config: SyncConfig): string => {
  const direct = (config.spreadsheetId ?? '').trim();
  if (SPREADSHEET_ID_REGEX.test(direct)) return direct;
  const rawUrl = (config.spreadsheetUrl ?? '').trim();
  const match = /\/spreadsheets\/d\/([A-Za-z0-9_-]{20,120})(?:\/|$)/.exec(rawUrl);
  return match ? match[1] : '';
};

export const getOAuthSession = (): GoogleOAuthSession | null => {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(OAUTH_SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<GoogleOAuthSession>;
    if (
      typeof parsed.accessToken !== 'string' ||
      !parsed.accessToken.trim() ||
      typeof parsed.expiresAtMs !== 'number' ||
      !Number.isFinite(parsed.expiresAtMs)
    ) {
      return null;
    }
    return {
      accessToken: parsed.accessToken.trim(),
      expiresAtMs: parsed.expiresAtMs,
      scope: typeof parsed.scope === 'string' ? parsed.scope : GOOGLE_DRIVE_FILE_SCOPE,
      obtainedAtIso:
        typeof parsed.obtainedAtIso === 'string' ? parsed.obtainedAtIso : new Date().toISOString()
    };
  } catch {
    return null;
  }
};

export const saveOAuthSession = (session: GoogleOAuthSession): GoogleOAuthSession => {
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(OAUTH_SESSION_STORAGE_KEY, JSON.stringify(session));
  }
  return session;
};

export const clearOAuthSession = (): void => {
  if (typeof localStorage !== 'undefined') {
    localStorage.removeItem(OAUTH_SESSION_STORAGE_KEY);
  }
};

export const getValidOAuthAccessToken = (nowMs = Date.now()): string | null => {
  const session = getOAuthSession();
  if (!session) return null;
  if (session.expiresAtMs - TOKEN_EXPIRY_MARGIN_MS <= nowMs) {
    return null;
  }
  return session.accessToken;
};

export const isOAuthSessionValid = (nowMs = Date.now()): boolean =>
  getValidOAuthAccessToken(nowMs) !== null;

const base64UrlEncode = (bytes: Uint8Array): string => {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
};

export const generatePkcePair = async (): Promise<{
  codeVerifier: string;
  codeChallenge: string;
}> => {
  const randomBytes = new Uint8Array(32);
  crypto.getRandomValues(randomBytes);
  const codeVerifier = base64UrlEncode(randomBytes);
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(codeVerifier));
  const codeChallenge = base64UrlEncode(new Uint8Array(digest));
  return { codeVerifier, codeChallenge };
};

export const buildGooglePkceAuthUrl = (params: {
  clientId: string;
  redirectUri: string;
  codeChallenge: string;
  state?: string;
}): string => {
  const query = new URLSearchParams({
    client_id: params.clientId.trim(),
    redirect_uri: params.redirectUri,
    response_type: 'code',
    scope: GOOGLE_DRIVE_FILE_SCOPE,
    code_challenge: params.codeChallenge,
    code_challenge_method: 'S256',
    include_granted_scopes: 'true',
    prompt: 'consent'
  });
  if (params.state) {
    query.set('state', params.state);
  }
  return `${GOOGLE_AUTH_URL}?${query.toString()}`;
};

export const exchangeGooglePkceCode = async (params: {
  clientId: string;
  code: string;
  codeVerifier: string;
  redirectUri: string;
  timeoutMs?: number;
}): Promise<GoogleOAuthSession> => {
  const controller = new AbortController();
  const timeoutId = globalThis.setTimeout(
    () => controller.abort(),
    params.timeoutMs ?? DEFAULT_TIMEOUT_MS
  );

  try {
    const response = await fetch(GOOGLE_TOKEN_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded'
      },
      body: new URLSearchParams({
        client_id: params.clientId.trim(),
        grant_type: 'authorization_code',
        code: params.code,
        code_verifier: params.codeVerifier,
        redirect_uri: params.redirectUri
      }).toString(),
      signal: controller.signal
    });

    const data = (await response.json()) as GoogleTokenClientResponse;
    if (!response.ok || !data.access_token) {
      throw new Error(
        data.error_description || data.error || `Falha ao trocar código OAuth (${response.status}).`
      );
    }

    const expiresInSec = Number(data.expires_in ?? 3600);
    return saveOAuthSession({
      accessToken: data.access_token,
      expiresAtMs: Date.now() + (Number.isFinite(expiresInSec) ? expiresInSec : 3600) * 1000,
      scope: data.scope || GOOGLE_DRIVE_FILE_SCOPE,
      obtainedAtIso: new Date().toISOString()
    });
  } finally {
    globalThis.clearTimeout(timeoutId);
  }
};

export const loadGoogleIdentityScript = (timeoutMs = 10_000): Promise<void> => {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.reject(new Error('Google Identity Services requer ambiente de navegador.'));
  }

  const win = window as WindowWithGoogleAndCapacitor;
  if (win.google?.accounts?.oauth2) {
    return Promise.resolve();
  }

  return new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${GOOGLE_GIS_SCRIPT_URL}"]`
    );

    const timer = globalThis.setTimeout(() => {
      reject(new Error('Tempo limite excedido ao carregar Google Identity Services.'));
    }, timeoutMs);

    const finish = (err?: Error) => {
      globalThis.clearTimeout(timer);
      if (err) reject(err);
      else resolve();
    };

    if (existing) {
      existing.addEventListener('load', () => finish(), { once: true });
      existing.addEventListener(
        'error',
        () => finish(new Error('Falha ao carregar script de autenticação do Google.')),
        { once: true }
      );
      return;
    }

    const script = document.createElement('script');
    script.src = GOOGLE_GIS_SCRIPT_URL;
    script.async = true;
    script.defer = true;
    script.onload = () => finish();
    script.onerror = () =>
      finish(new Error('Falha ao carregar script de autenticação do Google.'));
    document.head.appendChild(script);
  });
};

export const requestGoogleOAuthToken = async (options?: {
  clientId?: string;
  prompt?: '' | 'none' | 'consent' | 'select_account';
}): Promise<GoogleOAuthSession> => {
  const clientId = (options?.clientId ?? getEnvGoogleClientId()).trim();
  if (!clientId) {
    throw new Error(
      'VITE_GOOGLE_CLIENT_ID não configurado. Configure o Client ID OAuth no Google Cloud Console e nas variáveis de ambiente.'
    );
  }

  await loadGoogleIdentityScript();
  const win = window as WindowWithGoogleAndCapacitor;
  const oauth2 = win.google?.accounts?.oauth2;
  if (!oauth2) {
    throw new Error('Cliente OAuth 2.0 do Google indisponível neste navegador.');
  }

  return new Promise<GoogleOAuthSession>((resolve, reject) => {
    const client = oauth2.initTokenClient({
      client_id: clientId,
      scope: GOOGLE_DRIVE_FILE_SCOPE,
      prompt: options?.prompt ?? 'select_account',
      callback: (response) => {
        if (response.error || !response.access_token) {
          reject(
            new Error(
              response.error_description ||
                response.error ||
                'Autorização Google OAuth cancelada ou sem token de acesso.'
            )
          );
          return;
        }
        const expiresInSec = Number(response.expires_in ?? 3600);
        const session = saveOAuthSession({
          accessToken: response.access_token,
          expiresAtMs:
            Date.now() + (Number.isFinite(expiresInSec) ? expiresInSec : 3600) * 1000,
          scope: response.scope || GOOGLE_DRIVE_FILE_SCOPE,
          obtainedAtIso: new Date().toISOString()
        });
        resolve(session);
      },
      error_callback: (err) => {
        reject(
          new Error(
            err?.message || 'Janela de login do Google fechada ou bloqueada pelo navegador.'
          )
        );
      }
    });

    client.requestAccessToken({ prompt: options?.prompt ?? 'select_account' });
  });
};

const googleApiFetch = async <T>(
  url: string,
  accessToken: string,
  init: RequestInit = {},
  timeoutMs = DEFAULT_TIMEOUT_MS
): Promise<T> => {
  const controller = new AbortController();
  const timeoutId = globalThis.setTimeout(() => controller.abort(), timeoutMs);

  try {
    const headers: Record<string, string> = {
      Authorization: `Bearer ${accessToken}`
    };
    if (!(init.body instanceof FormData) && !('Content-Type' in (init.headers ?? {}))) {
      headers['Content-Type'] = 'application/json; charset=utf-8';
    }

    const response = await fetch(url, {
      ...init,
      headers: {
        ...headers,
        ...(init.headers as Record<string, string> | undefined)
      },
      signal: controller.signal
    });

    if (!response.ok) {
      if (response.status === 401) {
        clearOAuthSession();
        throw new Error(
          'Sessão Google OAuth expirada ou revogada. Clique em "Conectar Google Sheets (OAuth)" novamente.'
        );
      }
      if (response.status === 403) {
        throw new Error(
          'Permissão insuficiente no Google Drive/Sheets (drive.file). Reconecte sua conta Google.'
        );
      }
      if (response.status === 404) {
        throw new Error('Planilha não encontrada no Google Drive (escopo drive.file).');
      }
      if (response.status === 429) {
        throw new Error(
          'Limite temporário da API do Google Sheets atingido (60 req/min). A sincronização tentará novamente.'
        );
      }
      const detail = await response.text().catch(() => '');
      throw new Error(`Erro na API do Google (${response.status}): ${detail}`);
    }

    return (await response.json()) as T;
  } catch (err: unknown) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error('Tempo limite excedido ao comunicar com a API do Google.');
    }
    throw err instanceof Error
      ? err
      : new Error('Falha desconhecida ao comunicar com o Google.');
  } finally {
    globalThis.clearTimeout(timeoutId);
  }
};

interface DriveFilesListResponse {
  files?: Array<{
    id?: string;
    name?: string;
    webViewLink?: string;
  }>;
}

interface SpreadsheetMetaResponse {
  spreadsheetId?: string;
  spreadsheetUrl?: string;
  properties?: { title?: string };
  sheets?: Array<{ properties?: { title?: string } }>;
}

interface ValuesBatchGetResponse {
  valueRanges?: Array<{
    range?: string;
    values?: unknown[][];
  }>;
}

const escapeDriveQueryLiteral = (value: string): string =>
  value.replace(/\\/g, '\\\\').replace(/'/g, "\\'");

export const findExistingSmartScaleSpreadsheet = async (
  accessToken: string,
  title = DEFAULT_OAUTH_SPREADSHEET_NAME,
  timeoutMs = DEFAULT_TIMEOUT_MS
): Promise<{ id: string; name: string; webViewLink?: string } | null> => {
  const q = [
    `name='${escapeDriveQueryLiteral(title)}'`,
    `mimeType='application/vnd.google-apps.spreadsheet'`,
    'trashed=false'
  ].join(' and ');

  const url =
    `${DRIVE_FILES_API}?q=${encodeURIComponent(q)}` +
    `&fields=files(id,name,webViewLink)&orderBy=modifiedTime%20desc&pageSize=5`;

  const res = await googleApiFetch<DriveFilesListResponse>(url, accessToken, {}, timeoutMs);
  const first = res.files?.find((file) => typeof file.id === 'string' && file.id.length > 0);
  if (!first?.id) return null;

  return {
    id: first.id,
    name: first.name || title,
    webViewLink: first.webViewLink
  };
};

export const ensureOAuthSheetsAndHeaders = async (
  spreadsheetId: string,
  accessToken: string,
  timeoutMs = DEFAULT_TIMEOUT_MS
): Promise<{ spreadsheetTitle?: string; sheetNames: string[] }> => {
  const meta = await googleApiFetch<SpreadsheetMetaResponse>(
    `${SHEETS_API_BASE}/${spreadsheetId}?fields=properties.title,sheets.properties.title`,
    accessToken,
    {},
    timeoutMs
  );

  const existingTitles = new Set(
    (meta.sheets ?? [])
      .map((s) => s.properties?.title)
      .filter((t): t is string => typeof t === 'string' && t.length > 0)
  );

  const requiredTabs = Object.keys(SHEET_SCHEMA_MAP) as SheetTabName[];
  const missingTabs = requiredTabs.filter((tab) => !existingTitles.has(tab));

  if (missingTabs.length > 0) {
    await googleApiFetch(
      `${SHEETS_API_BASE}/${spreadsheetId}:batchUpdate`,
      accessToken,
      {
        method: 'POST',
        body: JSON.stringify({
          requests: missingTabs.map((title) => ({
            addSheet: { properties: { title } }
          }))
        })
      },
      timeoutMs
    );
  }

  const headerRanges = requiredTabs
    .map((tab) => `ranges=${encodeURIComponent(`${tab}!1:1`)}`)
    .join('&');
  const headerCheck = await googleApiFetch<ValuesBatchGetResponse>(
    `${SHEETS_API_BASE}/${spreadsheetId}/values:batchGet?${headerRanges}`,
    accessToken,
    {},
    timeoutMs
  );

  const headerUpdates: Array<{ range: string; values: string[][] }> = [];
  requiredTabs.forEach((tab, index) => {
    const firstRow = headerCheck.valueRanges?.[index]?.values?.[0];
    const hasHeader =
      Array.isArray(firstRow) && firstRow.some((cell) => String(cell ?? '').trim() !== '');
    if (!hasHeader) {
      headerUpdates.push({
        range: `${tab}!A1`,
        values: [[...SHEET_SCHEMA_MAP[tab]]]
      });
    }
  });

  if (headerUpdates.length > 0) {
    await googleApiFetch(
      `${SHEETS_API_BASE}/${spreadsheetId}/values:batchUpdate`,
      accessToken,
      {
        method: 'POST',
        body: JSON.stringify({
          valueInputOption: 'RAW',
          data: headerUpdates
        })
      },
      timeoutMs
    );
  }

  return {
    spreadsheetTitle: meta.properties?.title,
    sheetNames: requiredTabs
  };
};

export const createSmartScaleSpreadsheet = async (
  accessToken: string,
  title = DEFAULT_OAUTH_SPREADSHEET_NAME,
  timeoutMs = DEFAULT_TIMEOUT_MS
): Promise<{ spreadsheetId: string; spreadsheetUrl: string }> => {
  const requiredTabs = Object.keys(SHEET_SCHEMA_MAP) as SheetTabName[];
  const created = await googleApiFetch<SpreadsheetMetaResponse>(
    SHEETS_API_BASE,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        properties: { title },
        sheets: requiredTabs.map((tabTitle) => ({
          properties: { title: tabTitle }
        }))
      })
    },
    timeoutMs
  );

  const spreadsheetId = created.spreadsheetId?.trim();
  if (!spreadsheetId) {
    throw new Error('Google Sheets API não retornou o ID da planilha criada.');
  }

  await googleApiFetch(
    `${SHEETS_API_BASE}/${spreadsheetId}/values:batchUpdate`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        valueInputOption: 'RAW',
        data: requiredTabs.map((tab) => ({
          range: `${tab}!A1`,
          values: [[...SHEET_SCHEMA_MAP[tab]]]
        }))
      })
    },
    timeoutMs
  );

  return {
    spreadsheetId,
    spreadsheetUrl:
      created.spreadsheetUrl || `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`
  };
};

export const provisionOAuthSpreadsheet = async (
  accessToken: string,
  preferredSpreadsheetId?: string,
  timeoutMs = DEFAULT_TIMEOUT_MS
): Promise<ProvisionedSpreadsheetResult> => {
  const trimmedId = preferredSpreadsheetId?.trim();
  if (trimmedId && SPREADSHEET_ID_REGEX.test(trimmedId)) {
    try {
      await ensureOAuthSheetsAndHeaders(trimmedId, accessToken, timeoutMs);
      return {
        spreadsheetId: trimmedId,
        spreadsheetUrl: `https://docs.google.com/spreadsheets/d/${trimmedId}/edit`,
        created: false
      };
    } catch {
      // Se a planilha anterior não existir ou não pertencer a este cliente drive.file, busca/cria outra.
    }
  }

  const existing = await findExistingSmartScaleSpreadsheet(
    accessToken,
    DEFAULT_OAUTH_SPREADSHEET_NAME,
    timeoutMs
  );
  if (existing) {
    await ensureOAuthSheetsAndHeaders(existing.id, accessToken, timeoutMs);
    return {
      spreadsheetId: existing.id,
      spreadsheetUrl:
        existing.webViewLink || `https://docs.google.com/spreadsheets/d/${existing.id}/edit`,
      created: false
    };
  }

  const created = await createSmartScaleSpreadsheet(
    accessToken,
    DEFAULT_OAUTH_SPREADSHEET_NAME,
    timeoutMs
  );
  return {
    spreadsheetId: created.spreadsheetId,
    spreadsheetUrl: created.spreadsheetUrl,
    created: true
  };
};

export const ensurePhotosDriveFolder = async (
  accessToken: string,
  folderName = DEFAULT_OAUTH_PHOTOS_FOLDER_NAME,
  timeoutMs = DEFAULT_TIMEOUT_MS
): Promise<string> => {
  const q = [
    `name='${escapeDriveQueryLiteral(folderName)}'`,
    `mimeType='application/vnd.google-apps.folder'`,
    'trashed=false'
  ].join(' and ');

  const search = await googleApiFetch<DriveFilesListResponse>(
    `${DRIVE_FILES_API}?q=${encodeURIComponent(q)}&fields=files(id,name)&pageSize=1`,
    accessToken,
    {},
    timeoutMs
  );

  const existingId = search.files?.[0]?.id;
  if (existingId) return existingId;

  const created = await googleApiFetch<{ id?: string }>(
    DRIVE_FILES_API,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        name: folderName,
        mimeType: 'application/vnd.google-apps.folder'
      })
    },
    timeoutMs
  );

  if (!created.id) {
    throw new Error('Não foi possível criar a pasta de fotos no Google Drive.');
  }
  return created.id;
};

export const uploadProgressPhotoToDrive = async (
  accessToken: string,
  measurementId: string,
  blob: Blob,
  mimeType = 'image/jpeg',
  timeoutMs = DEFAULT_TIMEOUT_MS
): Promise<ProgressPhotoUploadResult> => {
  const folderId = await ensurePhotosDriveFolder(
    accessToken,
    DEFAULT_OAUTH_PHOTOS_FOLDER_NAME,
    timeoutMs
  );
  const ext = mimeType.includes('png') ? 'png' : 'jpg';
  const metadata = {
    name: `smartscale-${measurementId}.${ext}`,
    parents: [folderId]
  };

  const form = new FormData();
  form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
  form.append('file', blob, metadata.name);

  const uploaded = await googleApiFetch<{ id?: string; webViewLink?: string }>(
    `${DRIVE_UPLOAD_API}?uploadType=multipart&fields=id,webViewLink`,
    accessToken,
    {
      method: 'POST',
      body: form
    },
    timeoutMs
  );

  if (!uploaded.id) {
    throw new Error('Google Drive não retornou o ID da foto enviada.');
  }

  return {
    fileId: uploaded.id,
    webViewLink: uploaded.webViewLink
  };
};

const upsertOAuthTabRows = async (
  spreadsheetId: string,
  accessToken: string,
  tabName: 'Medicoes' | 'Perfil',
  headers: readonly string[],
  items: Array<Record<string, unknown>>,
  existingValues: unknown[][] | undefined,
  timeoutMs = DEFAULT_TIMEOUT_MS
): Promise<number> => {
  if (items.length === 0) return 0;

  const sheetHeaders =
    existingValues && existingValues[0] && existingValues[0].length > 0
      ? existingValues[0].map((h) => String(h ?? '').trim()).filter(Boolean)
      : [...headers];

  const idColIndex = sheetHeaders.indexOf('id');
  const existingRowById = new Map<string, number>();

  if (existingValues && idColIndex >= 0) {
    for (let r = 1; r < existingValues.length; r++) {
      const idVal = String(existingValues[r]?.[idColIndex] ?? '').trim();
      if (idVal) {
        existingRowById.set(idVal, r + 1);
      }
    }
  }

  const updates: Array<{ range: string; values: unknown[][] }> = [];
  const appends: unknown[][] = [];

  for (const item of items) {
    const rowValues = sheetHeaders.map((col) => {
      const val = item[col];
      return val === undefined || val === null ? '' : val;
    });
    const itemId = String(item.id ?? '').trim();
    const existingRowNumber = itemId ? existingRowById.get(itemId) : undefined;

    if (existingRowNumber) {
      updates.push({
        range: `${tabName}!A${existingRowNumber}`,
        values: [rowValues]
      });
    } else {
      appends.push(rowValues);
    }
  }

  if (updates.length > 0) {
    await googleApiFetch(
      `${SHEETS_API_BASE}/${spreadsheetId}/values:batchUpdate`,
      accessToken,
      {
        method: 'POST',
        body: JSON.stringify({
          valueInputOption: 'RAW',
          data: updates
        })
      },
      timeoutMs
    );
  }

  if (appends.length > 0) {
    await googleApiFetch(
      `${SHEETS_API_BASE}/${spreadsheetId}/values/${encodeURIComponent(`${tabName}!A1`)}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,
      accessToken,
      {
        method: 'POST',
        body: JSON.stringify({
          values: appends
        })
      },
      timeoutMs
    );
  }

  return items.length;
};

export class OAuthSheetsProvider implements SyncProvider {
  readonly id = 'google_oauth' as const;
  readonly name = 'Google Sheets (OAuth 2.0)';

  constructor(private readonly timeoutMs = DEFAULT_TIMEOUT_MS) {}

  isConfigured(config: SyncConfig): boolean {
    return Boolean(config.enabled && extractSpreadsheetId(config));
  }

  private requireAccessToken(): string {
    const token = getValidOAuthAccessToken();
    if (!token) {
      throw new Error(
        'Sessão Google OAuth expirada ou desconectada. Clique em "Conectar Google Sheets (OAuth)" para autenticar.'
      );
    }
    return token;
  }

  private requireSpreadsheetId(config: SyncConfig): string {
    const id = extractSpreadsheetId(config);
    if (!id) {
      throw new Error('Planilha Google OAuth não provisionada. Conecte sua conta Google primeiro.');
    }
    return id;
  }

  async testConnection(config: SyncConfig): Promise<SyncConnectionResult> {
    const token = this.requireAccessToken();
    const spreadsheetId = this.requireSpreadsheetId(config);
    const ensured = await ensureOAuthSheetsAndHeaders(spreadsheetId, token, this.timeoutMs);

    return {
      ok: true,
      message: `Planilha "${ensured.spreadsheetTitle || DEFAULT_OAUTH_SPREADSHEET_NAME}" conectada via OAuth (escopo drive.file).`,
      sheetNames: ensured.sheetNames,
      templateVersion: '2.0-oauth-drive-file'
    };
  }

  async push(config: SyncConfig, payload: SyncPushPayload): Promise<SyncPushResult> {
    if (payload.measurements.length === 0 && payload.profiles.length === 0) {
      return { pushedMeasurements: 0, pushedProfiles: 0 };
    }

    const token = this.requireAccessToken();
    const spreadsheetId = this.requireSpreadsheetId(config);

    await ensureOAuthSheetsAndHeaders(spreadsheetId, token, this.timeoutMs);

    const ranges = `ranges=${encodeURIComponent('Medicoes!A:ZZ')}&ranges=${encodeURIComponent('Perfil!A:ZZ')}`;
    const existing = await googleApiFetch<ValuesBatchGetResponse>(
      `${SHEETS_API_BASE}/${spreadsheetId}/values:batchGet?${ranges}`,
      token,
      {},
      this.timeoutMs
    );

    const existingMeasurements = existing.valueRanges?.[0]?.values;
    const existingProfiles = existing.valueRanges?.[1]?.values;

    const pushedMeasurements = await upsertOAuthTabRows(
      spreadsheetId,
      token,
      'Medicoes',
      MEDICOES_SHEET_HEADERS,
      payload.measurements as Array<Record<string, unknown>>,
      existingMeasurements,
      this.timeoutMs
    );

    const pushedProfiles = await upsertOAuthTabRows(
      spreadsheetId,
      token,
      'Perfil',
      PERFIL_SHEET_HEADERS,
      payload.profiles as Array<Record<string, unknown>>,
      existingProfiles,
      this.timeoutMs
    );

    return { pushedMeasurements, pushedProfiles };
  }

  async pull(config: SyncConfig): Promise<SyncPullResult> {
    const token = this.requireAccessToken();
    const spreadsheetId = this.requireSpreadsheetId(config);

    const ranges = `ranges=${encodeURIComponent('Medicoes!A:ZZ')}&ranges=${encodeURIComponent('Perfil!A:ZZ')}`;
    const data = await googleApiFetch<ValuesBatchGetResponse>(
      `${SHEETS_API_BASE}/${spreadsheetId}/values:batchGet?${ranges}`,
      token,
      {},
      this.timeoutMs
    );

    const measurements = rowsToObjects(data.valueRanges?.[0]?.values) as RemoteSheetMeasurementRow[];
    const profiles = rowsToObjects(data.valueRanges?.[1]?.values) as RemoteSheetProfileRow[];

    return { measurements, profiles };
  }
}
