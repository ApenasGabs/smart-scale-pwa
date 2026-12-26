import {
  MEDICOES_SHEET_HEADERS,
  PERFIL_SHEET_HEADERS,
  SHEET_SCHEMA_MAP,
  SheetTabName
} from '../../src/shared/sheetsSchema';

export interface Env {
  GOOGLE_SERVICE_ACCOUNT_JSON?: string;
  GOOGLE_SERVICE_ACCOUNT_EMAIL?: string;
  GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY?: string;
  TEMPLATE_SPREADSHEET_URL?: string;
}

export interface PagesContext {
  request: Request;
  env: Env;
}

interface ServiceAccountCredentials {
  clientEmail: string;
  privateKeyPem: string;
}

interface CachedToken {
  accessToken: string;
  expiresAtMs: number;
  clientEmail: string;
}

const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const SHEETS_API_BASE = 'https://sheets.googleapis.com/v4/spreadsheets';
const SHEETS_SCOPE = 'https://www.googleapis.com/auth/spreadsheets';
const SPREADSHEET_ID_REGEX = /^[A-Za-z0-9_-]{20,120}$/;

let tokenCache: CachedToken | null = null;

export const resetTokenCacheForTests = (): void => {
  tokenCache = null;
};

const isAllowedCorsOrigin = (origin: string): boolean => {
  if (!origin) return false;
  if (
    origin === 'https://scale.apenasgabs.dev' ||
    origin === 'https://smart-scale-pwa.pages.dev' ||
    origin === 'https://localhost' ||
    origin === 'capacitor://localhost'
  ) {
    return true;
  }
  if (/^https:\/\/[a-z0-9-]+\.smart-scale-pwa\.pages\.dev$/i.test(origin)) {
    return true;
  }
  if (/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)) {
    return true;
  }
  return false;
};

const buildCorsHeaders = (request: Request): Record<string, string> => {
  const origin = request.headers.get('Origin') ?? '';
  const headers: Record<string, string> = {
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin'
  };
  if (isAllowedCorsOrigin(origin)) {
    headers['Access-Control-Allow-Origin'] = origin;
  }
  return headers;
};

const jsonResponse = (
  request: Request,
  body: Record<string, unknown>,
  status = 200
): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...buildCorsHeaders(request)
    }
  });

