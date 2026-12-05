export interface SheetsWorkerEnv {
  GOOGLE_SERVICE_ACCOUNT_EMAIL?: string;
  GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY?: string;
  ALLOWED_ORIGINS?: string;
}

export const WORKER_TEMPLATE_VERSION = '2.0.0-sa';

export const MEDICOES_HEADERS = [
  'id',
  'user_id',
  'timestamp',
  'date',
  'time',
  'weight_kg',
  'bmi',
  'fat_percentage',
  'fat_mass_kg',
  'obesity_percentage',
  'muscle_percentage',
  'muscle_kg',
  'skeletal_muscle_percentage',
  'skeletal_muscle_kg',
  'protein_percentage',
  'water_percentage',
  'water_liters',
  'bmr_kcal',
  'bone_kg',
  'metabolic_age',
  'lean_body_mass_kg',
  'age',
  'height_cm',
  'target_weight_kg',
  'weight_goal_delta_kg',
  'visceral_fat',
  'impedance_ohms',
  'notes'
] as const;

export const PERFIL_HEADERS = [
  'id',
  'name',
  'gender',
  'height_cm',
  'birth_date',
  'activity_level',
  'target_weight_kg',
  'created_at'
] as const;

const SPREADSHEET_ID_REGEX = /^[A-Za-z0-9-_]{20,80}$/;
const DEFAULT_ALLOWED_ORIGINS = [
  'https://scale.apenasgabs.dev',
  'https://smart-scale-pwa.pages.dev',
  'capacitor://localhost',
  'https://localhost'
];

const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 30;
const rateLimitStore = new Map<string, { count: number; resetAt: number }>();

let cachedToken: { email: string; token: string; expiresAtMs: number } | null = null;

export const resetWorkerCachesForTests = (): void => {
  cachedToken = null;
  rateLimitStore.clear();
};

export const extractSpreadsheetIdFromInput = (rawInput: unknown): string | null => {
  if (typeof rawInput !== 'string') return null;
  const trimmed = rawInput.trim();
  if (!trimmed) return null;

  if (SPREADSHEET_ID_REGEX.test(trimmed)) {
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' || parsed.hostname.toLowerCase() !== 'docs.google.com') {
      return null;
    }
    const match = parsed.pathname.match(/^\/spreadsheets\/d\/([A-Za-z0-9-_]{20,80})(?:\/|$)/);
    return match ? match[1] : null;
  } catch {
    return null;
  }
};

export const isOriginAllowed = (origin: string | null, env?: SheetsWorkerEnv): boolean => {
  if (!origin) return true;

  const extraOrigins = (env?.ALLOWED_ORIGINS ?? '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);

  if (DEFAULT_ALLOWED_ORIGINS.includes(origin) || extraOrigins.includes(origin)) {
    return true;
  }

  try {
    const parsed = new URL(origin);
    const host = parsed.hostname.toLowerCase();
    return (
      (parsed.protocol === 'http:' || parsed.protocol === 'https:') &&
      (host === 'localhost' || host === '127.0.0.1')
    );
  } catch {
    return false;
  }
};

export const buildCorsHeaders = (origin: string | null): Record<string, string> => {
  const allowOrigin = origin || 'https://scale.apenasgabs.dev';
  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin'
  };
};

export const jsonResponse = (
  payload: Record<string, unknown>,
  status: number,
  origin: string | null
): Response =>
  new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...buildCorsHeaders(origin)
    }
  });

export const checkRateLimit = (clientKey: string, nowMs = Date.now()): boolean => {
  const current = rateLimitStore.get(clientKey);
  if (!current || nowMs >= current.resetAt) {
    rateLimitStore.set(clientKey, { count: 1, resetAt: nowMs + RATE_LIMIT_WINDOW_MS });
    return true;
  }
  if (current.count >= RATE_LIMIT_MAX_REQUESTS) {
    return false;
  }
  current.count += 1;
  return true;
};

