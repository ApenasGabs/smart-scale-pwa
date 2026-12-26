import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  APPS_SCRIPT_TEMPLATE_VERSION,
  HABITOS_SHEET_HEADERS,
  MEDICOES_SHEET_HEADERS,
  PERFIL_SHEET_HEADERS,
  buildAppsScriptTemplate
} from '../appsScriptTemplate';
import {
  AppsScriptSyncProvider,
  SYNC_STORAGE_KEYS,
  ServiceAccountSyncProvider,
  SheetsSyncService,
  getDefaultSyncProvider,
  measurementToSheetRow,
  sheetRowToMeasurement,
  validateAppsScriptUrl,
  validateSpreadsheetUrl
} from '../sheetsSync';
import { OKOK_CSV_HEADERS, StorageService } from '../storage';
import { calculateMetrics } from '../bioimpedance';
import { MeasurementRecord, SyncConfig, UserProfile } from '../../types';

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

const VALID_WEB_APP_URL =
  'https://script.google.com/macros/s/AKfycbxTestDeployment123/exec';

const SAMPLE_USER: UserProfile = {
  id: 'user-1',
  name: 'Gabriel',
  gender: 'male',
  heightCm: 178,
  birthDate: '1994-05-10',
  activityLevel: 'moderate',
  targetWeightKg: 75,
  createdAt: '2026-01-01T10:00:00.000Z'
};

const makeRecord = (
  id: string,
  timestamp: string,
  weightKg = 78.4,
  isStabilized = true,
  user = SAMPLE_USER,
  notes?: string
): MeasurementRecord => {
  const date = new Date(timestamp);
  return {
    id,
    userId: user.id,
    timestamp,
    metrics: calculateMetrics(weightKg, 500, user, date),
    isStabilized,
    notes,
    profileSnapshot: {
      age: 32,
      heightCm: user.heightCm,
      gender: user.gender,
      targetWeightKg: user.targetWeightKg
    }
  };
};

describe('appsScriptTemplate', () => {
  it('monta cabeçalhos completos das abas Medicoes, Perfil e Habitos', () => {
    expect(MEDICOES_SHEET_HEADERS.slice(0, 3)).toEqual(['id', 'user_id', 'timestamp']);
    expect(MEDICOES_SHEET_HEADERS.slice(3, 3 + OKOK_CSV_HEADERS.length)).toEqual([
      ...OKOK_CSV_HEADERS
    ]);
    expect(MEDICOES_SHEET_HEADERS[MEDICOES_SHEET_HEADERS.length - 1]).toBe('notes');
    expect(MEDICOES_SHEET_HEADERS).toHaveLength(28);

    expect(PERFIL_SHEET_HEADERS).toEqual([
      'id',
      'name',
      'gender',
      'height_cm',
      'birth_date',
      'activity_level',
      'target_weight_kg',
      'created_at'
    ]);
    expect(HABITOS_SHEET_HEADERS).toContain('habit_type');
  });

  it('gera template versionado escapando com segurança o token opcional', () => {
    const script = buildAppsScriptTemplate({ secretToken: 'segredo-"teste"\n123' });
    expect(script).toContain(APPS_SCRIPT_TEMPLATE_VERSION);
    expect(script).toContain('function doPost(e)');
    expect(script).toContain('function doGet()');
    expect(script).toContain('Medicoes');
    expect(script).toContain('Perfil');
    expect(script).toContain('Habitos');
    expect(script).toContain('const SECRET_TOKEN = "segredo-\\"teste\\"\\n123";');
  });
});

describe('validateAppsScriptUrl', () => {
  it('aceita URLs oficiais do Google Apps Script Web App', () => {
    const res = validateAppsScriptUrl(`  ${VALID_WEB_APP_URL}  `);
    expect(res.valid).toBe(true);
    expect(res.normalizedUrl).toBe(VALID_WEB_APP_URL);
  });

  it('rejeita HTTP, domínios externos, credenciais embutidas e caminhos inválidos', () => {
    expect(validateAppsScriptUrl('').valid).toBe(false);
    expect(
      validateAppsScriptUrl('http://script.google.com/macros/s/AKfycbx123/exec').valid
    ).toBe(false);
    expect(
      validateAppsScriptUrl('https://evil.example.com/macros/s/AKfycbx123/exec').valid
    ).toBe(false);
    expect(
      validateAppsScriptUrl('https://user:pass@script.google.com/macros/s/AKfycbx123/exec').valid
    ).toBe(false);
    expect(
      validateAppsScriptUrl('https://script.google.com/macros/s/AKfycbx123/dev').valid
    ).toBe(false);
    expect(
      validateAppsScriptUrl('https://script.google.com/a/macros/s/AKfycbx123/exec').valid
    ).toBe(false);
  });
});