const base64UrlEncodeBytes = (bytes: Uint8Array): string => {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

const base64UrlEncodeString = (value: string): string =>
  base64UrlEncodeBytes(new TextEncoder().encode(value));

const pemToPkcs8Buffer = (pem: string): ArrayBuffer => {
  const normalized = pem.replace(/\\n/g, '\n');
  const body = normalized
    .replace(/-----BEGIN PRIVATE KEY-----/g, '')
    .replace(/-----END PRIVATE KEY-----/g, '')
    .replace(/\s+/g, '');

  if (!body) {
    throw new Error('Chave privada da Service Account inválida ou vazia.');
  }

  const binary = atob(body);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
};

export const parseServiceAccountCredentials = (env: Env): ServiceAccountCredentials | null => {
  if (env.GOOGLE_SERVICE_ACCOUNT_JSON?.trim()) {
    try {
      const parsed = JSON.parse(env.GOOGLE_SERVICE_ACCOUNT_JSON) as {
        client_email?: unknown;
        private_key?: unknown;
      };
      if (
        typeof parsed.client_email === 'string' &&
        parsed.client_email.trim() &&
        typeof parsed.private_key === 'string' &&
        parsed.private_key.trim()
      ) {
        return {
          clientEmail: parsed.client_email.trim(),
          privateKeyPem: parsed.private_key.trim()
        };
      }
    } catch {
      throw new Error('GOOGLE_SERVICE_ACCOUNT_JSON inválido no ambiente do Worker.');
    }
  }

  if (env.GOOGLE_SERVICE_ACCOUNT_EMAIL?.trim() && env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY?.trim()) {
    return {
      clientEmail: env.GOOGLE_SERVICE_ACCOUNT_EMAIL.trim(),
      privateKeyPem: env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY.trim()
    };
  }

  return null;
};

export const createServiceAccountJwt = async (
  credentials: ServiceAccountCredentials,
  nowSec = Math.floor(Date.now() / 1000)
): Promise<string> => {
  const header = base64UrlEncodeString(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claims = base64UrlEncodeString(
    JSON.stringify({
      iss: credentials.clientEmail,
      scope: SHEETS_SCOPE,
      aud: GOOGLE_TOKEN_URL,
      iat: nowSec,
      exp: nowSec + 3600
    })
  );

  const signingInput = `${header}.${claims}`;
  const keyBuffer = pemToPkcs8Buffer(credentials.privateKeyPem);
  const cryptoKey = await crypto.subtle.importKey(
    'pkcs8',
    keyBuffer,
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign']
  );

  const signature = await crypto.subtle.sign(
    'RSASSA-PKCS1-v1_5',
    cryptoKey,
    new TextEncoder().encode(signingInput)
  );

  return `${signingInput}.${base64UrlEncodeBytes(new Uint8Array(signature))}`;
};

export const getGoogleAccessToken = async (
  credentials: ServiceAccountCredentials,
  nowMs = Date.now()
): Promise<string> => {
  if (
    tokenCache &&
    tokenCache.clientEmail === credentials.clientEmail &&
    tokenCache.expiresAtMs - 60_000 > nowMs
  ) {
    return tokenCache.accessToken;
  }

  const assertion = await createServiceAccountJwt(credentials, Math.floor(nowMs / 1000));
  const response = await fetch(GOOGLE_TOKEN_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded'
    },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion
    }).toString()
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    throw new Error(`Falha ao autenticar Service Account no Google (${response.status}): ${detail}`);
  }

  const data = (await response.json()) as { access_token?: string; expires_in?: number };
  if (!data.access_token) {
    throw new Error('Google OAuth2 não retornou access_token para a Service Account.');
  }

  const expiresInSec = typeof data.expires_in === 'number' ? data.expires_in : 3600;
  tokenCache = {
    clientEmail: credentials.clientEmail,
    accessToken: data.access_token,
    expiresAtMs: nowMs + expiresInSec * 1000
  };

  return data.access_token;
};

const googleSheetsFetch = async <T>(
  url: string,
  accessToken: string,
  init: RequestInit = {}
): Promise<T> => {
  const response = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json; charset=utf-8',
      ...(init.headers ?? {})
    }
  });

  if (!response.ok) {
    if (response.status === 403) {
      throw new Error(
        'Acesso negado à planilha. Compartilhe a planilha como Editor com o e-mail de serviço.'
      );
    }
    if (response.status === 404) {
      throw new Error('Planilha não encontrada. Verifique se a URL da planilha está correta.');
    }
    const detail = await response.text().catch(() => '');
    throw new Error(`Erro na API do Google Sheets (${response.status}): ${detail}`);
  }

  return (await response.json()) as T;
};

interface SpreadsheetMetaResponse {
  properties?: { title?: string };
  sheets?: Array<{ properties?: { sheetId?: number; title?: string } }>;
}

interface DeleteMeasurementRef {
  id?: string;
  user_id?: string;
  timestamp?: string;
}

interface ValuesBatchGetResponse {
  valueRanges?: Array<{
    range?: string;
    values?: unknown[][];
  }>;
}

const extractSheetIdsMap = (meta: SpreadsheetMetaResponse): Record<string, number> => {
  const out: Record<string, number> = {};
  for (const sheet of meta.sheets ?? []) {
    const title = sheet.properties?.title;
    const sheetId = sheet.properties?.sheetId;
    if (typeof title === 'string' && title.length > 0 && typeof sheetId === 'number') {
      out[title] = sheetId;
    }
  }
  return out;
};

