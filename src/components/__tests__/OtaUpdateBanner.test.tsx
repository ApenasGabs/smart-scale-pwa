import { describe, it, expect, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { OtaUpdateBanner } from '../OtaUpdateBanner';
import { OtaUpdateState } from '../../services/otaUpdater';

const baseState: OtaUpdateState = {
  status: 'idle',
  currentWebVersion: '0.11.0',
  currentNativeVersion: '1.0.0',
  remoteManifest: null,
  downloadedVersion: null,
  errorMessage: null,
  lastCheckedAt: null
};

describe('OtaUpdateBanner', () => {
  it('não renderiza nada quando não há atualização pendente', () => {
    const html = renderToStaticMarkup(
      <OtaUpdateBanner state={{ ...baseState, status: 'up-to-date' }} onApplyUpdate={vi.fn()} />
    );
    expect(html).toBe('');
  });

  it('renderiza banner com link do APK quando nativeVersion muda', () => {
    const html = renderToStaticMarkup(
      <OtaUpdateBanner
        state={{
          ...baseState,
          status: 'native-update-available',
          remoteManifest: {
            webVersion: '0.12.0',
            nativeVersion: '1.1.0',
            bundleUrl: 'https://scale.apenasgabs.dev/web-bundle.zip',
            apkUrl: 'https://github.com/ApenasGabs/smart-scale-pwa/releases/download/v0.12.0/SmartScale-android.apk',
            notes: 'Permissões BLE atualizadas'
          }
        }}
        onApplyUpdate={vi.fn()}
      />
    );
    expect(html).toContain('Nova versão do app disponível (v1.1.0)');
    expect(html).toContain('Baixar APK');
    expect(html).toContain('SmartScale-android.apk');
  });

  it('renderiza banner de atualização pronta quando bundle web foi baixado', () => {
    const html = renderToStaticMarkup(
      <OtaUpdateBanner
        state={{
          ...baseState,
          status: 'ready-to-reload',
          downloadedVersion: '0.12.0'
        }}
        onApplyUpdate={vi.fn()}
      />
    );
    expect(html).toContain('Atualização pronta (v0.12.0)');
    expect(html).toContain('Atualizar agora');
  });
});