describe('SheetsSyncService', () => {
  let storage: MemoryStorage;
  let originalFetch: typeof globalThis.fetch;
  let originalNavigator: Navigator | undefined;

  beforeEach(() => {
    storage = new MemoryStorage();
    Object.defineProperty(globalThis, 'localStorage', {
      value: storage,
      configurable: true
    });
    originalFetch = globalThis.fetch;
    originalNavigator = globalThis.navigator;
    Object.defineProperty(globalThis, 'navigator', {
      value: { onLine: true },
      configurable: true
    });
    StorageService.saveUsers([SAMPLE_USER]);
    StorageService.setActiveUserId(SAMPLE_USER.id);
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    Object.defineProperty(globalThis, 'navigator', {
      value: originalNavigator,
      configurable: true
    });
    vi.restoreAllMocks();
  });

  it('nunca enfileira pacotes BLE intermediários (isStabilized === false)', () => {
    const service = new SheetsSyncService();
    const unstable = makeRecord('rec-unstable', '2026-12-05T10:00:00.000Z', 78.1, false);
    const stable = makeRecord('rec-stable', '2026-12-05T10:00:05.000Z', 78.4, true);

    expect(service.enqueueMeasurement(unstable)).toBe(false);
    expect(service.getQueue()).toHaveLength(0);

    expect(service.enqueueMeasurement(stable)).toBe(true);
    // Re-enfileirar mesmo registro atualiza sem duplicar entrada na fila
    expect(service.enqueueMeasurement(stable)).toBe(true);
    expect(service.getQueue()).toHaveLength(1);
    expect(service.getQueue()[0].payloadId).toBe('rec-stable');
  });

  it('serializa e deserializa medições preservando métricas OKOK e notas', () => {
    const rec = makeRecord(
      'rec-ser-1',
      '2026-12-05T08:15:30.000Z',
      81.2,
      true,
      SAMPLE_USER,
      'Jejum matinal'
    );
    const row = measurementToSheetRow(rec);

    expect(row.id).toBe('rec-ser-1');
    expect(row.user_id).toBe('user-1');
    expect(row.weight_kg).toBe(81.2);
    expect(row.impedance_ohms).toBe(500);
    expect(row.notes).toBe('Jejum matinal');

    const restored = sheetRowToMeasurement(row, [SAMPLE_USER], SAMPLE_USER);
    expect(restored).not.toBeNull();
    expect(restored?.id).toBe('rec-ser-1');
    expect(restored?.userId).toBe('user-1');
    expect(restored?.isStabilized).toBe(true);
    expect(restored?.metrics.weightKg).toBe(81.2);
    expect(restored?.metrics.impedanceOhms).toBe(500);
    expect(restored?.notes).toBe('Jejum matinal');
  });

  it('envia requisições POST com text/plain, token no corpo e trata erro/timeout', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          ok: true,
          message: 'Planilha conectada.',
          sheetNames: ['Medicoes', 'Perfil', 'Habitos']
        }),
        { status: 200 }
      )
    );
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const provider = new AppsScriptSyncProvider(5000);
    const cfg: SyncConfig = {
      provider: 'apps_script',
      enabled: true,
      webAppUrl: VALID_WEB_APP_URL,
      secretToken: 'tok-123',
      autoSync: true
    };

    const ping = await provider.testConnection(cfg);
    expect(ping.ok).toBe(true);
    expect(ping.sheetNames).toEqual(['Medicoes', 'Perfil', 'Habitos']);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [calledUrl, init] = fetchMock.mock.calls[0];
    expect(calledUrl).toBe(VALID_WEB_APP_URL);
    expect(init.method).toBe('POST');
    expect(init.headers).toEqual({ 'Content-Type': 'text/plain;charset=utf-8' });
    expect(JSON.parse(String(init.body))).toEqual({ action: 'ping', token: 'tok-123' });

    // Resposta ok: false vira Error descritivo
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ ok: false, error: 'Token inválido.' }), { status: 200 })
    );
    await expect(provider.testConnection(cfg)).rejects.toThrow('Token inválido.');

    // Timeout via AbortError
    fetchMock.mockImplementationOnce((_url: string, opts?: RequestInit) => {
      return new Promise((_resolve, reject) => {
        opts?.signal?.addEventListener('abort', () => {
          const abortErr = new Error('Aborted');
          abortErr.name = 'AbortError';
          reject(abortErr);
        });
      });
    });
    const fastProvider = new AppsScriptSyncProvider(20);
    await expect(fastProvider.testConnection(cfg)).rejects.toThrow('Tempo limite excedido');
  });

  it('mantém fila offline com backoff exponencial em falhas e limpa após sucesso', async () => {
    const fetchMock = vi.fn().mockRejectedValue(new Error('Network down'));
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const service = new SheetsSyncService();
    service.saveConfig({
      provider: 'apps_script',
      enabled: true,
      webAppUrl: VALID_WEB_APP_URL,
      autoSync: true
    });

    const rec = makeRecord('rec-offline-1', '2026-12-05T11:00:00.000Z', 79.5, true);
    StorageService.saveMeasurement(rec);
    service.enqueueMeasurement(rec);

    const t0 = Date.now() + 1_000;
    await expect(service.flushQueue({ force: false, nowMs: t0 })).rejects.toThrow('Network down');

    const queuedAfterFail = service.getQueue();
    expect(queuedAfterFail).toHaveLength(1);
    expect(queuedAfterFail[0].attempts).toBe(1);
    expect(queuedAfterFail[0].lastError).toBe('Network down');
    expect(Date.parse(queuedAfterFail[0].nextRetryAt)).toBe(t0 + 5_000);
    expect(service.getStatus().kind).toBe('error');

    // Antes do backoff vencer, flush sem force não dispara fetch
    const skipped = await service.flushQueue({ force: false, nowMs: t0 + 2_000 });
    expect(skipped.pushedMeasurements).toBe(0);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // Após o backoff vencer, envio bem-sucedido limpa a fila
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ ok: true, pushedMeasurements: 1, pushedProfiles: 0 }), {
        status: 200
      })
    );
    const flushed = await service.flushQueue({ force: false, nowMs: t0 + 6_000 });
    expect(flushed.pushedMeasurements).toBe(1);
    expect(flushed.remainingQueue).toBe(0);
    expect(service.getQueue()).toHaveLength(0);
    expect(localStorage.getItem(SYNC_STORAGE_KEYS.QUEUE)).toBe('[]');
  });

  it('executa sync bidirecional (Push + Pull) com deduplicação determinística por id e (userId, timestamp)', async () => {
    const remoteState = {
      measurements: [
        // Já existe localmente pelo mesmo id
        measurementToSheetRow(makeRecord('rec-local-1', '2026-12-05T07:00:00.000Z', 77.0, true)),
        // Id diferente, mas mesmo (userId, timestamp) de rec-local-2 -> deve deduplicar!
        measurementToSheetRow(
          makeRecord('rec-other-device-id', '2026-12-05T08:00:00.000Z', 77.2, true)
        ),
        // Medição inédita de outro dispositivo -> deve importar!
        measurementToSheetRow(makeRecord('rec-remote-new', '2026-12-04T09:30:00.000Z', 76.5, true))
      ],
      profiles: [
        {
          id: 'user-family-2',
          name: 'Maria',
          gender: 'female',
          height_cm: 165,
          birth_date: '1997-03-20',
          activity_level: 'active',
          target_weight_kg: 60,
          created_at: '2026-12-01T10:00:00.000Z'
        }
      ]
    };

    const pushCalls: Array<{ measurements: unknown[]; profiles: unknown[] }> = [];
    globalThis.fetch = vi.fn(async (_url: string, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body || '{}'));
      if (body.action === 'push') {
        pushCalls.push({ measurements: body.measurements, profiles: body.profiles });
        return new Response(
          JSON.stringify({
            ok: true,
            pushedMeasurements: body.measurements.length,
            pushedProfiles: body.profiles.length
          }),
          { status: 200 }
        );
      }
      if (body.action === 'pull') {
        return new Response(JSON.stringify({ ok: true, ...remoteState }), { status: 200 });
      }
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    }) as unknown as typeof fetch;

    const service = new SheetsSyncService();
    service.saveConfig({
      provider: 'apps_script',
      enabled: true,
      webAppUrl: VALID_WEB_APP_URL,
      autoSync: true
    });

    const local1 = makeRecord('rec-local-1', '2026-12-05T07:00:00.000Z', 77.0, true);
    const local2 = makeRecord('rec-local-2', '2026-12-05T08:00:00.000Z', 77.2, true);
    const localNew = makeRecord('rec-local-new', '2026-12-05T09:00:00.000Z', 77.8, true);
    StorageService.saveMeasurement(local1);
    StorageService.saveMeasurement(local2);
    StorageService.saveMeasurement(localNew);
    service.enqueueMeasurement(localNew);

    const result = await service.syncNow({ force: true });

    expect(result.pulledProfiles).toBe(1);
    expect(result.pulledMeasurements).toBe(1);
    expect(result.skippedDuplicates).toBe(2);
    expect(result.remainingQueue).toBe(0);
    // rec-local-new veio da fila (push 1), e rec-local-2 não estava no remote pelo id/ts?
    // Na verdade rec-local-2 bateu com rec-other-device-id em (userId, timestamp), logo não precisa backfill!
    // Apenas user-1 não estava nos perfis remotos -> backfill enviou user-1.
    expect(pushCalls[0].measurements).toHaveLength(1);
    expect(pushCalls[1].profiles).toHaveLength(1);

    const savedMeasurements = StorageService.getMeasurements();
    expect(savedMeasurements.map((m) => m.id).sort()).toEqual([
      'rec-local-1',
      'rec-local-2',
      'rec-local-new',
      'rec-remote-new'
    ]);

    const savedUsers = StorageService.getUsers();
    expect(savedUsers.map((u) => u.id)).toContain('user-family-2');
    expect(service.getStatus().kind).toBe('synced');
  });

  it('sincroniza automaticamente fila pendente quando evento online é disparado', async () => {
    const listeners = new Map<string, Set<EventListener>>();
    Object.defineProperty(globalThis, 'window', {
      value: {
        addEventListener: (type: string, cb: EventListener) => {
          if (!listeners.has(type)) listeners.set(type, new Set());
          listeners.get(type)?.add(cb);
        },
        removeEventListener: (type: string, cb: EventListener) => {
          listeners.get(type)?.delete(cb);
        }
      },
      configurable: true
    });

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ ok: true, pushedMeasurements: 1, pushedProfiles: 0 }), {
        status: 200
      })
    );
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const service = new SheetsSyncService();
    service.saveConfig({
      provider: 'apps_script',
      enabled: true,
      webAppUrl: VALID_WEB_APP_URL,
      autoSync: true
    });

    const rec = makeRecord('rec-auto-online', '2026-12-05T12:00:00.000Z', 76.9, true);
    StorageService.saveMeasurement(rec);
    service.enqueueMeasurement(rec);

    const onSyncComplete = vi.fn();
    const cleanup = service.initAutoSyncListeners(onSyncComplete);

    listeners.get('online')?.forEach((cb) => cb(new Event('online')));
    await new Promise((resolve) => setTimeout(resolve, 20));

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(service.getQueue()).toHaveLength(0);
    expect(onSyncComplete).toHaveBeenCalledTimes(1);

    cleanup();
  });
});

