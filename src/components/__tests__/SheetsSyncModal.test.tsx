import { describe, it, expect, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { SheetsSyncModal } from '../SheetsSyncModal';
import { SyncStatus } from '../../types';

describe('SheetsSyncModal', () => {
  beforeEach(() => {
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

    expect(html).toContain('Planilha Padrão (Simples)');
    expect(html).toContain('Google OAuth (1 Clique)');
    expect(html).toContain('Apps Script (Avançado)');
    expect(html).toContain('Abrir Planilha Padrão');
    expect(html).toContain('Copiar e-mail de serviço');
    expect(html).toContain('id="spreadsheet-url"');
    expect(html).toContain('https://docs.google.com/spreadsheets/d/.../edit');
  });

  it('renderiza o fluxo Google OAuth (drive.file) com botão Conectar Google Sheets (OAuth) quando selecionado', () => {
    localStorage.setItem(
      'smart_scale_sync_config',
      JSON.stringify({
        provider: 'google_oauth',
        enabled: false,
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
});