const base64UrlEncode = (input: Uint8Array | string): string => {
  const bytes = typeof input === 'string' ? new TextEncoder().encode(input) : input;
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
};

const pemToPkcs8ArrayBuffer = (rawPem: string): ArrayBuffer => {
  const normalized = rawPem
    .replace(/\\n/g, '\n')
    .replace(/-----BEGIN PRIVATE KEY-----/g, '')
    .replace(/-----END PRIVATE KEY-----/g, '')
    .replace(/\s+/g, '');

  const binary = atob(normalized);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
};

export const createServiceAccountJwt = async (
  email: string,
  privateKeyPem: string,
  nowSeconds = Math.floor(Date.now() / 1000)
): Promise<string> => {
  const header = base64UrlEncode(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const payload = base64UrlEncode(
    JSON.stringify({
      iss: email,
      scope: 'https://www.googleapis.com/auth/spreadsheets',
      aud: 'https://oauth2.googleapis.com/token',
      iat: nowSeconds,
      exp: nowSeconds + 3600
    })
  );

  const signingInput = `${header}.${payload}`;
  const keyData = pemToPkcs8ArrayBuffer(privateKeyPem);
  const cryptoKey = await crypto.subtle.importKey(
    'pkcs8',
    keyData,
    {
      name: 'RSASSA-PKCS1-v1_5',
      hash: 'SHA-256'
    },
    false,
    ['sign']
  );

  const signature = await crypto.subtle.sign(
    'RSASSA-PKCS1-v1_5',
    cryptoKey,
    new TextEncoder().encode(signingInput)
  );

  return `${signingInput}.${base64UrlEncode(new Uint8Array(signature))}`;
};

export const getGoogleAccessToken = async (
  env: SheetsWorkerEnv,
  fetchImpl: typeof fetch = fetch
): Promise<string> => {
  const email = env.GOOGLE_SERVICE_ACCOUNT_EMAIL?.trim();
  const privateKey = env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY?.trim();

  if (!email || !privateKey) {
    throw new Error(
      'Service Account do Google não configurada no servidor (GOOGLE_SERVICE_ACCOUNT_EMAIL / GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY).'
    );
  }

  const nowMs = Date.now();
  if (cachedToken && cachedToken.email === email && nowMs < cachedToken.expiresAtMs - 60_000) {
    return cachedToken.token;
  }

  const assertion = await createServiceAccountJwt(email, privateKey, Math.floor(nowMs / 1000));
  const body = new URLSearchParams({
    grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
    assertion
  });

  const tokenRes = await fetchImpl('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString()
  });

  if (!tokenRes.ok) {
    const errText = await tokenRes.text();
    throw new Error(`Falha ao autenticar Service Account no Google (${tokenRes.status}): ${errText}`);
  }

  const tokenJson = (await tokenRes.json()) as { access_token?: string; expires_in?: number };
  if (!tokenJson.access_token) {
    throw new Error('Resposta OAuth do Google sem access_token.');
  }

  const expiresInMs = (tokenJson.expires_in ?? 3600) * 1000;
  cachedToken = {
    email,
    token: tokenJson.access_token,
    expiresAtMs: nowMs + expiresInMs
  };

  return tokenJson.access_token;
};

const mapGoogleSheetsError = (status: number, rawBody: string): string => {
  if (status === 403) {
    return 'Acesso negado à planilha. Compartilhe a planilha como Editor com o e-mail da conta de serviço.';
  }
  if (status === 404) {
    return 'Planilha não encontrada. Verifique se a URL ou ID da planilha está correto.';
  }
  if (status === 429) {
    return 'Limite de requisições da API do Google Sheets atingido. Tente novamente em instantes.';
  }
  return `Erro da API do Google Sheets (${status}): ${rawBody.slice(0, 240)}`;
};

const sheetsApiRequest = async <T>(
  url: string,
  accessToken: string,
  init: RequestInit = {},
  fetchImpl: typeof fetch = fetch
): Promise<T> => {
  const res = await fetchImpl(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      ...(init.headers ?? {})
    }
  });

  if (!res.ok) {
    const rawBody = await res.text();
    throw new Error(mapGoogleSheetsError(res.status, rawBody));
  }

  return (await res.json()) as T;
};

