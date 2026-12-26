import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { calculateMetrics } from '../../services/bioimpedance';
import { BODY_TYPE_MATRIX_CELLS } from '../../services/measurementAnalysis';
import { MeasurementRecord, UserProfile } from '../../types';
import { ReportAnalysisTab } from '../ReportAnalysisTab';
import { MeasurementDetails } from '../MeasurementDetails';

const maleUser: UserProfile = {
  id: 'u-male',
  name: 'Gabriel',
  gender: 'male',
  heightCm: 186,
  birthDate: '1995-05-10',
  activityLevel: 'moderate',
  targetWeightKg: 75,
  createdAt: '2026-01-01T00:00:00.000Z'
};

const femaleUser: UserProfile = {
  id: 'u-female',
  name: 'Ana',
  gender: 'female',
  heightCm: 165,
  birthDate: '1994-03-15',
  activityLevel: 'active',
  targetWeightKg: 58,
  createdAt: '2026-01-01T00:00:00.000Z'
};

describe('ReportAnalysisTab e aba Análise do relatório', () => {
  it('renderiza silhueta SVG, 4 barras com faixa padrão, matriz 11 biotipos e dicas de controle', () => {
    const record: MeasurementRecord = {
      id: 'rec-1',
      userId: maleUser.id,
      timestamp: '2026-12-05T10:00:00.000Z',
      isStabilized: true,
      metrics: calculateMetrics(101.0, 500, maleUser, new Date('2026-12-05T10:00:00.000Z')),
      profileSnapshot: {
        age: 31,
        heightCm: 186,
        gender: 'male',
        targetWeightKg: 75
      }
    };

    const html = renderToStaticMarkup(<ReportAnalysisTab record={record} user={maleUser} />);

    expect(html).toContain('Composição Corporal');
    expect(html).toContain('<svg');
    expect(html).toContain('<clipPath');
    expect(html).toContain('data-testid="standard-range-water"');
    expect(html).toContain('data-testid="standard-range-fat"');
    expect(html).toContain('data-testid="standard-range-protein"');
    expect(html).toContain('data-testid="standard-range-bone"');

    for (const cell of BODY_TYPE_MATRIX_CELLS) {
      expect(html).toContain(`data-body-type="${cell.id}"`);
      expect(html).toContain(cell.assessment.label);
    }
    expect(html).toContain('Seu biotipo atual');
    expect(html).toContain('Dicas de Controle de Peso');
    expect(html).toContain('Peso Ideal');
    expect(html).toContain('74.2 kg');
    expect(html).toContain('data-testid="weight-control-weight"');
    expect(html).toContain('data-testid="weight-control-muscle"');
    expect(html).toContain('data-testid="weight-control-fat"');
  });

  it('renderiza corretamente para perfil feminino e registros legados sem campos opcionais', () => {
    const full = calculateMetrics(62.0, 540, femaleUser, new Date('2026-12-05T10:00:00.000Z'));
    const legacyRecord: MeasurementRecord = {
      id: 'rec-legacy',
      userId: femaleUser.id,
      timestamp: '2023-08-10T08:00:00.000Z',
      isStabilized: true,
      metrics: {
        weightKg: full.weightKg,
        bmi: full.bmi,
        bodyFatPercentage: full.bodyFatPercentage,
        fatMassKg: full.fatMassKg,
        leanBodyMassKg: full.leanBodyMassKg,
        muscleMassKg: full.muscleMassKg,
        waterPercentage: full.waterPercentage,
        waterLiters: full.waterLiters,
        visceralFat: full.visceralFat,
        boneMassKg: full.boneMassKg,
        bmrKcal: full.bmrKcal,
        metabolicAge: full.metabolicAge,
        proteinPercentage: full.proteinPercentage
      }
    };

    const html = renderToStaticMarkup(<ReportAnalysisTab record={legacyRecord} user={femaleUser} />);
    expect(html).toContain('Faixa padrão: 45% – 60%');
    expect(html).toContain('Faixa padrão: 18% – 28%');
    expect(html).toContain('Dicas de Controle de Peso');

    const detailsHtml = renderToStaticMarkup(
      <MeasurementDetails
        record={legacyRecord}
        allRecords={[legacyRecord]}
        user={femaleUser}
        onBack={() => {}}
        onUpdateRecord={() => {}}
      />
    );
    expect(detailsHtml).toContain('id="tab-analysis"');
    expect(detailsHtml).toContain('Análise do relatório');
    expect(detailsHtml).toContain('min-h-[44px]');
    expect(detailsHtml).toContain('Adicionar nota');
    expect(detailsHtml).toContain('Anexar foto');
    expect(detailsHtml).toContain('bg-range-healthy text-success');
    expect(detailsHtml).toContain('Recorde 30d');
    expect(detailsHtml).toContain('data-testid="weight-ruler-dot"');
  });
});
