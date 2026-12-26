import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { calculateMetrics } from '../../services/bioimpedance';
import { MeasurementRecord, UserProfile } from '../../types';
import { HistoryList } from '../HistoryList';
import { HistoryComparisonModal } from '../HistoryComparisonModal';
import { WeightRuler } from '../WeightRuler';

const user: UserProfile = {
  id: 'u-list',
  name: 'Gabriel',
  gender: 'male',
  heightCm: 180,
  birthDate: '1994-03-10',
  activityLevel: 'moderate',
  targetWeightKg: 75,
  createdAt: '2026-01-01T00:00:00.000Z'
};

const recNovEnd: MeasurementRecord = {
  id: 'rec-nov-2',
  userId: user.id,
  timestamp: new Date(2026, 10, 28, 8, 30, 0, 0).toISOString(),
  isStabilized: true,
  metrics: calculateMetrics(78.5, 500, user, new Date(2026, 10, 28, 8, 30, 0, 0))
};

const recNovStart: MeasurementRecord = {
  id: 'rec-nov-1',
  userId: user.id,
  timestamp: new Date(2026, 10, 2, 7, 15, 0, 0).toISOString(),
  isStabilized: true,
  metrics: calculateMetrics(80.0, 515, user, new Date(2026, 10, 2, 7, 15, 0, 0))
};

const recJul: MeasurementRecord = {
  id: 'rec-jul-1',
  userId: user.id,
  timestamp: new Date(2026, 6, 14, 19, 45, 0, 0).toISOString(),
  isStabilized: true,
  metrics: calculateMetrics(82.0, 530, user, new Date(2026, 6, 14, 19, 45, 0, 0))
};

const noop = () => {};

describe('HistoryList e HistoryComparisonModal', () => {
  it('renderiza filtros de turno/período, botão Selecionar e acordeões mensais YYYY/MM com deltas', () => {
    const html = renderToStaticMarkup(
      <HistoryList
        records={[recNovEnd, recNovStart, recJul]}
        user={user}
        onDelete={noop}
      />
    );

    expect(html).toContain('data-testid="history-filters"');
    expect(html).toContain('Manhã (05h-12h)');
    expect(html).toContain('Tarde (12h-18h)');
    expect(html).toContain('Noite (18h-05h)');
    expect(html).toContain('data-testid="toggle-selection-mode"');
    expect(html).toContain('data-testid="month-group-2026/11"');
    expect(html).toContain('data-testid="month-group-2026/07"');
    expect(html).toContain('2 medições');
    expect(html).toContain('1 medição');
    expect(html).toContain('-1.5 kg');
  });

  it('renderiza modal de comparação lado a lado com todas as métricas e deltas', () => {
    const html = renderToStaticMarkup(
      <HistoryComparisonModal
        recordA={recNovEnd}
        recordB={recJul}
        user={user}
        onClose={noop}
      />
    );

    expect(html).toContain('data-testid="history-comparison-modal"');
    expect(html).toContain('bg-scrim/50 dark:bg-scrim/65');
    expect(html).not.toContain('backdrop-blur-sm');
    expect(html).toContain('bg-surface glass-surface');
    expect(html).toContain('Comparação Lado a Lado');
    expect(html).toContain('Anterior');
    expect(html).toContain('Mais recente');
    expect(html).toContain('-3.5 kg');
    expect(html).toContain('Gordura Corporal');
    expect(html).toContain('Massa Muscular');
  });

  it('WeightRuler aplica contraste escuro adequado sobre badge de peso saudável', () => {
    const rulerHtml = renderToStaticMarkup(
      <WeightRuler weightKg={67.1} heightCm={175} weightUnit="kg" heightUnit="cm" />
    );
    expect(rulerHtml).toContain('67.1 kg');
    expect(rulerHtml).toContain('bg-success text-on-brand dark:text-bg-app');
  });
});