interface SpreadsheetMetadataResponse {
  properties?: { title?: string };
  sheets?: Array<{ properties?: { sheetId?: number; title?: string } }>;
}

interface BatchGetValuesResponse {
  valueRanges?: Array<{ range?: string; values?: unknown[][] }>;
}

export const ensureSheetsAndHeaders = async (
  spreadsheetId: string,
  accessToken: string,
  fetchImpl: typeof fetch = fetch
): Promise<{ spreadsheetTitle: string; sheetNames: string[] }> => {
  const baseUrl = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}`;
  const meta = await sheetsApiRequest<SpreadsheetMetadataResponse>(
    `${baseUrl}?fields=properties.title,sheets.properties(sheetId,title)`,
    accessToken,
    { method: 'GET' },
    fetchImpl
  );

  const existingNames = new Set(
    (meta.sheets ?? []).map((s) => s.properties?.title).filter((t): t is string => Boolean(t))
  );

  const requiredTabs: Array<{ name: string; headers: readonly string[] }> = [
    { name: 'Medicoes', headers: MEDICOES_HEADERS },
    { name: 'Perfil', headers: PERFIL_HEADERS }
  ];

  const missingRequests = requiredTabs
    .filter((tab) => !existingNames.has(tab.name))
    .map((tab) => ({ addSheet: { properties: { title: tab.name } } }));

  if (missingRequests.length > 0) {
    await sheetsApiRequest(
      `${baseUrl}:batchUpdate`,
      accessToken,
      {
        method: 'POST',
        body: JSON.stringify({ requests: missingRequests })
      },
      fetchImpl
    );
    missingRequests.forEach((req) => existingNames.add(req.addSheet.properties.title));
  }

  const headersCheck = await sheetsApiRequest<BatchGetValuesResponse>(
    `${baseUrl}/values:batchGet?ranges=${encodeURIComponent('Medicoes!1:1')}&ranges=${encodeURIComponent('Perfil!1:1')}`,
    accessToken,
    { method: 'GET' },
    fetchImpl
  );

  const updates: Array<{ range: string; values: string[][] }> = [];
  requiredTabs.forEach((tab, idx) => {
    const firstRow = headersCheck.valueRanges?.[idx]?.values?.[0] ?? [];
    if (firstRow.length === 0) {
      updates.push({
        range: `${tab.name}!A1`,
        values: [[...tab.headers]]
      });
    }
  });

  if (updates.length > 0) {
    await sheetsApiRequest(
      `${baseUrl}/values:batchUpdate`,
      accessToken,
      {
        method: 'POST',
        body: JSON.stringify({
          valueInputOption: 'RAW',
          data: updates
        })
      },
      fetchImpl
    );
  }

  return {
    spreadsheetTitle: meta.properties?.title ?? 'SmartScale',
    sheetNames: Array.from(existingNames)
  };
};

export const normalizeTimestampDedupKey = (timestamp: unknown): string => {
  const str = typeof timestamp === 'string' ? timestamp.trim() : '';
  const ms = Date.parse(str);
  if (Number.isFinite(ms)) {
    return String(Math.floor(ms / 60_000));
  }
  return str;
};

export const rowsToObjects = (values: unknown[][] | undefined): Array<Record<string, string>> => {
  if (!values || values.length < 2) return [];
  const headers = values[0].map((h) => String(h ?? '').trim());
  const out: Array<Record<string, string>> = [];

  for (let i = 1; i < values.length; i += 1) {
    const row = values[i] ?? [];
    const obj: Record<string, string> = {};
    let hasContent = false;
    headers.forEach((header, colIdx) => {
      if (!header) return;
      const cell = row[colIdx];
      const val = cell === undefined || cell === null ? '' : String(cell);
      if (val !== '') hasContent = true;
      obj[header] = val;
    });
    if (hasContent) out.push(obj);
  }

  return out;
};

export const readSheetObjects = async (
  spreadsheetId: string,
  sheetName: string,
  accessToken: string,
  fetchImpl: typeof fetch = fetch
): Promise<{ headers: string[]; rows: Array<Record<string, string>> }> => {
  const range = `${sheetName}!A1:AE`;
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    spreadsheetId
  )}/values/${encodeURIComponent(range)}`;
  const res = await sheetsApiRequest<{ values?: unknown[][] }>(
    url,
    accessToken,
    { method: 'GET' },
    fetchImpl
  );
  const values = res.values ?? [];
  const headers = values.length > 0 ? values[0].map((h) => String(h ?? '').trim()) : [];
  return {
    headers,
    rows: rowsToObjects(values)
  };
};

