import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { SheetsSyncModal } from '../SheetsSyncModal';
import { SyncStatus } from '../../types';

describe('SheetsSyncModal', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_GOOGLE_CLIENT_ID', '');
    const store = new Map<string, string>();
    Object.defineProperty(globalThis, 'localStorage', {
      value: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => store.set(k, String(v)),
        removeItem: (k: string) => store.delete(k),
        clear: () => store.clear()
      },
      configurable: true
    });
  });

  it('renderiza o fluxo simplificado (Opção A) com Planilha Padrão, copiar e-mail de serviço e campo de URL', () => {
    const status: SyncStatus = { kind: 'unconfigured', pendingCount: 0 };
    const html = renderToStaticMarkup(
      <SheetsSyncModal
        isOpen={true}
        status={status}
        onClose={() => {}}
        onSyncDataChanged={() => {}}
      />
    );

    expect(html).toContain('Google Sheets (OAuth)');
    expect(html).toContain('Planilha Padrão (Simples)');
    expect(html).toContain('Apps Script (Avançado)');
    expect(html).toContain('Abrir Planilha Padrão');
    expect(html).toContain('Copiar e-mail de serviço');
    expect(html).toContain('id="spreadsheet-url"');
    expect(html).toContain('https://docs.google.com/spreadsheets/d/.../edit');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('prioriza Google OAuth como provedor padrão quando VITE_GOOGLE_CLIENT_ID está configurado', () => {
    vi.stubEnv('VITE_GOOGLE_CLIENT_ID', '123456-test.apps.googleusercontent.com');
    const status: SyncStatus = { kind: 'unconfigured', pendingCount: 0 };
    const html = renderToStaticMarkup(
      <SheetsSyncModal
        isOpen={true}
        status={status}
        onClose={() => {}}
        onSyncDataChanged={() => {}}
      />
    );

    expect(html).toContain('Conectar Google Sheets (OAuth)');
    expect(html).not.toContain('não configurada neste ambiente');
    expect(html).not.toContain('VITE_GOOGLE_CLIENT_ID');
  });

  it('renderiza o botão Conectar Google Sheets (OAuth) quando o provedor OAuth está ativo', () => {
    localStorage.setItem(
      'smart_scale_sync_config',
      JSON.stringify({
        provider: 'google_oauth',
        enabled: true,
        webAppUrl: '',
        autoSync: true
      })
    );
    const status: SyncStatus = { kind: 'unconfigured', pendingCount: 0 };
    const html = renderToStaticMarkup(
      <SheetsSyncModal
        isOpen={true}
        status={status}
        onClose={() => {}}
        onSyncDataChanged={() => {}}
      />
    );

    expect(html).toContain('Conectar Google Sheets (OAuth)');
    expect(html).toContain('drive.file');
    expect(html).toContain('SmartScale - Histórico');
  });

  it('renderiza a tela Google Sheets com switches de opções e ação de desconexão quando conectado', () => {
    localStorage.setItem(
      'smart_scale_sync_config',
      JSON.stringify({
        provider: 'service_account',
        enabled: true,
        spreadsheetUrl: 'https://docs.google.com/spreadsheets/d/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms/edit',
        spreadsheetId: '1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms',
        webAppUrl: '',
        autoSync: true
      })
    );

    const status: SyncStatus = {
      kind: 'synced',
      pendingCount: 0,
      lastSyncAt: new Date().toISOString()
    };

    const html = renderToStaticMarkup(
      <SheetsSyncModal
        isOpen={true}
        status={status}
        userName="Marina"
        recordsCount={142}
        onClose={() => {}}
        onSyncDataChanged={() => {}}
      />
    );

    expect(html).toContain('Google Sheets');
    expect(html).toContain('data-testid="sheets-back-button"');
    expect(html).toContain('bg-surface glass-surface border border-border');
    expect(html).toContain('Cópia automática das pesagens');
    expect(html).toContain('Conectado');
    expect(html).toContain('SmartScale — Marina');
    expect(html).toContain('142 linhas');
    expect(html).toContain('Abrir planilha');
    expect(html).toContain('Sincronizar agora');
    expect(html).toContain('Opções');
    expect(html).toContain('Sincronizar a cada pesagem');
    expect(html).toContain('Incluir as 22 métricas');
    expect(html).toContain('Incluir pesagens dos pets');
    expect(html).toContain('Desconectar conta Google');
  });
});
