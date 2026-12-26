import { describe, it, expect, beforeAll, beforeEach, afterEach, vi } from 'vitest';
import {
  Env,
  createServiceAccountJwt,
  onRequest,
  resetTokenCacheForTests
} from '../../../functions/api/sheets-sync';
import { MEDICOES_SHEET_HEADERS, PERFIL_SHEET_HEADERS } from '../../shared/sheetsSchema';

const SAMPLE_SPREADSHEET_ID = '1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms';
const SAMPLE_CLIENT_EMAIL = 'smartscale-sync@smartscale-project.iam.gserviceaccount.com';

let testPrivateKeyPem = '';
let testPublicKey: CryptoKey;

const arrayBufferToPem = (buffer: ArrayBuffer, label: string): string => {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  const b64 = btoa(binary);
  const lines = b64.match(/.{1,64}/g)?.join('\n') ?? b64;
  return `-----BEGIN ${label}-----\n${lines}\n-----END ${label}-----`;
};

const base64UrlToUint8Array = (b64u: string): Uint8Array<ArrayBuffer> => {
  const padded = b64u.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (b64u.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(new ArrayBuffer(binary.length));
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
};

describe('Cloudflare Pages Function /api/sheets-sync', () => {
  beforeAll(async () => {
    const keyPair = await crypto.subtle.generateKey(
      {
        name: 'RSASSA-PKCS1-v1_5',
        modulusLength: 2048,
        publicExponent: new Uint8Array([1, 0, 1]),
        hash: 'SHA-256'
      },
      true,
      ['sign', 'verify']
    );
    const pkcs8 = await crypto.subtle.exportKey('pkcs8', keyPair.privateKey);
    testPrivateKeyPem = arrayBufferToPem(pkcs8, 'PRIVATE KEY');
    testPublicKey = keyPair.publicKey;
  });

  beforeEach(() => {
    resetTokenCacheForTests();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  const makeEnv = (): Env => ({
    GOOGLE_SERVICE_ACCOUNT_JSON: JSON.stringify({
      client_email: SAMPLE_CLIENT_EMAIL,
      private_key: testPrivateKeyPem
    }),
    TEMPLATE_SPREADSHEET_URL: 'https://docs.google.com/spreadsheets/d/1TemplateId123456789012/copy'
  });

  it('assina JWT RS256 válido verificável pela chave pública da Service Account', async () => {
    const jwt = await createServiceAccountJwt(
      { clientEmail: SAMPLE_CLIENT_EMAIL, privateKeyPem: testPrivateKeyPem },
      1_700_000_000
    );
    const parts = jwt.split('.');
    expect(parts).toHaveLength(3);

    const header = JSON.parse(new TextDecoder().decode(base64UrlToUint8Array(parts[0])));
    const claims = JSON.parse(new TextDecoder().decode(base64UrlToUint8Array(parts[1])));
    expect(header).toEqual({ alg: 'RS256', typ: 'JWT' });
    expect(claims.iss).toBe(SAMPLE_CLIENT_EMAIL);
    expect(claims.scope).toBe('https://www.googleapis.com/auth/spreadsheets');
    expect(claims.exp - claims.iat).toBe(3600);

    const verified = await crypto.subtle.verify(
      'RSASSA-PKCS1-v1_5',
      testPublicKey,
      base64UrlToUint8Array(parts[2]),
      new TextEncoder().encode(`${parts[0]}.${parts[1]}`)
    );
    expect(verified).toBe(true);
  });

  it('GET /api/sheets-sync retorna metadados públicos e headers CORS sem vazar chave privada', async () => {
    const res = await onRequest({
      request: new Request('https://scale.apenasgabs.dev/api/sheets-sync', {
        method: 'GET',
        headers: { Origin: 'https://scale.apenasgabs.dev' }
      }),
      env: makeEnv()
    });

    expect(res.status).toBe(200);
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe('https://scale.apenasgabs.dev');
    const body = (await res.json()) as Record<string, unknown>;
    expect(body.ok).toBe(true);
    expect(body.configured).toBe(true);
    expect(body.serviceAccountEmail).toBe(SAMPLE_CLIENT_EMAIL);
    expect(JSON.stringify(body)).not.toContain('PRIVATE KEY');
  });

  it('OPTIONS retorna 204 e POST rejeita spreadsheetId inválido com 400', async () => {
    const optRes = await onRequest({
      request: new Request('https://scale.apenasgabs.dev/api/sheets-sync', {
        method: 'OPTIONS',
        headers: { Origin: 'capacitor://localhost' }
      }),
      env: makeEnv()
    });
    expect(optRes.status).toBe(204);
    expect(optRes.headers.get('Access-Control-Allow-Origin')).toBe('capacitor://localhost');

    const badRes = await onRequest({
      request: new Request('https://scale.apenasgabs.dev/api/sheets-sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'ping', spreadsheetId: '../invalid' })
      }),
      env: makeEnv()
    });
    expect(badRes.status).toBe(400);
  });

  it('POST action=ping troca JWT por token, cria abas/cabeçalhos faltantes e retorna 200', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url === 'https://oauth2.googleapis.com/token') {
        return new Response(JSON.stringify({ access_token: 'ya29.test-token', expires_in: 3600 }), {
          status: 200
        });
      }
      if (url.includes('?fields=properties.title')) {
        return new Response(
          JSON.stringify({
            properties: { title: 'Meu SmartScale' },
            sheets: [{ properties: { title: 'Medicoes' } }]
          }),
          { status: 200 }
        );
      }
      if (url.endsWith(':batchUpdate')) {
        return new Response(JSON.stringify({}), { status: 200 });
      }
      if (url.includes('/values:batchGet?ranges=Medicoes')) {
        return new Response(
          JSON.stringify({
            valueRanges: [
              { values: [[...MEDICOES_SHEET_HEADERS]] },
              { values: [] },
              { values: [] }
            ]
          }),
          { status: 200 }
        );
      }
      return new Response(JSON.stringify({}), { status: 200 });
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const res = await onRequest({
      request: new Request('https://scale.apenasgabs.dev/api/sheets-sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'ping', spreadsheetId: SAMPLE_SPREADSHEET_ID })
      }),
      env: makeEnv()
    });

    expect(res.status).toBe(200);
    const json = (await res.json()) as { ok: boolean; message: string; sheetNames: string[] };
    expect(json.ok).toBe(true);
    expect(json.message).toContain('Meu SmartScale');
    expect(json.sheetNames).toEqual(['Medicoes', 'Perfil', 'Habitos']);
  });

  it('POST action=push atualiza IDs existentes e faz append de novos registros', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url === 'https://oauth2.googleapis.com/token') {
        return new Response(JSON.stringify({ access_token: 'ya29.test-token', expires_in: 3600 }), {
          status: 200
        });
      }
      if (url.includes('?fields=properties.title')) {
        return new Response(
          JSON.stringify({
            properties: { title: 'SmartScale' },
            sheets: [
              { properties: { title: 'Medicoes' } },
              { properties: { title: 'Perfil' } },
              { properties: { title: 'Habitos' } }
            ]
          }),
          { status: 200 }
        );
      }
      if (url.includes('/values:batchGet') && url.includes('Medicoes!1%3A1')) {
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
      if (url.includes('/values:batchGet')) {
        return new Response(
          JSON.stringify({
            valueRanges: [
              {
                values: [
                  [...MEDICOES_SHEET_HEADERS],
                  ['m-existing', 'user-1', '2026-12-05T09:00:00.000Z']
                ]
              },
              { values: [[...PERFIL_SHEET_HEADERS]] }
            ]
          }),
          { status: 200 }
        );
      }
      if (url.includes('/values:batchUpdate') || url.includes(':append')) {
        expect(init?.method).toBe('POST');
        return new Response(JSON.stringify({}), { status: 200 });
      }
      return new Response(JSON.stringify({}), { status: 200 });
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const res = await onRequest({
      request: new Request('https://scale.apenasgabs.dev/api/sheets-sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'push',
          spreadsheetId: SAMPLE_SPREADSHEET_ID,
          measurements: [
            { id: 'm-existing', user_id: 'user-1', weight_kg: 77.5 },
            { id: 'm-new', user_id: 'user-1', weight_kg: 77.1 }
          ],
          profiles: [{ id: 'user-1', name: 'Gabriel' }]
        })
      }),
      env: makeEnv()
    });

    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      ok: boolean;
      pushedMeasurements: number;
      pushedProfiles: number;
      deletedMeasurements: number;
    };
    expect(body).toEqual({
      ok: true,
      pushedMeasurements: 2,
      pushedProfiles: 1,
      deletedMeasurements: 0
    });

    const batchUpdateCall = fetchMock.mock.calls.find((c) =>
      String(c[0]).includes('/values:batchUpdate')
    );
    expect(batchUpdateCall).toBeDefined();
    expect(String(batchUpdateCall?.[1]?.body)).toContain('Medicoes!A2');

    const appendCalls = fetchMock.mock.calls.filter((c) => String(c[0]).includes(':append'));
    expect(appendCalls.length).toBe(2); // m-new + user-1
  });

  it('POST action=push com deletedMeasurements remove linhas via batchUpdate deleteDimension em ordem decrescente', async () => {
    const captured: {
      deleteBody: {
        requests?: Array<{
          deleteDimension?: {
            range?: { sheetId: number; dimension: string; startIndex: number; endIndex: number };
          };
        }>;
      } | null;
    } = { deleteBody: null };

    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url === 'https://oauth2.googleapis.com/token') {
        return new Response(JSON.stringify({ access_token: 'ya29.test-token', expires_in: 3600 }), {
          status: 200
        });
      }
      if (url.includes('?fields=')) {
        return new Response(
          JSON.stringify({
            properties: { title: 'SmartScale' },
            sheets: [
              { properties: { sheetId: 101, title: 'Medicoes' } },
              { properties: { sheetId: 102, title: 'Perfil' } },
              { properties: { sheetId: 103, title: 'Habitos' } }
            ]
          }),
          { status: 200 }
        );
      }
      if (url.includes('Medicoes!1%3A1')) {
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
      if (url.includes('/values:batchGet')) {
        return new Response(
          JSON.stringify({
            valueRanges: [
              {
                values: [
                  [...MEDICOES_SHEET_HEADERS],
                  ['m-del-1', 'user-1', '2026-12-05T09:00:00.000Z'],
                  ['m-keep', 'user-1', '2026-12-06T09:00:00.000Z'],
                  ['m-del-2', 'user-1', '2026-12-07T09:00:00.000Z']
                ]
              },
              { values: [[...PERFIL_SHEET_HEADERS]] }
            ]
          }),
          { status: 200 }
        );
      }
      if (url.endsWith(`/${SAMPLE_SPREADSHEET_ID}:batchUpdate`)) {
        captured.deleteBody = JSON.parse(String(init?.body ?? '{}'));
        return new Response(JSON.stringify({ replies: [] }), { status: 200 });
      }
      return new Response(JSON.stringify({}), { status: 200 });
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const res = await onRequest({
      request: new Request('https://scale.apenasgabs.dev/api/sheets-sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'push',
          spreadsheetId: SAMPLE_SPREADSHEET_ID,
          measurements: [],
          profiles: [],
          deletedMeasurements: [
            { id: 'm-del-1', user_id: 'user-1', timestamp: '2026-12-05T09:00:00.000Z' },
            { id: 'm-del-2', user_id: 'user-1', timestamp: '2026-12-07T09:00:00.000Z' }
          ]
        })
      }),
      env: makeEnv()
    });

    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      ok: boolean;
      pushedMeasurements: number;
      pushedProfiles: number;
      deletedMeasurements: number;
    };
    expect(body).toEqual({
      ok: true,
      pushedMeasurements: 0,
      pushedProfiles: 0,
      deletedMeasurements: 2
    });
    expect(captured.deleteBody?.requests).toEqual([
      {
        deleteDimension: {
          range: { sheetId: 101, dimension: 'ROWS', startIndex: 3, endIndex: 4 }
        }
      },
      {
        deleteDimension: {
          range: { sheetId: 101, dimension: 'ROWS', startIndex: 1, endIndex: 2 }
        }
      }
    ]);
  });

  it('mapeia 403 do Google Sheets API para mensagem orientando compartilhar como Editor', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url === 'https://oauth2.googleapis.com/token') {
        return new Response(JSON.stringify({ access_token: 'ya29.test-token', expires_in: 3600 }), {
          status: 200
        });
      }
      return new Response(JSON.stringify({ error: { code: 403 } }), { status: 403 });
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const res = await onRequest({
      request: new Request('https://scale.apenasgabs.dev/api/sheets-sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'ping', spreadsheetId: SAMPLE_SPREADSHEET_ID })
      }),
      env: makeEnv()
    });

    expect(res.status).toBe(403);
    const body = (await res.json()) as { ok: boolean; error: string };
    expect(body.ok).toBe(false);
    expect(body.error).toContain('Compartilhe a planilha como Editor');
  });
});
