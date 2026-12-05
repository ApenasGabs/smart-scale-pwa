import { describe, it, expect } from 'vitest';
import { calculateMetrics } from '../bioimpedance';
import { MeasurementRecord, UserProfile } from '../../types';
import {
  buildSideBySideComparison,
  filterMeasurements,
  formatSignedDelta,
  getMeasurementShift,
  getMonthKey,
  groupMeasurementsByMonth
} from '../historyAnalytics';

const user: UserProfile = {
  id: 'u-hist',
  name: 'Gabriel',
  gender: 'male',
  heightCm: 180,
  birthDate: '1994-03-10',
  activityLevel: 'moderate',
  targetWeightKg: 75,
  createdAt: '2026-01-01T00:00:00.000Z'
};

const makeLocalIso = (year: number, month: number, day: number, hour: number, minute = 0): string => {
  return new Date(year, month - 1, day, hour, minute, 0, 0).toISOString();
};

const makeRecord = (
  id: string,
  year: number,
  month: number,
  day: number,
  hour: number,
  weightKg = 78,
  impedanceOhms = 500
): MeasurementRecord => {
  const iso = makeLocalIso(year, month, day, hour);
  const date = new Date(iso);
  return {
    id,
    userId: user.id,
    timestamp: iso,
    isStabilized: true,
    metrics: calculateMetrics(weightKg, impedanceOhms, user, date),
    profileSnapshot: {
      age: 32,
      heightCm: 180,
      gender: 'male',
      targetWeightKg: 75
    }
  };
};

describe('historyAnalytics', () => {
  it('classifica corretamente os turnos Manhã (05h-12h), Tarde (12h-18h) e Noite (18h-05h)', () => {
    expect(getMeasurementShift(makeLocalIso(2026, 11, 10, 5, 0))).toBe('morning');
    expect(getMeasurementShift(makeLocalIso(2026, 11, 10, 11, 59))).toBe('morning');
    expect(getMeasurementShift(makeLocalIso(2026, 11, 10, 12, 0))).toBe('afternoon');
    expect(getMeasurementShift(makeLocalIso(2026, 11, 10, 17, 59))).toBe('afternoon');
    expect(getMeasurementShift(makeLocalIso(2026, 11, 10, 18, 0))).toBe('night');
    expect(getMeasurementShift(makeLocalIso(2026, 11, 10, 0, 30))).toBe('night');
    expect(getMeasurementShift(makeLocalIso(2026, 11, 10, 4, 59))).toBe('night');
  });

  it('filtra por turno e intervalo de datas combinados', () => {
    const records = [
      makeRecord('m1', 2026, 11, 2, 7),
      makeRecord('m2', 2026, 11, 10, 14),
      makeRecord('m3', 2026, 11, 15, 8),
      makeRecord('m4', 2026, 11, 20, 21),
      makeRecord('m5', 2026, 7, 5, 9)
    ];

    expect(
      filterMeasurements(records, {
        shift: 'morning',
        startDate: '2026-11-01',
        endDate: '2026-11-30'
      }).map((r) => r.id)
    ).toEqual(['m1', 'm3']);

    expect(
      filterMeasurements(records, {
        shift: 'night',
        startDate: '2026-11-01',
        endDate: '2026-11-30'
      }).map((r) => r.id)
    ).toEqual(['m4']);

    expect(
      filterMeasurements(records, {
        shift: 'all',
        startDate: '2026-11-05',
        endDate: '2026-11-16'
      }).map((r) => r.id)
    ).toEqual(['m2', 'm3']);
  });

  it('agrupa medições por mês YYYY/MM ordenadas do mais recente ao mais antigo e calcula deltas mensais', () => {
    const novStart = makeRecord('nov-1', 2026, 11, 2, 8, 80.0, 520);
    const novMid = makeRecord('nov-2', 2026, 11, 15, 8, 79.0, 510);
    const novEnd = makeRecord('nov-3', 2026, 11, 28, 8, 78.2, 500);
    const julOnly = makeRecord('jul-1', 2026, 7, 10, 9, 82.5, 530);

    expect(getMonthKey(novStart.timestamp)).toBe('2026/11');
    expect(getMonthKey(julOnly.timestamp)).toBe('2026/07');

    const groups = groupMeasurementsByMonth([novMid, julOnly, novStart, novEnd]);

    expect(groups.map((g) => g.monthKey)).toEqual(['2026/11', '2026/07']);
    expect(groups[0].count).toBe(3);
    expect(groups[0].records.map((r) => r.id)).toEqual(['nov-3', 'nov-2', 'nov-1']);
    expect(groups[0].weightDeltaKg).toBe(-1.8);
    expect(groups[0].bodyFatDeltaPct).toBe(
      Number(
        (
          novEnd.metrics.bodyFatPercentage.value - novStart.metrics.bodyFatPercentage.value
        ).toFixed(1)
      )
    );

    expect(groups[1].count).toBe(1);
    expect(groups[1].weightDeltaKg).toBeNull();
    expect(groups[1].bodyFatDeltaPct).toBeNull();
  });

  it('constrói comparação lado a lado ordenando cronologicamente e calculando deltas de todas as métricas', () => {
    const older = makeRecord('r-old', 2026, 7, 10, 8, 82.0, 530);
    const newer = makeRecord('r-new', 2026, 11, 28, 8, 78.5, 500);

    // Passa em ordem invertida para garantir ordenação cronológica (older -> newer)
    const comparison = buildSideBySideComparison(newer, older, user);

    expect(comparison.older.id).toBe('r-old');
    expect(comparison.newer.id).toBe('r-new');

    const weightRow = comparison.rows.find((row) => row.id === 'weight');
    expect(weightRow).toBeDefined();
    expect(weightRow?.delta).toBe(-3.5);
    expect(weightRow?.formattedDelta).toBe('-3.5 kg');

    const bmiRow = comparison.rows.find((row) => row.id === 'bmi');
    expect(bmiRow).toBeDefined();
    expect(bmiRow?.delta).not.toBeNull();

    expect(comparison.rows.length).toBeGreaterThanOrEqual(15);
  });

  it('formata deltas assinados corretamente incluindo zero e nulo', () => {
    expect(formatSignedDelta(-1.5, 'kg', 1)).toBe('-1.5 kg');
    expect(formatSignedDelta(2.3, '%', 1)).toBe('+2.3%'.replace('%', ' %'));
    expect(formatSignedDelta(-0.0, 'kg', 1)).toBe('0.0 kg');
    expect(formatSignedDelta(120, 'kcal', 0)).toBe('+120 kcal');
    expect(formatSignedDelta(null, 'kg', 1)).toBe('--');
  });
});
