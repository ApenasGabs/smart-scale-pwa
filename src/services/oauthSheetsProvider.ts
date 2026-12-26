import {
  SHEET_SCHEMA_MAP,
  SheetTabName
} from '../shared/sheetsSchema';
import {
  RemoteSheetMeasurementDeleteRef,
  RemoteSheetMeasurementRow,
  RemoteSheetProfileRow,
  SyncConfig,
  SyncConnectionResult,
  SyncProvider,
  SyncPullResult,
  SyncPushPayload,
  SyncPushResult
} from '../types';
import {
  clearOAuthToken,
  getStoredOAuthToken,
  getValidOAuthAccessToken
} from './googleOAuth';

export const SMARTSCALE_SPREADSHEET_TITLE = 'SmartScale - Histórico';
export const SMARTSCALE_PHOTOS_FOLDER_TITLE = 'SmartScale - Fotos';

const SHEETS_API_BASE = 'https://sheets.googleapis.com/v4/spreadsheets';
const DRIVE_FILES_API = 'https://www.googleapis.com/drive/v3/files';
const DRIVE_UPLOAD_API = 'https://www.googleapis.com/upload/drive/v3/files';
const DEFAULT_TIMEOUT_MS = 15_000;

interface SpreadsheetMetaResponse {
  spreadsheetId?: string;
  properties?: { title?: string };
  sheets?: Array<{ properties?: { sheetId?: number; title?: string } }>;
}

interface ValuesBatchGetResponse {
  valueRanges?: Array<{
    range?: string;
    values?: unknown[][];
  }>;
}

interface DriveFilesListResponse {
  files?: Array<{
    id?: string;
    name?: string;
    webViewLink?: string;
  }>;
}

export interface ProvisionedSpreadsheet {
  spreadsheetId: string;
  spreadsheetUrl: string;
  spreadsheetTitle: string;
  sheetNames: string[];
  sheetIds?: Record<string, number>;
  created: boolean;
}

const googleApiFetch = async <T>(
  url: string,
  accessToken: string,
  init: RequestInit = {},
  timeoutMs = DEFAULT_TIMEOUT_MS
): Promise<T> => {
  const controller = new AbortController();
  const timeoutId = globalThis.setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      ...init,
      headers: {
        Authorization: `Bearer ${accessToken}`,
        ...(init.body && !(init.body instanceof FormData) && !(typeof init.body === 'string' && init.headers && 'Content-Type' in init.headers)
          ? { 'Content-Type': 'application/json; charset=utf-8' }
          : {}),
        ...(init.headers ?? {})
      },
      signal: controller.signal
    });

    if (!response.ok) {
      if (response.status === 401) {
        clearOAuthToken();
        throw new Error(
          'Sessão Google OAuth expirada ou revogada. Reconecte sua conta Google.'
        );
      }
      if (response.status === 403) {
        throw new Error(
          'Permissão negada pela API do Google. Verifique se o acesso drive.file foi concedido.'
        );
      }
      if (response.status === 404) {
        const err = new Error('Planilha não encontrada no Google Drive.');
        (err as Error & { status?: number }).status = 404;
        throw err;
      }
      if (response.status === 429) {
        throw new Error(
          'Limite de requisições da Google Sheets API atingido (60 req/min). Tente novamente em instantes.'
        );
      }
      const detail = await response.text().catch(() => '');
      throw new Error(`Erro na API Google (${response.status}): ${detail}`);
    }

    return (await response.json()) as T;
  } catch (err: unknown) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error('Tempo limite excedido ao comunicar com o Google Sheets.');
    }
    throw err instanceof Error ? err : new Error('Erro desconhecido na API do Google.');
  } finally {
    globalThis.clearTimeout(timeoutId);
  }
};

