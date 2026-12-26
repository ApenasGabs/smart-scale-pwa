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
  it('renderiza resumo principal, faixa de IMC, 3 métricas-chave, card Últimos 3 meses, aviso dispensável e CTA único Pesar agora', () => {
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

    expect(html).toContain('78,2');
    expect(html).toContain('kg');
    expect(html).toContain('data-testid="segmented-classification-bar"');
    expect(html).toContain('IMC');
    expect(html).toContain('Gordura');
    expect(html).toContain('Músculo');
    expect(html).toContain('data-testid="home-metric-status-bmi"');
    expect(html).toContain('data-testid="home-metric-status-fat"');
    expect(html).toContain('data-testid="home-metric-status-muscle"');
    expect(html).toContain('w-2 h-2 rounded-full shrink-0');
    expect(html).toContain('Ver as 22 métricas da medição');
    expect(html).toContain('text-brand dark:text-text-primary');
    expect(html).toContain('-0,8 kg');
    expect(html).toContain('Últimos 3 meses');
    expect(html).toContain('glass-surface');
    expect(html).not.toContain('text-[11px]');
    expect(html).toContain('data-testid="bottom-bar"');
    expect(html).toContain('data-testid="passive-scan-notice"');
    expect(html).toContain('O navegador não encontrou sua balança');
    expect(html).toContain('Agora não');
    expect(html).toContain('Pesar agora');
    expect(html).toContain('data-testid="cta-more-actions"');
    expect(html).not.toContain('Parear GATT');
    expect(html).not.toContain('Simular pesagem');
    expect(html).not.toContain('Inspetor de Pacotes BLE ao vivo');
    expect(html).not.toContain('➔');
    expect(html).not.toMatch(/#[0-9a-fA-F]{3,8}/);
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

    expect(html).toContain('***');
    expect(html).not.toContain('78.2');

    const lbHtml = renderToStaticMarkup(
      <DashboardHome
        user={user}
        records={records}
        habitLogs={[]}
        privacyMode={false}
        weightUnit="lb"
        defaultChartPeriod="1y"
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
    expect(lbHtml).toContain('Último 1 ano');
    // Delta de -0.8 kg convertido uma única vez para lb = -1.8 lb (nunca -3.9 lb)
    expect(lbHtml).toContain('-1,8 lb');
    expect(lbHtml).not.toContain('-3,9 lb');
  });

  it('renderiza TrendChartModal, BottomNav, QuickActionSheet e ManualWeightModal', () => {
    const chartHtml = renderToStaticMarkup(
      <TrendChartModal isOpen={true} records={records} privacyMode={false} onClose={noop} />
    );
    expect(chartHtml).toContain('Tendência — 3 meses');
    expect(chartHtml).toContain('Gordura %');
    expect(chartHtml).toContain('Massa Muscular');
    expect(chartHtml).toContain('7d');
    expect(chartHtml).toContain('30d');
    expect(chartHtml).toContain('3 meses');
    expect(chartHtml).toContain('1 ano');
    expect(chartHtml).toContain('Tudo');
    expect(chartHtml).toContain('Data');

    const chart1yHtml = renderToStaticMarkup(
      <TrendChartModal
        isOpen={true}
        records={records}
        privacyMode={false}
        defaultPeriod="1y"
        onClose={noop}
      />
    );
    expect(chart1yHtml).toContain('Tendência — 1 ano');
    expect(chartHtml).toContain('bg-surface glass-surface');
    expect(chartHtml).toContain('bg-scrim/50 dark:bg-scrim/65');
    expect(chartHtml).not.toContain('backdrop-blur-sm');
    expect(chartHtml).toContain('max-h-[90dvh]');
    expect(chartHtml).toContain('min-h-[44px] min-w-[44px]');
    expect(chartHtml).toContain('min-h-[44px] py-2 px-3');
    expect(chartHtml).not.toContain('bg-slate-900');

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
        onManualWeight={noop}
        onWeighPet={noop}
        onImportOkok={noop}
      />
    );
    expect(sheetHtml).toContain('Outras formas de registrar');
    expect(sheetHtml).toContain('Digitar peso');
    expect(sheetHtml).toContain('Pesar um pet');
    expect(sheetHtml).toContain('Importar planilha OKOK');
    expect(sheetHtml).toContain('Fechar');
    expect(sheetHtml).toContain('bg-scrim/55 dark:bg-scrim/65');
    expect(sheetHtml).not.toContain('glass-surface');
    expect(sheetHtml).not.toContain('backdrop-blur');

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

    // Empty state (-- kg) usa tipografia suave e legenda da régua não trunca Sobrepeso/Obesidade
    const emptyHtml = renderToStaticMarkup(
      <DashboardHome
        user={user}
        records={[]}
        habitLogs={[]}
        privacyMode={false}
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
    expect(emptyHtml).toContain('font-sans font-light text-6xl');
    expect(emptyHtml).toContain('whitespace-nowrap');
    expect(emptyHtml).toContain('Sobrepeso');
    expect(emptyHtml).toContain('Obesidade');
  });
});