const ensureSheetsAndHeaders = async (
  spreadsheetId: string,
  accessToken: string
): Promise<{ spreadsheetTitle?: string; sheetNames: string[]; sheetIds: Record<string, number> }> => {
  const meta = await googleSheetsFetch<SpreadsheetMetaResponse>(
    `${SHEETS_API_BASE}/${spreadsheetId}?fields=properties.title,sheets.properties(sheetId,title)`,
    accessToken
  );

  const sheetIds = extractSheetIdsMap(meta);
  const existingTitles = new Set(
    (meta.sheets ?? [])
      .map((s) => s.properties?.title)
      .filter((t): t is string => typeof t === 'string' && t.length > 0)
  );

  const requiredTabs = Object.keys(SHEET_SCHEMA_MAP) as SheetTabName[];
  const missingTabs = requiredTabs.filter((tab) => !existingTitles.has(tab));

  if (missingTabs.length > 0) {
    await googleSheetsFetch(
      `${SHEETS_API_BASE}/${spreadsheetId}:batchUpdate`,
      accessToken,
      {
        method: 'POST',
        body: JSON.stringify({
          requests: missingTabs.map((title) => ({
            addSheet: { properties: { title } }
          }))
        })
      }
    );
  }

  const headerRanges = requiredTabs.map((tab) => `ranges=${encodeURIComponent(`${tab}!1:1`)}`).join('&');
  const headerCheck = await googleSheetsFetch<ValuesBatchGetResponse>(
    `${SHEETS_API_BASE}/${spreadsheetId}/values:batchGet?${headerRanges}`,
    accessToken
  );

  const headerUpdates: Array<{ range: string; values: string[][] }> = [];
  requiredTabs.forEach((tab, index) => {
    const firstRow = headerCheck.valueRanges?.[index]?.values?.[0];
    const hasHeader = Array.isArray(firstRow) && firstRow.some((cell) => String(cell ?? '').trim() !== '');
    if (!hasHeader) {
      headerUpdates.push({
        range: `${tab}!A1`,
        values: [[...SHEET_SCHEMA_MAP[tab]]]
      });
    }
  });

  if (headerUpdates.length > 0) {
    await googleSheetsFetch(
      `${SHEETS_API_BASE}/${spreadsheetId}/values:batchUpdate`,
      accessToken,
      {
        method: 'POST',
        body: JSON.stringify({
          valueInputOption: 'RAW',
          data: headerUpdates
        })
      }
    );
  }

  return {
    spreadsheetTitle: meta.properties?.title,
    sheetNames: requiredTabs,
    sheetIds
  };
};

const rowsToObjects = (values: unknown[][] | undefined): Array<Record<string, unknown>> => {
  if (!values || values.length < 2) return [];
  const headers = values[0].map((h) => String(h ?? '').trim());
  const out: Array<Record<string, unknown>> = [];

  for (let i = 1; i < values.length; i++) {
    const row = values[i];
    if (!Array.isArray(row)) continue;
    const obj: Record<string, unknown> = {};
    let hasAnyValue = false;

    for (let c = 0; c < headers.length; c++) {
      const header = headers[c];
      if (!header) continue;
      const val = row[c];
      if (val !== undefined && val !== null && String(val).trim() !== '') {
        hasAnyValue = true;
      }
      obj[header] = val ?? '';
    }

    if (hasAnyValue) {
      out.push(obj);
    }
  }

  return out;
};

