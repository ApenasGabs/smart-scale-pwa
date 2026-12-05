import { describe, it, expect } from 'vitest';
import { BODY_TYPE_DEFINITIONS, calculateMetrics, classifyBodyType } from '../bioimpedance';
import {
  BODY_TYPE_MATRIX_CELLS,
  buildDetailedMetricItems,
  buildReportAnalysis,
  classifyWeightByRuler,
  computeMeasurementComparisons,
  computeWeightRulerThresholds,
  formatThresholdKg,
  getWeightRulerPositionPct
} from '../measurementAnalysis';
import { MeasurementRecord, UserProfile } from '../../types';

const baseUser: UserProfile = {
  id: 'user-186',
  name: 'Usuário 186cm',
  gender: 'male',
  heightCm: 186,
  birthDate: '1995-05-10',
  activityLevel: 'moderate',
  targetWeightKg: 75.0,
  createdAt: '2026-01-01T00:00:00.000Z'
};

const makeRecord = (
  id: string,
  iso: string,
  weightKg: number,
  heightCm = 186,
  targetWeightKg: number | undefined = 75.0
): MeasurementRecord => {
  const userForCalc: UserProfile = { ...baseUser, heightCm, targetWeightKg };
  const date = new Date(iso);
  return {
    id,
    userId: baseUser.id,
    timestamp: iso,
    metrics: calculateMetrics(weightKg, 500, userForCalc, date),
    isStabilized: true,
    profileSnapshot: {
      age: 31,
      heightCm,
      gender: 'male',
      targetWeightKg
    }
  };
};