const ensureTabsAndHeaders = async (
  spreadsheetId: string,
  accessToken: string,
  existingTitles: Set<string>,
  timeoutMs = DEFAULT_TIMEOUT_MS
): Promise<string[]> => {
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

  return requiredTabs;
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

const normalizeDeleteTimestampKey = (raw: unknown): string => {
  const str = String(raw ?? '').trim();
  if (!str) return '';
  const parsed = Date.parse(str);
  return Number.isFinite(parsed) ? String(Math.floor(parsed / 1000)) : str;
};

const findRowIndicesToDelete = (
  existingValues: unknown[][] | undefined,
  headers: readonly string[],
  refs: RemoteSheetMeasurementDeleteRef[]
): number[] => {
  if (!existingValues || existingValues.length < 2 || refs.length === 0) return [];

  const rawHeaders = Array.isArray(existingValues[0])
    ? existingValues[0].map((h) => String(h ?? '').trim())
    : [];
  const sheetHeaders = rawHeaders.some(Boolean) ? rawHeaders : [...headers];

  const idColIndex = sheetHeaders.indexOf('id');
  const userIdColIndex = sheetHeaders.indexOf('user_id');
  const timestampColIndex = sheetHeaders.indexOf('timestamp');

  const targetIds = new Set(
    refs.map((r) => String(r.id ?? '').trim()).filter(Boolean)
  );
  const targetUserTsKeys = new Set(
    refs
      .map((r) => {
        const uid = String(r.user_id ?? '').trim();
        const tsKey = normalizeDeleteTimestampKey(r.timestamp);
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

  // Ordena do maior índice para o menor para não deslocar linhas ao deletar
  return matchedIndices.sort((a, b) => b - a);
};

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

const deleteTabRows = async (
  spreadsheetId: string,
  accessToken: string,
  tabName: 'Medicoes',
  headers: readonly string[],
  refs: RemoteSheetMeasurementDeleteRef[],
  existingValues: unknown[][] | undefined,
  knownSheetId: number | undefined,
  timeoutMs = DEFAULT_TIMEOUT_MS
): Promise<number> => {
  const rowIndices = findRowIndicesToDelete(existingValues, headers, refs);
  if (rowIndices.length === 0) return 0;

  let sheetId = knownSheetId;
  if (typeof sheetId !== 'number') {
    const meta = await googleApiFetch<SpreadsheetMetaResponse>(
      `${SHEETS_API_BASE}/${spreadsheetId}?fields=sheets.properties(sheetId,title)`,
      accessToken,
      {},
      timeoutMs
    );
    sheetId = extractSheetIdsMap(meta)[tabName];
  }

  if (typeof sheetId !== 'number') {
    throw new Error(`Não foi possível identificar o sheetId da aba "${tabName}" para exclusão.`);
  }

  await googleApiFetch(
    `${SHEETS_API_BASE}/${spreadsheetId}:batchUpdate`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        requests: rowIndices.map((rowIndex) => ({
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
    },
    timeoutMs
  );

  return rowIndices.length;
};

export class OAuthSheetsProvider implements SyncProvider {
  readonly id = 'google_oauth' as const;
  readonly name = 'Google Sheets (OAuth 2.0)';

  constructor(private readonly timeoutMs = DEFAULT_TIMEOUT_MS) {}

  isConfigured(config: SyncConfig): boolean {
    return Boolean(
      config.enabled &&
        config.provider === 'google_oauth' &&
        config.spreadsheetId?.trim() &&
        getStoredOAuthToken()
    );
  }

  async ensureSpreadsheet(
    config: SyncConfig,
    accessToken?: string
  ): Promise<ProvisionedSpreadsheet> {
    const token = accessToken ?? (await getValidOAuthAccessToken());
    const existingId = config.spreadsheetId?.trim();

    if (existingId) {
      try {
        const meta = await googleApiFetch<SpreadsheetMetaResponse>(
          `${SHEETS_API_BASE}/${existingId}?fields=properties.title,sheets.properties(sheetId,title)`,
          token,
          {},
          this.timeoutMs
        );
        const titles = new Set(
          (meta.sheets ?? [])
            .map((s) => s.properties?.title)
            .filter((t): t is string => typeof t === 'string' && t.length > 0)
        );
        const sheetNames = await ensureTabsAndHeaders(existingId, token, titles, this.timeoutMs);
        return {
          spreadsheetId: existingId,
          spreadsheetUrl: `https://docs.google.com/spreadsheets/d/${existingId}/edit`,
          spreadsheetTitle: meta.properties?.title || SMARTSCALE_SPREADSHEET_TITLE,
          sheetNames,
          sheetIds: extractSheetIdsMap(meta),
          created: false
        };
      } catch (err: unknown) {
        if ((err as Error & { status?: number })?.status !== 404) {
          throw err;
        }
      }
    }

    // Busca planilha existente criada anteriormente pelo SmartScale (escopo drive.file)
    const query = `name = '${SMARTSCALE_SPREADSHEET_TITLE}' and mimeType = 'application/vnd.google-apps.spreadsheet' and trashed = false`;
    const searchUrl = `${DRIVE_FILES_API}?q=${encodeURIComponent(query)}&fields=files(id,name,webViewLink)&spaces=drive&pageSize=5`;
    const listRes = await googleApiFetch<DriveFilesListResponse>(
      searchUrl,
      token,
      {},
      this.timeoutMs
    );

    const foundFile = listRes.files?.find((f) => typeof f.id === 'string' && f.id.trim());
    if (foundFile?.id) {
      const meta = await googleApiFetch<SpreadsheetMetaResponse>(
        `${SHEETS_API_BASE}/${foundFile.id}?fields=properties.title,sheets.properties(sheetId,title)`,
        token,
        {},
        this.timeoutMs
      );
      const titles = new Set(
        (meta.sheets ?? [])
          .map((s) => s.properties?.title)
          .filter((t): t is string => typeof t === 'string' && t.length > 0)
      );
      const sheetNames = await ensureTabsAndHeaders(foundFile.id, token, titles, this.timeoutMs);
      return {
        spreadsheetId: foundFile.id,
        spreadsheetUrl:
          foundFile.webViewLink || `https://docs.google.com/spreadsheets/d/${foundFile.id}/edit`,
        spreadsheetTitle: meta.properties?.title || SMARTSCALE_SPREADSHEET_TITLE,
        sheetNames,
        sheetIds: extractSheetIdsMap(meta),
        created: false
      };
    }

    // Cria nova planilha SmartScale - Histórico com as 3 abas padrão
    const requiredTabs = Object.keys(SHEET_SCHEMA_MAP) as SheetTabName[];
    const createdMeta = await googleApiFetch<SpreadsheetMetaResponse>(
      SHEETS_API_BASE,
      token,
      {
        method: 'POST',
        body: JSON.stringify({
          properties: {
            title: SMARTSCALE_SPREADSHEET_TITLE
          },
          sheets: requiredTabs.map((title) => ({
            properties: { title }
          }))
        })
      },
      this.timeoutMs
    );

    const newId = createdMeta.spreadsheetId;
    if (!newId) {
      throw new Error('Google Sheets API não retornou o ID da planilha criada.');
    }

    await googleApiFetch(
      `${SHEETS_API_BASE}/${newId}/values:batchUpdate`,
      token,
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
      this.timeoutMs
    );

    return {
      spreadsheetId: newId,
      spreadsheetUrl: `https://docs.google.com/spreadsheets/d/${newId}/edit`,
      spreadsheetTitle: SMARTSCALE_SPREADSHEET_TITLE,
      sheetNames: requiredTabs,
      created: true
    };
  }

  async testConnection(config: SyncConfig): Promise<SyncConnectionResult> {
    const token = await getValidOAuthAccessToken();
    const provisioned = await this.ensureSpreadsheet(config, token);
    return {
      ok: true,
      message: provisioned.created
        ? `Planilha "${provisioned.spreadsheetTitle}" criada e conectada via OAuth!`
        : `Planilha "${provisioned.spreadsheetTitle}" conectada via OAuth!`,
      sheetNames: provisioned.sheetNames
    };
  }

  async push(config: SyncConfig, payload: SyncPushPayload): Promise<SyncPushResult> {
    const deletedMeasurementsRefs = payload.deletedMeasurements ?? [];
    if (
      payload.measurements.length === 0 &&
      payload.profiles.length === 0 &&
      deletedMeasurementsRefs.length === 0
    ) {
      return { pushedMeasurements: 0, pushedProfiles: 0, deletedMeasurements: 0 };
    }

    const token = await getValidOAuthAccessToken();
    const provisioned = await this.ensureSpreadsheet(config, token);
    const spreadsheetId = provisioned.spreadsheetId;

    const existingBatch = await googleApiFetch<ValuesBatchGetResponse>(
      `${SHEETS_API_BASE}/${spreadsheetId}/values:batchGet?ranges=${encodeURIComponent('Medicoes!A:AB')}&ranges=${encodeURIComponent('Perfil!A:H')}`,
      token,
      {},
      this.timeoutMs
    );

    const medicoesValues = existingBatch.valueRanges?.[0]?.values;
    const perfilValues = existingBatch.valueRanges?.[1]?.values;

    const pushedMeasurements = await upsertTabRows(
      spreadsheetId,
      token,
      'Medicoes',
      SHEET_SCHEMA_MAP.Medicoes,
      payload.measurements as Array<Record<string, unknown>>,
      medicoesValues,
      this.timeoutMs
    );

    const deletedMeasurements = await deleteTabRows(
      spreadsheetId,
      token,
      'Medicoes',
      SHEET_SCHEMA_MAP.Medicoes,
      deletedMeasurementsRefs,
      medicoesValues,
      provisioned.sheetIds?.Medicoes,
      this.timeoutMs
    );

    const pushedProfiles = await upsertTabRows(
      spreadsheetId,
      token,
      'Perfil',
      SHEET_SCHEMA_MAP.Perfil,
      payload.profiles as Array<Record<string, unknown>>,
      perfilValues,
      this.timeoutMs
    );

    return {
      pushedMeasurements,
      pushedProfiles,
      deletedMeasurements
    };
  }

  async pull(config: SyncConfig): Promise<SyncPullResult> {
    const token = await getValidOAuthAccessToken();
    const provisioned = await this.ensureSpreadsheet(config, token);
    const spreadsheetId = provisioned.spreadsheetId;

    const batch = await googleApiFetch<ValuesBatchGetResponse>(
      `${SHEETS_API_BASE}/${spreadsheetId}/values:batchGet?ranges=${encodeURIComponent('Medicoes!A:AB')}&ranges=${encodeURIComponent('Perfil!A:H')}`,
      token,
      {},
      this.timeoutMs
    );

    return {
      measurements: rowsToObjects(batch.valueRanges?.[0]?.values) as RemoteSheetMeasurementRow[],
      profiles: rowsToObjects(batch.valueRanges?.[1]?.values) as RemoteSheetProfileRow[]
    };
  }
}

/**
 * Helper extensível para envio opcional de fotos de progresso para a pasta
 * dedicada "SmartScale - Fotos" no Google Drive usando apenas o escopo drive.file.
 */
export const uploadProgressPhotoToDrive = async (
  blob: Blob,
  fileName: string,
  accessToken?: string,
  timeoutMs = DEFAULT_TIMEOUT_MS
): Promise<{ fileId: string; folderId: string }> => {
  const token = accessToken ?? (await getValidOAuthAccessToken());

  const folderQuery = `name = '${SMARTSCALE_PHOTOS_FOLDER_TITLE}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`;
  const folderSearch = await googleApiFetch<DriveFilesListResponse>(
    `${DRIVE_FILES_API}?q=${encodeURIComponent(folderQuery)}&fields=files(id,name)&spaces=drive&pageSize=1`,
    token,
    {},
    timeoutMs
  );

  let folderId = folderSearch.files?.[0]?.id;
  if (!folderId) {
    const createdFolder = await googleApiFetch<{ id?: string }>(
      DRIVE_FILES_API,
      token,
      {
        method: 'POST',
        body: JSON.stringify({
          name: SMARTSCALE_PHOTOS_FOLDER_TITLE,
          mimeType: 'application/vnd.google-apps.folder'
        })
      },
      timeoutMs
    );
    if (!createdFolder.id) {
      throw new Error('Falha ao criar pasta de fotos no Google Drive.');
    }
    folderId = createdFolder.id;
  }

  const form = new FormData();
  form.append(
    'metadata',
    new Blob(
      [
        JSON.stringify({
          name: fileName,
          parents: [folderId]
        })
      ],
      { type: 'application/json' }
    )
  );
  form.append('file', blob, fileName);

  const uploaded = await googleApiFetch<{ id?: string }>(
    `${DRIVE_UPLOAD_API}?uploadType=multipart&fields=id,name`,
    token,
    {
      method: 'POST',
      body: form
    },
    timeoutMs
  );

  if (!uploaded.id) {
    throw new Error('Google Drive não retornou o ID da foto enviada.');
  }

  return { fileId: uploaded.id, folderId };
};
