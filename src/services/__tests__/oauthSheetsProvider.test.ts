import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  OAuthSheetsProvider,
  SMARTSCALE_SPREADSHEET_TITLE,
  uploadProgressPhotoToDrive
} from '../oauthSheetsProvider';
import { GOOGLE_DRIVE_FILE_SCOPE, saveOAuthToken } from '../googleOAuth';
import { HABITOS_SHEET_HEADERS, MEDICOES_SHEET_HEADERS, PERFIL_SHEET_HEADERS } from '../../shared/sheetsSchema';
import { SyncConfig } from '../../types';

class MemoryStorage implements Storage {
  private store = new Map<string, string>();
  get length(): number {
    return this.store.size;
  }
  clear(): void {
    this.store.clear();
  }
  getItem(key: string): string | null {
    return this.store.get(key) ?? null;
  }
  key(index: number): string | null {
    return Array.from(this.store.keys())[index] ?? null;
  }
  removeItem(key: string): void {
    this.store.delete(key);
  }
  setItem(key: string, value: string): void {
    this.store.set(key, String(value));
  }
}

const baseConfig: SyncConfig = {
  provider: 'google_oauth',
  enabled: true,
  webAppUrl: '',
  spreadsheetId: '',
  spreadsheetUrl: '',
  autoSync: true
};

