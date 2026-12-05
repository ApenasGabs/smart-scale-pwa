import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  MEDICOES_HEADERS,
  PERFIL_HEADERS,
  createServiceAccountJwt,
  extractSpreadsheetIdFromInput,
  isOriginAllowed,
  resetWorkerCachesForTests,
  rowsToObjects,
  upsertSheetObjects
} from '../../../functions/api/sheets/_shared';
import { onRequestPost as validatePost } from '../../../functions/api/sheets/validate';
import { onRequestPost as syncPost } from '../../../functions/api/sheets/sync';
import { MEDICOES_SHEET_HEADERS, PERFIL_SHEET_HEADERS } from '../appsScriptTemplate';

const arrayBufferToPem = (buffer: ArrayBuffer): string => {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  const b64 = btoa(binary);
  const lines = b64.match(/.{1,64}/g) ?? [];
  return `-----BEGIN PRIVATE KEY-----\n${lines.join('\n')}\n-----END PRIVATE KEY-----`;
};

describe('Cloudflare Sheets Worker (_shared)', () => {
  beforeEach(() => {
    resetWorkerCachesForTests();
    vi.restoreAllMocks();
  });

  it('mantém paridade exata de cabeçalhos com appsScriptTemplate', () => {
    expect([...MEDICOES_HEADERS]).toEqual([...MEDICOES_SHEET_HEADERS]);
    expect([...PERFIL_HEADERS]).toEqual([...PERFIL_SHEET_HEADERS]);
  });

  it('valida origens CORS permitidas e bloqueia domínios externos', () => {
    expect(isOriginAllowed('https://scale.apenasgabs.dev')).toBe(true);
    expect(isOriginAllowed('https://smart-scale-pwa.pages.dev')).toBe(true);
    expect(isOriginAllowed('http://localhost:5173')).toBe(true);
    expect(isOriginAllowed('capacitor://localhost')).toBe(true);
    expect(isOriginAllowed('https://evil.example.com')).toBe(false);
  });

  it('extrai spreadsheetId de URLs válidas e rejeita entradas inválidas', () => {
    const id = '1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms';
    expect(
      extractSpreadsheetIdFromInput(`https://docs.google.com/spreadsheets/d/${id}/edit#gid=0`)
    ).toBe(id);
    expect(extractSpreadsheetIdFromInput(id)).toBe(id);
    expect(extractSpreadsheetIdFromInput('https://evil.com/spreadsheets/d/' + id)).toBeNull();
    expect(extractSpreadsheetIdFromInput('curto')).toBeNull();
  });

  it('assina JWT RS256 válido via Web Crypto API', async () => {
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
    const pem = arrayBufferToPem(pkcs8);

    const jwt = await createServiceAccountJwt(
      'smartscale@project.iam.gserviceaccount.com',
      pem,
      1_700_000_000
    );

    const parts = jwt.split('.');
    expect(parts).toHaveLength(3);
    const payloadJson = JSON.parse(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/')));
    expect(payloadJson.iss).toBe('smartscale@project.iam.gserviceaccount.com');
    expect(payloadJson.scope).toBe('https://www.googleapis.com/auth/spreadsheets');
    expect(payloadJson.exp).toBe(1_700_003_600);
  });

  it('converte linhas da planilha em objetos e faz upsert sem duplicar', async () => {
    const parsed = rowsToObjects([
      ['id', 'user_id', 'timestamp', 'weight_kg'],
      ['rec-1', 'user-1', '2026-12-05T10:00:00.000Z', '78.2']
    ]);
    expect(parsed).toEqual([
      { id: 'rec-1', user_id: 'user-1', timestamp: '2026-12-05T10:00:00.000Z', weight_kg: '78.2' }
    ]);

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            values: [
              ['id', 'user_id', 'timestamp', 'weight_kg'],
              ['rec-1', 'user-1', '2026-12-05T10:00:00.000Z', '78.2']
            ]
          }),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(new Response(JSON.stringify({ totalUpdatedRows: 1 }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ updates: { updatedRows: 1 } }), { status: 200 }));

    const count = await upsertSheetObjects(
      '1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms',
      'Medicoes',
      ['id', 'user_id', 'timestamp', 'weight_kg'],
      [
        { id: 'rec-1', user_id: 'user-1', timestamp: '2026-12-05T10:00:00.000Z', weight_kg: 78.5 },
        { id: 'rec-2', user_id: 'user-1', timestamp: '2026-12-05T11:00:00.000Z', weight_kg: 78.0 }
      ],
      ['id', 'user_id|timestamp'],
      'fake-token',
      fetchMock as unknown as typeof fetch
    );

    expect(count).toBe(2);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('rejeita origem não autorizada e spreadsheetId inválido nos endpoints', async () => {
    const evilReq = new Request('https://scale.apenasgabs.dev/api/sheets/validate', {
      method: 'POST',
      headers: { Origin: 'https://evil.com', 'Content-Type': 'application/json' },
      body: JSON.stringify({ spreadsheetId: '1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms' })
    });
    const evilRes = await validatePost({ request: evilReq, env: {} });
    expect(evilRes.status).toBe(403);

    const badIdReq = new Request('https://scale.apenasgabs.dev/api/sheets/sync', {
      method: 'POST',
      headers: { Origin: 'https://scale.apenasgabs.dev', 'Content-Type': 'application/json' },
      body: JSON.stringify({ spreadsheetUrl: 'https://evil.com/abc' })
    });
    const badIdRes = await syncPost({ request: badIdReq, env: {} });
    expect(badIdRes.status).toBe(400);
  });
});
