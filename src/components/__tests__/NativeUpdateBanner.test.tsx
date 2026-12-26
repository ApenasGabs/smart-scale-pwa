import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { NativeUpdateBanner } from '../NativeUpdateBanner';
import { OtaCheckResult } from '../../services/otaUpdater';

const baseCurrent = {
  isNative: true,
  webVersion: '0.11.0',
  nativeVersion: '1.0',
  bundleId: 'builtin'
};

describe('NativeUpdateBanner', () => {
  it('não renderiza quando não há atualização nativa pendente', () => {
    expect(renderToStaticMarkup(<NativeUpdateBanner otaResult={null} />)).toBe('');

    const upToDate: OtaCheckResult = {
      status: 'up-to-date',
      current: baseCurrent
    };
    expect(renderToStaticMarkup(<NativeUpdateBanner otaResult={upToDate} />)).toBe('');
  });

  it('renderiza banner com link do APK quando nativeVersion mudar', () => {
    const nativeRequired: OtaCheckResult = {
      status: 'native-update-required',
      current: baseCurrent,
      apkUrl: 'https://github.com/ApenasGabs/smart-scale-pwa/releases/latest/download/SmartScale-android.apk',
      remote: {
        webVersion: '0.13.0',
        nativeVersion: '1.1',
        bundleUrl: 'https://scale.apenasgabs.dev/web-bundle.zip',
        apkUrl: 'https://github.com/ApenasGabs/smart-scale-pwa/releases/latest/download/SmartScale-android.apk'
      }
    };

    const html = renderToStaticMarkup(<NativeUpdateBanner otaResult={nativeRequired} />);
    expect(html).toContain('Nova versão do APK disponível (v1.1)');
    expect(html).toContain('bg-surface glass-surface');
    expect(html).toContain('bg-brand');
    expect(html).toContain('text-on-brand');
    expect(html).toContain('Baixar APK');
    expect(html).toContain(
      'https://github.com/ApenasGabs/smart-scale-pwa/releases/latest/download/SmartScale-android.apk'
    );
  });
});
