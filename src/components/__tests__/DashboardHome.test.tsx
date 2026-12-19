import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { calculateMetrics } from '../../services/bioimpedance';
import { MeasurementRecord, UserProfile } from '../../types';
import { DashboardHome } from '../DashboardHome';
import { TrendChartModal } from '../TrendChartModal';
import { BottomNav } from '../BottomNav';
import { QuickActionSheet } from '../QuickActionSheet';
import { ManualWeightModal } from '../ManualWeightModal';

const user: UserProfile = {
  id: 'u-home',
  name: 'Gabriel',
  gender: 'male',
  heightCm: 186,
  birthDate: '1995-05-10',
  activityLevel: 'moderate',
  targetWeightKg: 75,
  createdAt: '2026-01-01T00:00:00.000Z'
};

const now = new Date();
const prevDate = new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000);

const records: MeasurementRecord[] = [
  {
    id: 'rec-latest',
    userId: user.id,
    timestamp: now.toISOString(),
    isStabilized: true,
    metrics: calculateMetrics(78.2, 500, user, now),
    profileSnapshot: { age: 31, heightCm: 186, gender: 'male', targetWeightKg: 75 }
  },
  {
    id: 'rec-prev',
    userId: user.id,
    timestamp: prevDate.toISOString(),
    isStabilized: true,
    metrics: calculateMetrics(79.0, 505, user, prevDate),
    profileSnapshot: { age: 31, heightCm: 186, gender: 'male', targetWeightKg: 75 }
  }
];

const noop = () => {};

describe('DashboardHome e componentes da Fase 3.1', () => {
  it('renderiza card principal, barra segmentada, comparativos, sparkline e CTA Comece a pesar', () => {
    const html = renderToStaticMarkup(
      <DashboardHome
        user={user}
        records={records}
        habitLogs={[]}
        privacyMode={false}
        status="disconnected"
        reading={{ weightKg: 0, isStabilized: false }}
        metrics={records[0].metrics}
        isPassiveScanSupported={false}
        errorMessage={null}
        diagnosticPackets={[]}
        onTogglePrivacy={noop}
        onOpenHistory={noop}
        onSelectRecord={noop}
        onOpenTrendChart={noop}
        onStartPassiveScan={noop}
        onConnectGatt={noop}
        onDisconnect={noop}
        onSimulate={noop}
        onClearDiagnostics={noop}
      />
    );

    expect(html).toContain('78.2 kg');
    expect(html).toContain('História');
    expect(html).toContain('data-testid="privacy-toggle"');
    expect(html).toContain('data-testid="segmented-classification-bar"');
    expect(html).toContain('Comparado com a última vez');
    expect(html).toContain('-0.8 kg');
    expect(html).toContain('Melhor em 30 dias');
    expect(html).toContain('Comece a pesar');
    expect(html).toContain('chrome://flags/#enable-experimental-web-platform-features');
    expect(html).toContain('https://github.com/ApenasGabs/smart-scale-pwa/releases/latest');
    expect(html).toContain('Tendência de Peso');
    expect(html).toContain('Inspetor de Pacotes BLE ao vivo');
  });

  it('oculta valores de peso com ***.** kg quando privacyMode está ativo', () => {
    const html = renderToStaticMarkup(
      <DashboardHome
        user={user}
        records={records}
        habitLogs={[]}
        privacyMode={true}
        status="disconnected"
        reading={{ weightKg: 0, isStabilized: false }}
        metrics={null}
        isPassiveScanSupported={true}
        errorMessage={null}
        diagnosticPackets={[]}
        onTogglePrivacy={noop}
        onOpenHistory={noop}
        onSelectRecord={noop}
        onOpenTrendChart={noop}
        onStartPassiveScan={noop}
        onConnectGatt={noop}
        onDisconnect={noop}
        onSimulate={noop}
        onClearDiagnostics={noop}
      />
    );

    expect(html).toContain('***.** kg');
    expect(html).not.toContain('78.2 kg');
  });

  it('renderiza TrendChartModal, BottomNav, QuickActionSheet e ManualWeightModal', () => {
    const chartHtml = renderToStaticMarkup(
      <TrendChartModal isOpen={true} records={records} privacyMode={false} onClose={noop} />
    );
    expect(chartHtml).toContain('Evolução Temporal');
    expect(chartHtml).toContain('Gordura %');
    expect(chartHtml).toContain('Massa Muscular');
    expect(chartHtml).toContain('7d');
    expect(chartHtml).toContain('30d');
    expect(chartHtml).toContain('90d');
    expect(chartHtml).toContain('Tudo');

    const navHtml = renderToStaticMarkup(
      <BottomNav
        activeSection="home"
        onSelectHome={noop}
        onOpenHistory={noop}
        onOpenReport={noop}
        onOpenProfile={noop}
      />
    );
    expect(navHtml).toContain('Início');
    expect(navHtml).toContain('Histórico');
    expect(navHtml).toContain('Relatório');
    expect(navHtml).toContain('Perfil');
    expect(navHtml).toContain('min-h-[44px]');
    expect(navHtml).toContain('text-xs');

    const sheetHtml = renderToStaticMarkup(
      <QuickActionSheet
        isOpen={true}
        onClose={noop}
        onWeighNow={noop}
        onManualWeight={noop}
        onLogHabit={noop}
      />
    );
    expect(sheetHtml).toContain('Pesar agora');
    expect(sheetHtml).toContain('Registro manual de peso');
    expect(sheetHtml).toContain('Registrar água');
    expect(sheetHtml).toContain('Cintura');
    expect(sheetHtml).toContain('Calorias');

    const manualHtml = renderToStaticMarkup(
      <ManualWeightModal
        isOpen={true}
        user={user}
        defaultWeightKg={78.2}
        onClose={noop}
        onSaveRecord={noop}
      />
    );
    expect(manualHtml).toContain('Registro Manual de Peso');
    expect(manualHtml).toContain('78.2');
  });
});
