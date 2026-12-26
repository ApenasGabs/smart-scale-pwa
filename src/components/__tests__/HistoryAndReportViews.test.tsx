import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { calculateMetrics } from '../../services/bioimpedance';
import { MeasurementRecord, UserProfile } from '../../types';
import { HistoryView } from '../HistoryView';
import { ReportView } from '../ReportView';

const user: UserProfile = {
  id: 'u-hist-rep',
  name: 'Marina',
  gender: 'female',
  heightCm: 168,
  birthDate: '1993-04-12',
  activityLevel: 'moderate',
  targetWeightKg: 65,
  createdAt: '2026-01-01T00:00:00.000Z'
};

const now = new Date();
const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
const threeDaysAgo = new Date(now.getTime() - 3 * 24 * 60 * 60 * 1000);

const recLatest: MeasurementRecord = {
  id: 'rec-1',
  userId: user.id,
  timestamp: now.toISOString(),
  isStabilized: true,
  metrics: calculateMetrics(67.1, 510, user, now)
};

const recPrev: MeasurementRecord = {
  id: 'rec-2',
  userId: user.id,
  timestamp: oneDayAgo.toISOString(),
  isStabilized: true,
  metrics: calculateMetrics(67.5, 515, user, oneDayAgo)
};

const recManual: MeasurementRecord = {
  id: 'rec-3',
  userId: user.id,
  timestamp: threeDaysAgo.toISOString(),
  isStabilized: true,
  metrics: calculateMetrics(67.8, 0, user, threeDaysAgo)
};

const noop = () => {};

describe('HistoryView e ReportView', () => {
  it('renderiza Histórico com filtros de período, card de resumo e lista sem cards por linha', () => {
    const html = renderToStaticMarkup(
      <HistoryView
        records={[recLatest, recPrev, recManual]}
        weightUnit="kg"
        onSelectRecord={noop}
      />
    );

    expect(html).toContain('Histórico');
    expect(html).toContain('30 dias');
    expect(html).toContain('3 meses');
    expect(html).toContain('1 ano');
    expect(html).toContain('Tudo');
    expect(html).toContain('Data');
    expect(html).toContain('Média do período');
    expect(html).toContain('data-testid="history-summary-card"');
    expect(html).toContain('bg-surface glass-surface border border-border rounded-2xl');
    expect(html).toContain('em 3 meses');
    expect(html).toContain('67,1 kg');
    expect(html).toContain('OKOK · IMC');
    expect(html).toContain('Manual');
    expect(html).not.toMatch(/#[0-9a-fA-F]{3,8}/);

    const html1y = renderToStaticMarkup(
      <HistoryView
        records={[recLatest, recPrev, recManual]}
        weightUnit="kg"
        defaultPeriod="1y"
        onSelectRecord={noop}
      />
    );
    expect(html1y).toContain('em 1 ano');
  });

  it('renderiza estado vazio no Histórico quando não há medições', () => {
    const html = renderToStaticMarkup(
      <HistoryView records={[]} onSelectRecord={noop} onStartWeighing={noop} />
    );

    expect(html).toContain('Nenhuma pesagem registrada ainda.');
    expect(html).toContain('Pesar agora');
  });

  it('renderiza Relatório › Análise com controle segmentado, resumo semanal, O que mudou e botão Ver as 22 métricas', () => {
    const html = renderToStaticMarkup(
      <ReportView
        records={[recLatest, recPrev, recManual]}
        user={user}
        weightUnit="kg"
        onGoHome={noop}
      />
    );

    expect(html).toContain('Relatório');
    expect(html).toContain('Análise');
    expect(html).toContain('Métricas');
    expect(html).toContain('Esta semana');
    expect(html).toContain('bg-surface glass-surface border border-border rounded-2xl');
    expect(html).toContain('Você perdeu');
    expect(html).toContain('role="progressbar"');
    expect(html).toContain('65,0 kg');
    expect(html).toContain('O que mudou');
    expect(html).toContain('Gordura corporal');
    expect(html).toContain('Massa muscular');
    expect(html).toContain('Água corporal');
    expect(html).toContain('IMC');
    expect(html).toContain('Ver as 22 métricas');
    expect(html).toContain('dark:text-text-primary');
    expect(html).not.toMatch(/#[0-9a-fA-F]{3,8}/);
  });

  it('renderiza estado vazio no Relatório quando não há medições', () => {
    const html = renderToStaticMarkup(
      <ReportView records={[]} user={user} onGoHome={noop} />
    );

    expect(html).toContain('Nenhuma medição registrada ainda para gerar o relatório.');
    expect(html).toContain('Voltar ao Início');
  });
});