describe('OAuthSheetsProvider', () => {
  let storage: MemoryStorage;
  let originalFetch: typeof globalThis.fetch;

  beforeEach(() => {
    storage = new MemoryStorage();
    Object.defineProperty(globalThis, 'localStorage', {
      value: storage,
      configurable: true
    });
    originalFetch = globalThis.fetch;
    saveOAuthToken({
      accessToken: 'valid-oauth-token',
      expiresAtMs: Date.now() + 3600_000,
      scope: GOOGLE_DRIVE_FILE_SCOPE
    });
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('provisiona automaticamente planilha "SmartScale - Histórico" quando não existe no Drive', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.startsWith('https://www.googleapis.com/drive/v3/files')) {
        return new Response(JSON.stringify({ files: [] }), { status: 200 });
      }
      if (url === 'https://sheets.googleapis.com/v4/spreadsheets' && init?.method === 'POST') {
        return new Response(
          JSON.stringify({
            spreadsheetId: 'created-sheet-id-123456',
            properties: { title: SMARTSCALE_SPREADSHEET_TITLE }
          }),
          { status: 200 }
        );
      }
      if (url.includes('/values:batchUpdate')) {
        return new Response(JSON.stringify({ totalUpdatedCells: 44 }), { status: 200 });
      }
      return new Response('{}', { status: 404 });
    });
    globalThis.fetch = fetchMock as typeof globalThis.fetch;

    const provider = new OAuthSheetsProvider();
    const provisioned = await provider.ensureSpreadsheet(baseConfig);

    expect(provisioned.created).toBe(true);
    expect(provisioned.spreadsheetId).toBe('created-sheet-id-123456');
    expect(provisioned.spreadsheetTitle).toBe(SMARTSCALE_SPREADSHEET_TITLE);
    expect(provisioned.sheetNames).toEqual(['Medicoes', 'Perfil', 'Habitos']);

    const headerUpdateCall = fetchMock.mock.calls.find((call) =>
      String(call[0]).includes('/values:batchUpdate')
    );
    const body = JSON.parse(String(headerUpdateCall?.[1]?.body)) as {
      data: Array<{ range: string; values: string[][] }>;
    };
    expect(body.data[0].values[0]).toEqual([...MEDICOES_SHEET_HEADERS]);
    expect(body.data[1].values[0]).toEqual([...PERFIL_SHEET_HEADERS]);
    expect(body.data[2].values[0]).toEqual([...HABITOS_SHEET_HEADERS]);
  });

  it('reutiliza planilha existente no segundo dispositivo via busca drive.file', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.startsWith('https://www.googleapis.com/drive/v3/files')) {
        return new Response(
          JSON.stringify({
            files: [
              {
                id: 'existing-sheet-987654',
                name: SMARTSCALE_SPREADSHEET_TITLE,
                webViewLink: 'https://docs.google.com/spreadsheets/d/existing-sheet-987654/edit'
              }
            ]
          }),
          { status: 200 }
        );
      }
      if (url.includes('/v4/spreadsheets/existing-sheet-987654?fields=')) {
        return new Response(
          JSON.stringify({
            properties: { title: SMARTSCALE_SPREADSHEET_TITLE },
            sheets: [
              { properties: { title: 'Medicoes' } },
              { properties: { title: 'Perfil' } },
              { properties: { title: 'Habitos' } }
            ]
          }),
          { status: 200 }
        );
      }
      if (url.includes('/values:batchGet')) {
        return new Response(
          JSON.stringify({
            valueRanges: [
              { values: [[...MEDICOES_SHEET_HEADERS]] },
              { values: [[...PERFIL_SHEET_HEADERS]] },
              { values: [[...HABITOS_SHEET_HEADERS]] }
            ]
          }),
          { status: 200 }
        );
      }
      return new Response('{}', { status: 404 });
    });
    globalThis.fetch = fetchMock as typeof globalThis.fetch;

    const provider = new OAuthSheetsProvider();
    const res = await provider.testConnection(baseConfig);
    expect(res.ok).toBe(true);
    expect(res.sheetNames).toEqual(['Medicoes', 'Perfil', 'Habitos']);
    expect(res.message).toContain('conectada via OAuth');
  });

  it('executa pull em lote único (values:batchGet) e push com upsert por id', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes('/v4/spreadsheets/sheet-abc-123456789012?fields=')) {
        return new Response(
          JSON.stringify({
            properties: { title: SMARTSCALE_SPREADSHEET_TITLE },
            sheets: [
              { properties: { title: 'Medicoes' } },
              { properties: { title: 'Perfil' } },
              { properties: { title: 'Habitos' } }
            ]
          }),
          { status: 200 }
        );
      }
      if (url.includes('ranges=Medicoes!1%3A1')) {
        return new Response(
          JSON.stringify({
            valueRanges: [
              { values: [[...MEDICOES_SHEET_HEADERS]] },
              { values: [[...PERFIL_SHEET_HEADERS]] },
              { values: [[...HABITOS_SHEET_HEADERS]] }
            ]
          }),
          { status: 200 }
        );
      }
      if (url.includes('ranges=Medicoes!A%3AAB')) {
        return new Response(
          JSON.stringify({
            valueRanges: [
              {
                values: [
                  ['id', 'user_id', 'timestamp', 'weight_kg'],
                  ['m-1', 'u-1', '2026-12-01T10:00:00.000Z', '77.5']
                ]
              },
              {
                values: [
                  ['id', 'name'],
                  ['u-1', 'Gabriel']
                ]
              }
            ]
          }),
          { status: 200 }
        );
      }
      if (url.includes('/values:batchUpdate') || url.includes(':append')) {
        return new Response(JSON.stringify({ ok: true, method: init?.method }), { status: 200 });
      }
      return new Response('{}', { status: 404 });
    });
    globalThis.fetch = fetchMock as typeof globalThis.fetch;

    const provider = new OAuthSheetsProvider();
    const configured: SyncConfig = {
      ...baseConfig,
      spreadsheetId: 'sheet-abc-123456789012',
      spreadsheetUrl: 'https://docs.google.com/spreadsheets/d/sheet-abc-123456789012/edit'
    };

    expect(provider.isConfigured(configured)).toBe(true);

    const pulled = await provider.pull(configured);
    expect(pulled.measurements).toHaveLength(1);
    expect(pulled.measurements[0].id).toBe('m-1');
    expect(pulled.profiles).toHaveLength(1);
    expect(pulled.profiles[0].name).toBe('Gabriel');

    const pushed = await provider.push(configured, {
      measurements: [
        { id: 'm-1', user_id: 'u-1', weight_kg: 77.6 },
        { id: 'm-2', user_id: 'u-1', weight_kg: 77.2 }
      ],
      profiles: [{ id: 'u-1', name: 'Gabriel' }]
    });
    expect(pushed).toEqual({
      pushedMeasurements: 2,
      pushedProfiles: 1,
      deletedMeasurements: 0
    });
  });

  it('remove linhas na aba Medicoes via batchUpdate deleteDimension em ordem decrescente', async () => {
    const captured: {
      deleteBatchPayload: {
        requests?: Array<{
          deleteDimension?: {
            range?: { sheetId: number; dimension: string; startIndex: number; endIndex: number };
          };
        }>;
      } | null;
    } = { deleteBatchPayload: null };

    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes('/v4/spreadsheets/sheet-abc-123456789012?fields=')) {
        return new Response(
          JSON.stringify({
            properties: { title: SMARTSCALE_SPREADSHEET_TITLE },
            sheets: [
              { properties: { sheetId: 42, title: 'Medicoes' } },
              { properties: { sheetId: 43, title: 'Perfil' } },
              { properties: { sheetId: 44, title: 'Habitos' } }
            ]
          }),
          { status: 200 }
        );
      }
      if (url.includes('/values:batchGet?ranges=Medicoes!1%3A1')) {
        return new Response(
          JSON.stringify({
            valueRanges: [
              { values: [[...MEDICOES_SHEET_HEADERS]] },
              { values: [[...PERFIL_SHEET_HEADERS]] },
              { values: [[...HABITOS_SHEET_HEADERS]] }
            ]
          }),
          { status: 200 }
        );
      }
      if (url.includes('/values:batchGet?ranges=Medicoes!A%3AAB')) {
        return new Response(
          JSON.stringify({
            valueRanges: [
              {
                values: [
                  ['id', 'user_id', 'timestamp', 'weight_kg'],
                  ['m-1', 'u-1', '2026-12-01T10:00:00.000Z', '77.5'],
                  ['m-2', 'u-1', '2026-12-02T10:00:00.000Z', '77.2'],
                  ['', 'u-1', '2026-12-03T10:00:00.000Z', '77.0']
                ]
              },
              { values: [['id', 'name']] }
            ]
          }),
          { status: 200 }
        );
      }
      if (url.endsWith('/v4/spreadsheets/sheet-abc-123456789012:batchUpdate')) {
        captured.deleteBatchPayload = JSON.parse(String(init?.body ?? '{}'));
        return new Response(JSON.stringify({ replies: [] }), { status: 200 });
      }
      return new Response('{}', { status: 404 });
    });
    globalThis.fetch = fetchMock as typeof globalThis.fetch;

    const provider = new OAuthSheetsProvider();
    const configured: SyncConfig = {
      ...baseConfig,
      spreadsheetId: 'sheet-abc-123456789012',
      spreadsheetUrl: 'https://docs.google.com/spreadsheets/d/sheet-abc-123456789012/edit'
    };

    const res = await provider.push(configured, {
      measurements: [],
      profiles: [],
      deletedMeasurements: [
        { id: 'm-1', user_id: 'u-1', timestamp: '2026-12-01T10:00:00.000Z' },
        { id: 'm-fallback', user_id: 'u-1', timestamp: '2026-12-03T10:00:00.000Z' }
      ]
    });

    expect(res).toEqual({
      pushedMeasurements: 0,
      pushedProfiles: 0,
      deletedMeasurements: 2
    });
    expect(captured.deleteBatchPayload?.requests).toEqual([
      {
        deleteDimension: {
          range: { sheetId: 42, dimension: 'ROWS', startIndex: 3, endIndex: 4 }
        }
      },
      {
        deleteDimension: {
          range: { sheetId: 42, dimension: 'ROWS', startIndex: 1, endIndex: 2 }
        }
      }
    ]);
  });

  it('envia foto de progresso para pasta dedicada "SmartScale - Fotos" via drive.file', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.startsWith('https://www.googleapis.com/drive/v3/files?q=')) {
        return new Response(JSON.stringify({ files: [] }), { status: 200 });
      }
      if (url === 'https://www.googleapis.com/drive/v3/files' && init?.method === 'POST') {
        return new Response(JSON.stringify({ id: 'folder-photos-1' }), { status: 200 });
      }
      if (url.startsWith('https://www.googleapis.com/upload/drive/v3/files')) {
        return new Response(JSON.stringify({ id: 'photo-file-99' }), { status: 200 });
      }
      return new Response('{}', { status: 404 });
    });
    globalThis.fetch = fetchMock as typeof globalThis.fetch;

    const blob = new Blob(['fake-jpeg'], { type: 'image/jpeg' });
    const res = await uploadProgressPhotoToDrive(blob, 'progresso.jpg');
    expect(res).toEqual({ fileId: 'photo-file-99', folderId: 'folder-photos-1' });
  });
});