const buildDedupKeys = (
  row: Record<string, unknown>,
  keySpecs: readonly string[]
): string[] => {
  const keys: string[] = [];
  for (const spec of keySpecs) {
    if (spec.includes('|')) {
      const parts = spec.split('|');
      const resolved = parts.map((p) => {
        const raw = row[p];
        if (p === 'timestamp') return normalizeTimestampDedupKey(raw);
        return raw === undefined || raw === null ? '' : String(raw).trim();
      });
      if (resolved.every(Boolean)) {
        keys.push(`${spec}:${resolved.join('|')}`);
      }
    } else {
      const raw = row[spec];
      const val = raw === undefined || raw === null ? '' : String(raw).trim();
      if (val) {
        keys.push(`${spec}:${val}`);
      }
    }
  }
  return keys;
};

export const upsertSheetObjects = async (
  spreadsheetId: string,
  sheetName: string,
  defaultHeaders: readonly string[],
  incomingRows: Array<Record<string, unknown>>,
  keySpecs: readonly string[],
  accessToken: string,
  fetchImpl: typeof fetch = fetch
): Promise<number> => {
  if (incomingRows.length === 0) return 0;

  const existing = await readSheetObjects(spreadsheetId, sheetName, accessToken, fetchImpl);
  const headers = existing.headers.length > 0 ? existing.headers : [...defaultHeaders];

  const indexByKey = new Map<string, number>();
  existing.rows.forEach((row, idx) => {
    const rowNumber = idx + 2;
    buildDedupKeys(row, keySpecs).forEach((k) => {
      if (!indexByKey.has(k)) indexByKey.set(k, rowNumber);
    });
  });

  const updates: Array<{ range: string; values: Array<Array<string | number>> }> = [];
  const appends: Array<Array<string | number>> = [];
  let upserted = 0;

  for (const item of incomingRows) {
    const serializedRow = headers.map((h) => {
      const val = item[h];
      if (val === undefined || val === null) return '';
      return typeof val === 'number' ? val : String(val);
    });

    const keys = buildDedupKeys(item, keySpecs);
    const matchedRowNumber = keys
      .map((k) => indexByKey.get(k))
      .find((n): n is number => typeof n === 'number');

    if (matchedRowNumber) {
      updates.push({
        range: `${sheetName}!A${matchedRowNumber}`,
        values: [serializedRow]
      });
    } else {
      const nextRowNumber = existing.rows.length + 2 + appends.length;
      keys.forEach((k) => indexByKey.set(k, nextRowNumber));
      appends.push(serializedRow);
    }
    upserted += 1;
  }

  const baseUrl = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}`;

  if (updates.length > 0) {
    await sheetsApiRequest(
      `${baseUrl}/values:batchUpdate`,
      accessToken,
      {
        method: 'POST',
        body: JSON.stringify({
          valueInputOption: 'RAW',
          data: updates
        })
      },
      fetchImpl
    );
  }

  if (appends.length > 0) {
    await sheetsApiRequest(
      `${baseUrl}/values/${encodeURIComponent(`${sheetName}!A1`)}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,
      accessToken,
      {
        method: 'POST',
        body: JSON.stringify({ values: appends })
      },
      fetchImpl
    );
  }

  return upserted;
};
