import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_OAUTH_PHOTOS_FOLDER_NAME,
  DEFAULT_OAUTH_SPREADSHEET_NAME,
  GOOGLE_DRIVE_FILE_SCOPE,
  OAuthSheetsProvider,
  buildGooglePkceAuthUrl,
  clearOAuthSession,
  getOAuthSession,
  getValidOAuthAccessToken,
  provisionOAuthSpreadsheet,
  saveOAuthSession,
  uploadProgressPhotoToDrive
} from '../googleOAuthSync';
import { MEDICOES_SHEET_HEADERS, PERFIL_SHEET_HEADERS } from '../../shared/sheetsSchema';
import { SyncConfig } from '../../types';

const SPREADSHEET_ID = '1AbCdEfGhIjKlMnOpQrStUvWxYz0123456789';

const createMemoryStorage = () => {
  const store = new Map<string, string>();
  return {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => store.set(k, String(v)),
    removeItem: (k: string) => store.delete(k),
    clear: () => store.clear()
  };
};

describe('googleOAuthSync & OAuthSheetsProvider', () => {
  beforeEach(() => {
    Object.defineProperty(globalThis, 'localStorage', {
      value: createMemoryStorage(),
      configurable: true
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    clearOAuthSession();
  });

  it('utiliza exclusivamente o escopo mínimo drive.file na URL PKCE', () => {
    expect(GOOGLE_DRIVE_FILE_SCOPE).toBe('https://www.googleapis.com/auth/drive.file');
    const url = buildGooglePkceAuthUrl({
      clientId: '123456.apps.googleusercontent.com',
      redirectUri: 'com.apenasgabs.smartscale:/oauth2redirect',
      codeChallenge: 'abc_challenge'
    });

    const parsed = new URL(url);
    expect(parsed.searchParams.get('scope')).toBe('https://www.googleapis.com/auth/drive.file');
    expect(parsed.searchParams.get('code_challenge_method')).toBe('S256');
    expect(parsed.searchParams.get('response_type')).toBe('code');
  });

  it('gerencia sessão OAuth com expiração segura de 60 segundos', () => {
    const now = 1_700_000_000_000;
    saveOAuthSession({
      accessToken: 'tok_valid',
      expiresAtMs: now + 120_000,
      scope: GOOGLE_DRIVE_FILE_SCOPE,
      obtainedAtIso: new Date(now).toISOString()
    });

    expect(getOAuthSession()?.accessToken).toBe('tok_valid');
    expect(getValidOAuthAccessToken(now)).toBe('tok_valid');
    expect(getValidOAuthAccessToken(now + 70_000)).toBeNull();

    clearOAuthSession();
    expect(getOAuthSession()).toBeNull();
  });

  it('localiza planilha existente no Drive em um segundo dispositivo sem duplicar', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('drive/v3/files')) {
        return new Response(
          JSON.stringify({
            files: [
              {
                id: SPREADSHEET_ID,
                name: DEFAULT_OAUTH_SPREADSHEET_NAME,
                webViewLink: `https://docs.google.com/spreadsheets/d/${SPREADSHEET_ID}/edit`
              }
            ]
          }),
          { status: 200 }
        );
      }
      if (url.includes('fields=properties.title')) {
        return new Response(
          JSON.stringify({
            properties: { title: DEFAULT_OAUTH_SPREADSHEET_NAME },
            sheets: [
              { properties: { title: 'Medicoes' } },
              { properties: { title: 'Perfil' } },
              { properties: { title: 'Habitos' } }
            ]
          }),
          { status: 200 }
        );
      }
      if (url.includes('values:batchGet')) {
        return new Response(
          JSON.stringify({
            valueRanges: [
              { values: [[...MEDICOES_SHEET_HEADERS]] },
              { values: [[...PERFIL_SHEET_HEADERS]] },
              { values: [['id']] }
            ]
          }),
          { status: 200 }
        );
      }
      throw new Error(`Unexpected URL: ${url}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    const result = await provisionOAuthSpreadsheet('tok_device_2');
    expect(result.created).toBe(false);
    expect(result.spreadsheetId).toBe(SPREADSHEET_ID);
    expect(result.spreadsheetUrl).toContain(SPREADSHEET_ID);
  });

  it('cria SmartScale - Histórico com as 3 abas e cabeçalhos quando não existe no Drive', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes('drive/v3/files')) {
        return new Response(JSON.stringify({ files: [] }), { status: 200 });
      }
      if (url === 'https://sheets.googleapis.com/v4/spreadsheets' && init?.method === 'POST') {
        const body = JSON.parse(String(init.body));
        expect(body.properties.title).toBe(DEFAULT_OAUTH_SPREADSHEET_NAME);
        expect(body.sheets.map((s: { properties: { title: string } }) => s.properties.title)).toEqual([
          'Medicoes',
          'Perfil',
          'Habitos'
        ]);
        return new Response(
          JSON.stringify({
            spreadsheetId: SPREADSHEET_ID,
            spreadsheetUrl: `https://docs.google.com/spreadsheets/d/${SPREADSHEET_ID}/edit`
          }),
          { status: 200 }
        );
      }
      if (url.includes('values:batchUpdate') && init?.method === 'POST') {
        const body = JSON.parse(String(init.body));
        expect(body.data).toHaveLength(3);
        expect(body.data[0].range).toBe('Medicoes!A1');
        expect(body.data[0].values[0]).toEqual([...MEDICOES_SHEET_HEADERS]);
        return new Response(JSON.stringify({ totalUpdatedCells: 40 }), { status: 200 });
      }
      throw new Error(`Unexpected URL: ${url}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    const result = await provisionOAuthSpreadsheet('tok_first_run');
    expect(result.created).toBe(true);
    expect(result.spreadsheetId).toBe(SPREADSHEET_ID);
  });

  it('OAuthSheetsProvider executa push (upsert + append) e pull corretamente', async () => {
    saveOAuthSession({
      accessToken: 'tok_sync',
      expiresAtMs: Date.now() + 600_000,
      scope: GOOGLE_DRIVE_FILE_SCOPE,
      obtainedAtIso: new Date().toISOString()
    });

    const calls: string[] = [];
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      calls.push(`${init?.method ?? 'GET'} ${url}`);

      if (url.includes('fields=properties.title')) {
        return new Response(
          JSON.stringify({
            properties: { title: DEFAULT_OAUTH_SPREADSHEET_NAME },
            sheets: [
              { properties: { title: 'Medicoes' } },
              { properties: { title: 'Perfil' } },
              { properties: { title: 'Habitos' } }
            ]
          }),
          { status: 200 }
        );
      }

      if (url.includes('values:batchGet') && decodeURIComponent(url).includes('Medicoes!1:1')) {
        return new Response(
          JSON.stringify({
            valueRanges: [
              { values: [[...MEDICOES_SHEET_HEADERS]] },
              { values: [[...PERFIL_SHEET_HEADERS]] },
              { values: [['id']] }
            ]
          }),
          { status: 200 }
        );
      }

      if (url.includes('values:batchGet') && url.includes('Medicoes!A%3AZZ')) {
        return new Response(
          JSON.stringify({
            valueRanges: [
              {
                values: [
                  ['id', 'user_id', 'timestamp', 'weight_kg'],
                  ['m-existing', 'u-1', '2026-12-06T01:00:00.000Z', '74.5']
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

      if (url.includes('values:batchUpdate') || url.includes(':append')) {
        return new Response(JSON.stringify({}), { status: 200 });
      }

      throw new Error(`Unexpected URL: ${url}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    const provider = new OAuthSheetsProvider();
    const config: SyncConfig = {
      provider: 'google_oauth',
      enabled: true,
      webAppUrl: '',
      spreadsheetId: SPREADSHEET_ID,
      spreadsheetUrl: `https://docs.google.com/spreadsheets/d/${SPREADSHEET_ID}/edit`,
      autoSync: true
    };

    expect(provider.isConfigured(config)).toBe(true);

    const conn = await provider.testConnection(config);
    expect(conn.ok).toBe(true);
    expect(conn.sheetNames).toEqual(['Medicoes', 'Perfil', 'Habitos']);

    const pushRes = await provider.push(config, {
      measurements: [
        { id: 'm-existing', user_id: 'u-1', timestamp: '2026-12-06T01:00:00.000Z', weight_kg: 74.2 },
        { id: 'm-new', user_id: 'u-1', timestamp: '2026-12-06T02:00:00.000Z', weight_kg: 74.0 }
      ],
      profiles: [{ id: 'u-1', name: 'Gabriel' }]
    });
    expect(pushRes).toEqual({ pushedMeasurements: 2, pushedProfiles: 1 });
    expect(calls.some((c) => c.includes('values:batchUpdate'))).toBe(true);
    expect(calls.some((c) => c.includes(':append'))).toBe(true);

    const pullRes = await provider.pull(config);
    expect(pullRes.measurements).toHaveLength(1);
    expect(pullRes.measurements[0].id).toBe('m-existing');
    expect(pullRes.profiles).toHaveLength(1);
    expect(pullRes.profiles[0].name).toBe('Gabriel');
  });

  it('falha com mensagem clara quando sessão OAuth está expirada', async () => {
    const provider = new OAuthSheetsProvider();
    const config: SyncConfig = {
      provider: 'google_oauth',
      enabled: true,
      webAppUrl: '',
      spreadsheetId: SPREADSHEET_ID,
      autoSync: true
    };

    await expect(provider.pull(config)).rejects.toThrow(/expirada ou desconectada/i);
  });

  it('faz upload de foto de progresso para a pasta SmartScale - Fotos via drive.file', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes('drive/v3/files?q=')) {
        return new Response(
          JSON.stringify({ files: [{ id: 'folder-123', name: DEFAULT_OAUTH_PHOTOS_FOLDER_NAME }] }),
          { status: 200 }
        );
      }
      if (url.includes('upload/drive/v3/files') && init?.method === 'POST') {
        return new Response(
          JSON.stringify({ id: 'photo-file-999', webViewLink: 'https://drive.google.com/file/d/photo-file-999/view' }),
          { status: 200 }
        );
      }
      throw new Error(`Unexpected URL: ${url}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    const blob = new Blob(['fake-image'], { type: 'image/jpeg' });
    const uploaded = await uploadProgressPhotoToDrive('tok_photo', 'm-123', blob, 'image/jpeg');
    expect(uploaded.fileId).toBe('photo-file-999');
  });
});