describe('measurementAnalysis', () => {
  it('calcula limiares exatos da régua pela altura (186cm -> 64.0 / 86.14 / 103.44 kg)', () => {
    const thresholds = computeWeightRulerThresholds(186);

    expect(formatThresholdKg(thresholds.lowMaxKg)).toBe('64.0');
    expect(formatThresholdKg(thresholds.healthyMaxKg)).toBe('86.14');
    expect(formatThresholdKg(thresholds.highMaxKg)).toBe('103.44');

    expect(classifyWeightByRuler(63.5, thresholds).label).toBe('Baixo');
    expect(classifyWeightByRuler(78.0, thresholds).label).toBe('Saudável');
    expect(classifyWeightByRuler(95.0, thresholds).label).toBe('Alto');
    expect(classifyWeightByRuler(105.0, thresholds).label).toBe('Obeso');

    expect(getWeightRulerPositionPct(thresholds.lowMaxKg, thresholds)).toBe(25);
    expect(getWeightRulerPositionPct(thresholds.healthyMaxKg, thresholds)).toBe(50);
    expect(getWeightRulerPositionPct(thresholds.highMaxKg, thresholds)).toBe(75);
  });

  it('calcula comparativo com última medição e melhor peso dentro da janela de 30 dias', () => {
    const oldOutside30d = makeRecord('r-old', '2026-10-01T08:00:00.000Z', 79.0);
    const in30dBest = makeRecord('r-best', '2026-11-18T08:00:00.000Z', 82.4);
    const previous = makeRecord('r-prev', '2026-12-01T08:00:00.000Z', 84.1);
    const current = makeRecord('r-curr', '2026-12-05T08:00:00.000Z', 83.2);
    const future = makeRecord('r-future', '2026-12-10T08:00:00.000Z', 80.0);

    const all = [future, current, previous, in30dBest, oldOutside30d];
    const comparisons = computeMeasurementComparisons(current, all, 75.0);

    expect(comparisons.previous?.previousRecord.id).toBe('r-prev');
    expect(comparisons.previous?.weightDeltaKg).toBe(-0.9);
    expect(comparisons.previous?.trend).toBe('down');

    expect(comparisons.best30Days?.bestRecord.id).toBe('r-best');
    expect(comparisons.best30Days?.isCurrentBest).toBe(false);
    expect(comparisons.best30Days?.weightDeltaFromBestKg).toBe(0.8);
    expect(comparisons.best30Days?.windowCount).toBe(3);
  });

  it('reconhece quando a medição atual é o melhor peso da janela de 30 dias', () => {
    const prev = makeRecord('r-1', '2026-12-01T08:00:00.000Z', 88.0);
    const current = makeRecord('r-2', '2026-12-05T08:00:00.000Z', 85.5);

    const comparisons = computeMeasurementComparisons(current, [current, prev], 75.0);
    expect(comparisons.best30Days?.bestRecord.id).toBe('r-2');
    expect(comparisons.best30Days?.isCurrentBest).toBe(true);
    expect(comparisons.best30Days?.weightDeltaFromBestKg).toBe(0);
  });

  it('gera lista completa das 18 métricas e fallback seguro para registros legados sem snapshot', () => {
    const modern = makeRecord('r-mod', '2026-12-05T08:00:00.000Z', 101.2);
    const detailed = buildDetailedMetricItems(modern, baseUser);

    expect(detailed.items).toHaveLength(18);
    expect(detailed.snapshot.isLegacyFallback).toBe(false);
    expect(detailed.snapshot.heightCm).toBe(186);
    expect(detailed.snapshot.age).toBe(31);
    expect(detailed.items.map((i) => i.id)).toContain('skeletalMusclePercentage');
    expect(detailed.items.map((i) => i.id)).toContain('idealWeightKg');

    const legacy: MeasurementRecord = {
      id: 'r-leg',
      userId: baseUser.id,
      timestamp: '2022-06-01T08:00:00.000Z',
      isStabilized: true,
      metrics: {
        weightKg: 85.0,
        bmi: modern.metrics.bmi,
        bodyFatPercentage: modern.metrics.bodyFatPercentage,
        fatMassKg: modern.metrics.fatMassKg,
        leanBodyMassKg: modern.metrics.leanBodyMassKg,
        muscleMassKg: modern.metrics.muscleMassKg,
        waterPercentage: modern.metrics.waterPercentage,
        waterLiters: modern.metrics.waterLiters,
        visceralFat: modern.metrics.visceralFat,
        boneMassKg: modern.metrics.boneMassKg,
        bmrKcal: modern.metrics.bmrKcal,
        metabolicAge: modern.metrics.metabolicAge,
        proteinPercentage: modern.metrics.proteinPercentage
      }
    };

    const legacyDetailed = buildDetailedMetricItems(legacy, baseUser);
    expect(legacyDetailed.items).toHaveLength(18);
    expect(legacyDetailed.snapshot.isLegacyFallback).toBe(true);
    expect(legacyDetailed.snapshot.heightCm).toBe(186);
    expect(legacyDetailed.snapshot.age).toBe(27);
  });

  it('mapeia exatamente os 11 biotipos na matriz IMC x Gordura % e calcula análise do relatório', () => {
    const matrixIds = BODY_TYPE_MATRIX_CELLS.map((c) => c.id);
    const definitionIds = Object.keys(BODY_TYPE_DEFINITIONS);

    expect(BODY_TYPE_MATRIX_CELLS).toHaveLength(11);
    expect(new Set(matrixIds).size).toBe(11);
    for (const id of definitionIds) {
      expect(matrixIds).toContain(id);
    }

    const expectedLabels = [
      'Atleta',
      'Obesidade muscular',
      'Obesidade',
      'Muscular',
      'Saudável',
      'Levemente acima do peso',
      'Muscular esbelto',
      'Magro',
      'Obesidade oculta',
      'Magro esquelético',
      'Levemente abaixo do peso'
    ];
    for (const label of expectedLabels) {
      expect(BODY_TYPE_MATRIX_CELLS.map((c) => c.assessment.label)).toContain(label);
    }

    const refRecord = makeRecord('r-101', '2026-12-05T08:00:00.000Z', 101.0);
    const report = buildReportAnalysis(refRecord, baseUser);

    expect(report.composition.totalWeightKg).toBe(101.0);
    expect(report.composition.components).toHaveLength(4);
    expect(report.composition.components.map((c) => c.id)).toEqual([
      'water',
      'fat',
      'protein',
      'bone'
    ]);

    const shareTotal = report.composition.components.reduce(
      (acc, item) => acc + item.silhouetteSharePct,
      0
    );
    expect(shareTotal).toBeCloseTo(100, 1);

    expect(report.bodyType.detected.id).toBe('obesity');
    expect(report.bodyType.matrixCells).toHaveLength(11);
    expect(report.weightControl.idealWeightKg).toBe(74.2);
    expect(report.weightControl.items.map((i) => i.id)).toEqual(['weight', 'muscle', 'fat']);
    expect(report.weightControl.items[0].deltaKg).toBe(-26.8);
    expect(report.weightControl.items[0].actionLabel).toBe('Reduzir');
  });

  it('calcula fallback seguro na análise do relatório para registros legados sem bodyType ou weightControlAdvice', () => {
    const modern = makeRecord('r-mod-2', '2026-12-05T08:00:00.000Z', 74.2);
    const legacy: MeasurementRecord = {
      id: 'r-leg-2',
      userId: baseUser.id,
      timestamp: '2023-05-01T08:00:00.000Z',
      isStabilized: true,
      metrics: {
        weightKg: 74.2,
        bmi: modern.metrics.bmi,
        bodyFatPercentage: modern.metrics.bodyFatPercentage,
        fatMassKg: modern.metrics.fatMassKg,
        leanBodyMassKg: modern.metrics.leanBodyMassKg,
        muscleMassKg: modern.metrics.muscleMassKg,
        waterPercentage: modern.metrics.waterPercentage,
        waterLiters: modern.metrics.waterLiters,
        visceralFat: modern.metrics.visceralFat,
        boneMassKg: modern.metrics.boneMassKg,
        bmrKcal: modern.metrics.bmrKcal,
        metabolicAge: modern.metrics.metabolicAge,
        proteinPercentage: modern.metrics.proteinPercentage
      }
    };

    const report = buildReportAnalysis(legacy, baseUser);
    const expectedBodyType = classifyBodyType(
      legacy.metrics.bmi.value,
      legacy.metrics.bodyFatPercentage.value,
      10,
      20
    );

    expect(report.bodyType.detected.id).toBe(expectedBodyType.id);
    expect(report.weightControl.idealWeightKg).toBe(74.2);
    expect(report.weightControl.items[0].actionLabel).toBe('Manter');
    expect(report.snapshot.isLegacyFallback).toBe(true);
  });
});