const upsertTabRows = async (
  spreadsheetId: string,
  accessToken: string,
  tabName: 'Medicoes' | 'Perfil',
  headers: readonly string[],
  items: Array<Record<string, unknown>>,
  existingValues: unknown[][] | undefined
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
        existingRowById.set(idVal, r + 1); // 1-based sheet row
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
    await googleSheetsFetch(
      `${SHEETS_API_BASE}/${spreadsheetId}/values:batchUpdate`,
      accessToken,
      {
        method: 'POST',
        body: JSON.stringify({
          valueInputOption: 'RAW',
          data: updates
        })
      }
    );
  }

  if (appends.length > 0) {
    await googleSheetsFetch(
      `${SHEETS_API_BASE}/${spreadsheetId}/values/${encodeURIComponent(`${tabName}!A1`)}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,
      accessToken,
      {
        method: 'POST',
        body: JSON.stringify({
          values: appends
        })
      }
    );
  }

  return items.length;
};

const normalizeDeleteTimestampKey = (raw: unknown): string => {
  const str = String(raw ?? '').trim();
  if (!str) return '';
  const parsed = Date.parse(str);
  return Number.isFinite(parsed) ? String(Math.floor(parsed / 1000)) : str;
};

const deleteTabRows = async (
  spreadsheetId: string,
  accessToken: string,
  tabName: 'Medicoes',
  headers: readonly string[],
  refs: DeleteMeasurementRef[],
  existingValues: unknown[][] | undefined,
  knownSheetId: number | undefined
): Promise<number> => {
  if (!existingValues || existingValues.length < 2 || refs.length === 0) return 0;

  const rawHeaders = Array.isArray(existingValues[0])
    ? existingValues[0].map((h) => String(h ?? '').trim())
    : [];
  const sheetHeaders = rawHeaders.some(Boolean) ? rawHeaders : [...headers];

  const idColIndex = sheetHeaders.indexOf('id');
  const userIdColIndex = sheetHeaders.indexOf('user_id');
  const timestampColIndex = sheetHeaders.indexOf('timestamp');

  const targetIds = new Set(
    refs.map((r) => String(r?.id ?? '').trim()).filter(Boolean)
  );
  const targetUserTsKeys = new Set(
    refs
      .map((r) => {
        const uid = String(r?.user_id ?? '').trim();
        const tsKey = normalizeDeleteTimestampKey(r?.timestamp);
        return uid && tsKey ? `${uid}|${tsKey}` : '';
      })
      .filter(Boolean)
  );

  const matchedIndices: number[] = [];
  for (let r = 1; r < existingValues.length; r++) {
    const row = existingValues[r] ?? [];
    const rowId = idColIndex >= 0 ? String(row[idColIndex] ?? '').trim() : '';
    const matchedById = Boolean(rowId && targetIds.has(rowId));

    let matchedByUserTs = false;
    if (!matchedById && userIdColIndex >= 0 && timestampColIndex >= 0 && targetUserTsKeys.size > 0) {
      const uid = String(row[userIdColIndex] ?? '').trim();
      const tsKey = normalizeDeleteTimestampKey(row[timestampColIndex]);
      if (uid && tsKey && targetUserTsKeys.has(`${uid}|${tsKey}`)) {
        matchedByUserTs = true;
      }
    }

    if (matchedById || matchedByUserTs) {
      matchedIndices.push(r);
    }
  }

  if (matchedIndices.length === 0) return 0;

  let sheetId = knownSheetId;
  if (typeof sheetId !== 'number') {
    const meta = await googleSheetsFetch<SpreadsheetMetaResponse>(
      `${SHEETS_API_BASE}/${spreadsheetId}?fields=sheets.properties(sheetId,title)`,
      accessToken
    );
    sheetId = extractSheetIdsMap(meta)[tabName];
  }

  if (typeof sheetId !== 'number') {
    throw new Error(`Não foi possível identificar o sheetId da aba "${tabName}" para exclusão.`);
  }

  matchedIndices.sort((a, b) => b - a);

  await googleSheetsFetch(
    `${SHEETS_API_BASE}/${spreadsheetId}:batchUpdate`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        requests: matchedIndices.map((rowIndex) => ({
          deleteDimension: {
            range: {
              sheetId,
              dimension: 'ROWS',
              startIndex: rowIndex,
              endIndex: rowIndex + 1
            }
          }
        }))
      })
    }
  );

  return matchedIndices.length;
};

export const onRequest = async (context: PagesContext): Promise<Response> => {
  const { request, env } = context;

  if (request.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: buildCorsHeaders(request)
    });
  }

  if (request.method === 'GET') {
    let serviceAccountEmail = env.GOOGLE_SERVICE_ACCOUNT_EMAIL?.trim() || '';
    if (!serviceAccountEmail && env.GOOGLE_SERVICE_ACCOUNT_JSON?.trim()) {
      try {
        const parsed = JSON.parse(env.GOOGLE_SERVICE_ACCOUNT_JSON) as { client_email?: string };
        if (typeof parsed.client_email === 'string') {
          serviceAccountEmail = parsed.client_email.trim();
        }
      } catch {
        // Ignora JSON inválido na leitura pública de status
      }
    }

    return jsonResponse(request, {
      ok: true,
      service: 'SmartScale Sheets Worker',
      configured: Boolean(serviceAccountEmail),
      serviceAccountEmail,
      templateSpreadsheetUrl: env.TEMPLATE_SPREADSHEET_URL?.trim() || ''
    });
  }

  if (request.method !== 'POST') {
    return jsonResponse(request, { ok: false, error: 'Método não suportado.' }, 405);
  }

  let body: {
    action?: string;
    spreadsheetId?: string;
    measurements?: Array<Record<string, unknown>>;
    profiles?: Array<Record<string, unknown>>;
    deletedMeasurements?: DeleteMeasurementRef[];
  };

  try {
    body = (await request.json()) as typeof body;
  } catch {
    return jsonResponse(request, { ok: false, error: 'Corpo JSON inválido.' }, 400);
  }

  const spreadsheetId = typeof body.spreadsheetId === 'string' ? body.spreadsheetId.trim() : '';
  if (!SPREADSHEET_ID_REGEX.test(spreadsheetId)) {
    return jsonResponse(
      request,
      { ok: false, error: 'ID da planilha Google Sheets inválido.' },
      400
    );
  }

  let credentials: ServiceAccountCredentials | null;
  try {
    credentials = parseServiceAccountCredentials(env);
  } catch (err: unknown) {
    return jsonResponse(
      request,
      {
        ok: false,
        error: err instanceof Error ? err.message : 'Configuração da Service Account inválida.'
      },
      500
    );
  }

  if (!credentials) {
    return jsonResponse(
      request,
      {
        ok: false,
        error:
          'Service Account não configurada no servidor. Configure GOOGLE_SERVICE_ACCOUNT_JSON no Cloudflare Pages.'
      },
      503
    );
  }

  try {
    const accessToken = await getGoogleAccessToken(credentials);
    const { sheetNames, spreadsheetTitle, sheetIds } = await ensureSheetsAndHeaders(
      spreadsheetId,
      accessToken
    );

    if (body.action === 'ping') {
      return jsonResponse(request, {
        ok: true,
        message: spreadsheetTitle
          ? `Planilha "${spreadsheetTitle}" conectada e abas verificadas.`
          : 'Planilha conectada e abas verificadas.',
        sheetNames,
        templateVersion: 'service-account-v1'
      });
    }

    if (body.action === 'pull') {
      const data = await googleSheetsFetch<ValuesBatchGetResponse>(
        `${SHEETS_API_BASE}/${spreadsheetId}/values:batchGet?ranges=${encodeURIComponent('Medicoes')}&ranges=${encodeURIComponent('Perfil')}`,
        accessToken
      );

      return jsonResponse(request, {
        ok: true,
        measurements: rowsToObjects(data.valueRanges?.[0]?.values),
        profiles: rowsToObjects(data.valueRanges?.[1]?.values)
      });
    }

    if (body.action === 'push') {
      const measurements = Array.isArray(body.measurements) ? body.measurements : [];
      const profiles = Array.isArray(body.profiles) ? body.profiles : [];
      const deletedMeasurementsRefs = Array.isArray(body.deletedMeasurements)
        ? body.deletedMeasurements.filter(
            (item): item is DeleteMeasurementRef =>
              Boolean(item && typeof item === 'object')
          )
        : [];

      const existingData = await googleSheetsFetch<ValuesBatchGetResponse>(
        `${SHEETS_API_BASE}/${spreadsheetId}/values:batchGet?ranges=${encodeURIComponent('Medicoes')}&ranges=${encodeURIComponent('Perfil')}`,
        accessToken
      );

      const pushedMeasurements = await upsertTabRows(
        spreadsheetId,
        accessToken,
        'Medicoes',
        MEDICOES_SHEET_HEADERS,
        measurements,
        existingData.valueRanges?.[0]?.values
      );

      const deletedMeasurements = await deleteTabRows(
        spreadsheetId,
        accessToken,
        'Medicoes',
        MEDICOES_SHEET_HEADERS,
        deletedMeasurementsRefs,
        existingData.valueRanges?.[0]?.values,
        sheetIds.Medicoes
      );

      const pushedProfiles = await upsertTabRows(
        spreadsheetId,
        accessToken,
        'Perfil',
        PERFIL_SHEET_HEADERS,
        profiles,
        existingData.valueRanges?.[1]?.values
      );

      return jsonResponse(request, {
        ok: true,
        pushedMeasurements,
        pushedProfiles,
        deletedMeasurements
      });
    }

    return jsonResponse(request, { ok: false, error: 'Ação desconhecida.' }, 400);
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : 'Erro ao sincronizar com a API do Google Sheets.';
    const status = message.includes('Acesso negado')
      ? 403
      : message.includes('não encontrada')
        ? 404
        : 502;
    return jsonResponse(request, { ok: false, error: message }, status);
  }
};