describe('validateSpreadsheetUrl', () => {
  const SAMPLE_ID = '1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms';

  it('extrai spreadsheetId de URLs normais do Google Sheets', () => {
    const res1 = validateSpreadsheetUrl(
      `  https://docs.google.com/spreadsheets/d/${SAMPLE_ID}/edit#gid=0  `
    );
    expect(res1.valid).toBe(true);
    expect(res1.spreadsheetId).toBe(SAMPLE_ID);
    expect(res1.normalizedUrl).toBe(`https://docs.google.com/spreadsheets/d/${SAMPLE_ID}/edit`);

    const res2 = validateSpreadsheetUrl(
      `https://docs.google.com/spreadsheets/d/${SAMPLE_ID}/edit?usp=sharing`
    );
    expect(res2.valid).toBe(true);
    expect(res2.spreadsheetId).toBe(SAMPLE_ID);

    const res3 = validateSpreadsheetUrl(SAMPLE_ID);
    expect(res3.valid).toBe(true);
    expect(res3.spreadsheetId).toBe(SAMPLE_ID);
  });

  it('rejeita URLs publicadas na web (/d/e/...), domínios externos e credenciais', () => {
    expect(
      validateSpreadsheetUrl(
        'https://docs.google.com/spreadsheets/d/e/2PACX-1vTestPublishedKey123456/pubhtml'
      ).valid
    ).toBe(false);
    expect(validateSpreadsheetUrl('https://evil.example.com/spreadsheets/d/123').valid).toBe(false);
    expect(
      validateSpreadsheetUrl(`https://user:pass@docs.google.com/spreadsheets/d/${SAMPLE_ID}/edit`)
        .valid
    ).toBe(false);
    expect(
      validateSpreadsheetUrl(`http://docs.google.com/spreadsheets/d/${SAMPLE_ID}/edit`).valid
    ).toBe(false);
    expect(validateSpreadsheetUrl('').valid).toBe(false);
  });
});

describe('ServiceAccountSyncProvider & multi-provider routing', () => {
  const SAMPLE_ID = '1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms';

  beforeEach(() => {
    Object.defineProperty(globalThis, 'localStorage', {
      value: new MemoryStorage(),
      configurable: true
    });
    Object.defineProperty(globalThis, 'navigator', {
      value: { onLine: true },
      configurable: true
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('valida isConfigured e envia ping/push/pull para /api/sheets-sync com spreadsheetId', async () => {
    const provider = new ServiceAccountSyncProvider(5_000);
    const config: SyncConfig = {
      provider: 'service_account',
      enabled: true,
      webAppUrl: '',
      spreadsheetUrl: `https://docs.google.com/spreadsheets/d/${SAMPLE_ID}/edit?usp=sharing`,
      spreadsheetId: SAMPLE_ID,
      autoSync: true
    };
    expect(provider.isConfigured(config)).toBe(true);
    expect(provider.isConfigured({ ...config, enabled: false })).toBe(false);

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            ok: true,
            message: 'Planilha conectada e abas verificadas.',
            sheetNames: ['Medicoes', 'Perfil', 'Habitos']
          }),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            ok: true,
            pushedMeasurements: 1,
            pushedProfiles: 1
          }),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            ok: true,
            measurements: [{ id: 'm-1', weight_kg: 78.5 }],
            profiles: [{ id: 'user-1', name: 'Gabriel' }]
          }),
          { status: 200 }
        )
      );
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const ping = await provider.testConnection(config);
    expect(ping.ok).toBe(true);
    expect(ping.sheetNames).toEqual(['Medicoes', 'Perfil', 'Habitos']);

    const push = await provider.push(config, {
      measurements: [measurementToSheetRow(makeRecord('m-1', '2026-12-05T10:00:00.000Z'))],
      profiles: [{ id: 'user-1', name: 'Gabriel' }]
    });
    expect(push.pushedMeasurements).toBe(1);

    const pull = await provider.pull(config);
    expect(pull.measurements).toHaveLength(1);
    expect(pull.profiles).toHaveLength(1);

    const firstCallInit = fetchMock.mock.calls[0]?.[1] as RequestInit;
    expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/sheets-sync');
    expect(JSON.parse(String(firstCallInit.body))).toEqual({
      action: 'ping',
      spreadsheetId: SAMPLE_ID
    });
  });

  it('SheetsSyncService roteia automaticamente entre service_account e apps_script', async () => {
    const fetchMock = vi.fn().mockImplementation(() =>
      Promise.resolve(
        new Response(
          JSON.stringify({
            ok: true,
            measurements: [],
            profiles: [],
            pushedMeasurements: 1,
            pushedProfiles: 1
          }),
          { status: 200 }
        )
      )
    );
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const service = new SheetsSyncService();
    StorageService.saveUsers([SAMPLE_USER]);
    StorageService.setActiveUserId(SAMPLE_USER.id);
    const rec = makeRecord('rec-sa-1', '2026-12-05T10:00:00.000Z', 77.2, true);
    StorageService.saveMeasurement(rec);

    service.saveConfig({
      provider: 'service_account',
      enabled: true,
      webAppUrl: '',
      spreadsheetUrl: `https://docs.google.com/spreadsheets/d/${SAMPLE_ID}/edit`,
      autoSync: true
    });
    expect(service.getConfig().spreadsheetId).toBe(SAMPLE_ID);

    const res = await service.syncNow({ force: true });
    expect(res.pushedMeasurements).toBe(1);
    expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/sheets-sync');
  });

  it('resolve getDefaultSyncProvider e fallbacks de getConfig conforme VITE_GOOGLE_CLIENT_ID', () => {
    const service = new SheetsSyncService();

    try {
      vi.stubEnv('VITE_GOOGLE_CLIENT_ID', '');
      expect(getDefaultSyncProvider()).toBe('service_account');
      expect(service.getConfig().provider).toBe('service_account');

      vi.stubEnv('VITE_GOOGLE_CLIENT_ID', '123456-test.apps.googleusercontent.com');
      expect(getDefaultSyncProvider()).toBe('google_oauth');

      // Sem config salva no localStorage
      localStorage.removeItem(SYNC_STORAGE_KEYS.CONFIG);
      expect(service.getConfig().provider).toBe('google_oauth');

      // Config salva sem provider e sem webAppUrl
      localStorage.setItem(
        SYNC_STORAGE_KEYS.CONFIG,
        JSON.stringify({ enabled: false, webAppUrl: '', autoSync: true })
      );
      expect(service.getConfig().provider).toBe('google_oauth');

      // JSON corrompido no localStorage
      localStorage.setItem(SYNC_STORAGE_KEYS.CONFIG, '{json-invalido');
      expect(service.getConfig().provider).toBe('google_oauth');
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it('enfileira exclusão de medição, substitui upsert pendente e envia deletedMeasurements no sync manual', async () => {
    const pushCalls: Array<{
      measurements: unknown[];
      profiles: unknown[];
      deletedMeasurements?: Array<{ id: string; user_id?: string; timestamp?: string }>;
    }> = [];

    const mockProvider = {
      id: 'apps_script' as const,
      name: 'Mock Provider',
      isConfigured: (cfg: { enabled: boolean }) => cfg.enabled,
      testConnection: vi.fn().mockResolvedValue({ ok: true, message: 'ok' }),
      push: vi.fn().mockImplementation(async (_cfg, payload) => {
        pushCalls.push(payload);
        return {
          pushedMeasurements: payload.measurements.length,
          pushedProfiles: payload.profiles.length,
          deletedMeasurements: payload.deletedMeasurements?.length ?? 0
        };
      }),
      pull: vi.fn().mockResolvedValue({ measurements: [], profiles: [] })
    };

    const service = new SheetsSyncService(mockProvider);
    StorageService.saveUsers([SAMPLE_USER]);
    StorageService.setActiveUserId(SAMPLE_USER.id);
    service.saveConfig({
      provider: 'apps_script',
      enabled: true,
      webAppUrl: 'https://script.google.com/macros/s/AKfycbxTest123/exec',
      autoSync: false
    });

    const rec = makeRecord('rec-del-1', '2026-12-10T08:00:00.000Z', 78.4, true);
    StorageService.saveMeasurement(rec);
    service.enqueueMeasurement(rec);
    expect(service.getQueue()).toHaveLength(1);
    expect(service.getQueue()[0].action).toBe('upsert');

    // Exclui localmente e enfileira exclusão (com autoSync desligado não dispara rede ainda)
    StorageService.deleteMeasurement(rec.id);
    await service.enqueueAndSyncMeasurementDeletion(rec);

    expect(service.getQueue()).toHaveLength(1);
    expect(service.getQueue()[0].action).toBe('delete');
    expect(service.getQueue()[0].payloadId).toBe('rec-del-1');
    expect(pushCalls).toHaveLength(0);

    // Ao clicar em Sincronizar (syncNow), envia deletedMeasurements e esvazia a fila
    const summary = await service.syncNow({ force: true });
    expect(summary.deletedMeasurements).toBe(1);
    expect(summary.remainingQueue).toBe(0);
    expect(pushCalls[0].deletedMeasurements).toEqual([
      { id: 'rec-del-1', user_id: SAMPLE_USER.id, timestamp: '2026-12-10T08:00:00.000Z' }
    ]);
    expect(service.getQueue()).toHaveLength(0);
  });

  it('dispara sincronização da exclusão automaticamente quando autoSync está habilitado e online', async () => {
    const pushMock = vi.fn().mockResolvedValue({
      pushedMeasurements: 0,
      pushedProfiles: 0,
      deletedMeasurements: 1
    });
    const mockProvider = {
      id: 'apps_script' as const,
      name: 'Mock Provider',
      isConfigured: (cfg: { enabled: boolean }) => cfg.enabled,
      testConnection: vi.fn().mockResolvedValue({ ok: true, message: 'ok' }),
      push: pushMock,
      pull: vi.fn().mockResolvedValue({ measurements: [], profiles: [] })
    };

    const service = new SheetsSyncService(mockProvider);
    StorageService.saveUsers([SAMPLE_USER]);
    StorageService.setActiveUserId(SAMPLE_USER.id);
    service.saveConfig({
      provider: 'apps_script',
      enabled: true,
      webAppUrl: 'https://script.google.com/macros/s/AKfycbxTest123/exec',
      autoSync: true
    });

    const rec = makeRecord('rec-del-auto', '2026-12-11T09:00:00.000Z', 77.9, true);
    await service.enqueueAndSyncMeasurementDeletion(rec);

    expect(pushMock).toHaveBeenCalledTimes(1);
    expect(pushMock.mock.calls[0][1].deletedMeasurements).toEqual([
      { id: 'rec-del-auto', user_id: SAMPLE_USER.id, timestamp: '2026-12-11T09:00:00.000Z' }
    ]);
    expect(service.getQueue()).toHaveLength(0);
  });

  it('não ressuscita no pull medições cuja exclusão ainda esteja pendente na fila', async () => {
    const rec = makeRecord('rec-pending-del', '2026-12-12T07:30:00.000Z', 76.5, true);
    const remoteRow = measurementToSheetRow(rec);

    const mockProvider = {
      id: 'apps_script' as const,
      name: 'Mock Provider',
      isConfigured: (cfg: { enabled: boolean }) => cfg.enabled,
      testConnection: vi.fn().mockResolvedValue({ ok: true, message: 'ok' }),
      push: vi.fn().mockResolvedValue({
        pushedMeasurements: 0,
        pushedProfiles: 0,
        deletedMeasurements: 0
      }),
      pull: vi.fn().mockResolvedValue({
        measurements: [remoteRow],
        profiles: []
      })
    };

    const service = new SheetsSyncService(mockProvider);
    StorageService.saveUsers([SAMPLE_USER]);
    StorageService.setActiveUserId(SAMPLE_USER.id);
    service.saveConfig({
      provider: 'apps_script',
      enabled: true,
      webAppUrl: 'https://script.google.com/macros/s/AKfycbxTest123/exec',
      autoSync: true
    });

    // Item de delete com nextRetryAt no futuro e force=false para simular pendência retida
    localStorage.setItem(
      SYNC_STORAGE_KEYS.QUEUE,
      JSON.stringify([
        {
          id: 'q-measurement-rec-pending-del',
          entityType: 'measurement',
          action: 'delete',
          payloadId: 'rec-pending-del',
          userId: SAMPLE_USER.id,
          timestamp: '2026-12-12T07:30:00.000Z',
          enqueuedAt: new Date().toISOString(),
          attempts: 1,
          nextRetryAt: new Date(Date.now() + 600_000).toISOString()
        }
      ])
    );

    const res = await service.syncNow({ force: false });
    expect(res.pulledMeasurements).toBe(0);
    expect(StorageService.getMeasurements(SAMPLE_USER.id)).toHaveLength(0);
  });

  it('template Apps Script gerado inclui suporte a deleteRows_ e body.deletedMeasurements', () => {
    const script = buildAppsScriptTemplate({ secretToken: 'tok-1' });
    expect(script).toContain('deleteRows_');
    expect(script).toContain('body.deletedMeasurements');
    expect(script).toContain('sheet.deleteRow(rowNum)');
  });

  it('serializa chamadas concorrentes de flushQueue para não executar dois push simultâneos', async () => {
    let activePushes = 0;
    let maxConcurrentPushes = 0;
    const deletedBatches: string[][] = [];

    const mockProvider = {
      id: 'apps_script' as const,
      name: 'Mock Provider',
      isConfigured: (cfg: { enabled: boolean }) => cfg.enabled,
      testConnection: vi.fn().mockResolvedValue({ ok: true, message: 'ok' }),
      push: vi.fn().mockImplementation(async (_cfg, payload) => {
        activePushes++;
        maxConcurrentPushes = Math.max(maxConcurrentPushes, activePushes);
        deletedBatches.push(
          (payload.deletedMeasurements ?? []).map((d: { id: string }) => d.id)
        );
        await new Promise((resolve) => setTimeout(resolve, 25));
        activePushes--;
        return {
          pushedMeasurements: payload.measurements.length,
          pushedProfiles: payload.profiles.length,
          deletedMeasurements: payload.deletedMeasurements?.length ?? 0
        };
      }),
      pull: vi.fn().mockResolvedValue({ measurements: [], profiles: [] })
    };

    const service = new SheetsSyncService(mockProvider);
    StorageService.saveUsers([SAMPLE_USER]);
    StorageService.setActiveUserId(SAMPLE_USER.id);
    service.saveConfig({
      provider: 'apps_script',
      enabled: true,
      webAppUrl: 'https://script.google.com/macros/s/AKfycbxTest123/exec',
      autoSync: true
    });

    const r1 = makeRecord('rec-race-1', '2026-12-13T08:00:00.000Z', 78.1, true);
    const r2 = makeRecord('rec-race-2', '2026-12-13T08:05:00.000Z', 78.0, true);

    await Promise.all([
      service.enqueueAndSyncMeasurementDeletion(r1),
      service.enqueueAndSyncMeasurementDeletion(r2)
    ]);

    expect(maxConcurrentPushes).toBe(1);
    expect(deletedBatches.flat().sort()).toEqual(['rec-race-1', 'rec-race-2']);
    expect(service.getQueue()).toHaveLength(0);
  });

  it('não descarta exclusão enfileirada enquanto um upsert do mesmo id está em voo', async () => {
    let releaseFirstPush!: () => void;
    let notifyFirstStarted!: () => void;
    const startedPromise = new Promise<void>((resolve) => {
      notifyFirstStarted = resolve;
    });

    const pushMock = vi
      .fn()
      .mockImplementationOnce(async (_cfg, payload) => {
        notifyFirstStarted();
        await new Promise<void>((resolve) => {
          releaseFirstPush = resolve;
        });
        return {
          pushedMeasurements: payload.measurements.length,
          pushedProfiles: payload.profiles.length,
          deletedMeasurements: 0
        };
      })
      .mockImplementationOnce(async (_cfg, payload) => ({
        pushedMeasurements: payload.measurements.length,
        pushedProfiles: payload.profiles.length,
        deletedMeasurements: payload.deletedMeasurements?.length ?? 0
      }));

    const mockProvider = {
      id: 'apps_script' as const,
      name: 'Mock Provider',
      isConfigured: (cfg: { enabled: boolean }) => cfg.enabled,
      testConnection: vi.fn().mockResolvedValue({ ok: true, message: 'ok' }),
      push: pushMock,
      pull: vi.fn().mockResolvedValue({ measurements: [], profiles: [] })
    };

    const service = new SheetsSyncService(mockProvider);
    StorageService.saveUsers([SAMPLE_USER]);
    StorageService.setActiveUserId(SAMPLE_USER.id);
    service.saveConfig({
      provider: 'apps_script',
      enabled: true,
      webAppUrl: 'https://script.google.com/macros/s/AKfycbxTest123/exec',
      autoSync: true
    });

    const rec = makeRecord('rec-inflight-1', '2026-12-14T08:00:00.000Z', 77.5, true);
    StorageService.saveMeasurement(rec);

    // Inicia upsert em voo
    const upsertPromise = service.enqueueAndSyncMeasurement(rec);
    await startedPromise;

    // Enquanto o upsert está em voo, usuário exclui o mesmo registro (com autoSync desligado para inspecionar a fila primeiro)
    StorageService.deleteMeasurement(rec.id);
    service.enqueueMeasurementDeletion(rec);

    // Libera o upsert em voo
    releaseFirstPush();
    await upsertPromise;

    // O item de delete NÃO pode ter sido descartado pela limpeza do upsert!
    expect(service.getQueue()).toHaveLength(1);
    expect(service.getQueue()[0].action).toBe('delete');
    expect(service.getQueue()[0].payloadId).toBe('rec-inflight-1');

    // No próximo flush, o delete é enviado normalmente
    const res = await service.flushQueue({ force: true });
    expect(res.deletedMeasurements).toBe(1);
    expect(service.getQueue()).toHaveLength(0);
  });
});
