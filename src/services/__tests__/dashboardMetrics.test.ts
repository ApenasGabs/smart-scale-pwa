import { describe, it, expect, beforeEach } from 'vitest';
import { calculateMetrics } from '../bioimpedance';
import {
  buildSparklineGeometry,
  buildTrendSeries,
  computeTrendSummary,
  formatPrivacyDelta,
  formatPrivacyWeight,
  getChartPeriodHeading
} from '../dashboardMetrics';
import { StorageService } from '../storage';
import { MeasurementRecord, UserProfile } from '../../types';

const testUser: UserProfile = {
  id: 'u-dash',
  name: 'Gabriel',
  gender: 'male',
  heightCm: 180,
  birthDate: '1995-05-10',
  activityLevel: 'moderate',
  targetWeightKg: 75,
  createdAt: '2026-01-01T00:00:00.000Z'
};

const makeRecord = (id: string, weightKg: number, daysAgo: number, refDate: Date): MeasurementRecord => {
  const ts = new Date(refDate.getTime() - daysAgo * 24 * 60 * 60 * 1000);
  return {
    id,
    userId: testUser.id,
    timestamp: ts.toISOString(),
    isStabilized: true,
    metrics: calculateMetrics(weightKg, 500, testUser, ts),
    profileSnapshot: {
      age: 31,
      heightCm: 180,
      gender: 'male',
      targetWeightKg: 75
    }
  };
};

describe('dashboardMetrics', () => {
  it('formata valores de peso e deltas respeitando o modo privacidade', () => {
    expect(formatPrivacyWeight(78.4, false, 1)).toBe('78.4 kg');
    expect(formatPrivacyWeight(78.4, true, 1)).toBe('***.** kg');
    expect(formatPrivacyDelta(-1.2, false)).toBe('-1.2 kg');
    expect(formatPrivacyDelta(0.5, false)).toBe('+0.5 kg');
    expect(formatPrivacyDelta(-1.2, true)).toBe('***.** kg');
  });

  it('filtra série temporal por período (7d, 30d, 90d, 1y, all, custom) e ordena cronologicamente', () => {
    const refDate = new Date('2026-12-05T12:00:00.000Z');
    const records = [
      makeRecord('r-now', 76.0, 1, refDate),
      makeRecord('r-20d', 77.5, 20, refDate),
      makeRecord('r-60d', 79.0, 60, refDate),
      makeRecord('r-120d', 81.0, 120, refDate),
      makeRecord('r-400d', 84.0, 400, refDate)
    ];

    const series7d = buildTrendSeries(records, 'weight', '7d', refDate);
    expect(series7d.map((p) => p.id)).toEqual(['r-now']);

    const series30d = buildTrendSeries(records, 'weight', '30d', refDate);
    expect(series30d.map((p) => p.id)).toEqual(['r-20d', 'r-now']);

    const series90d = buildTrendSeries(records, 'weight', '90d', refDate);
    expect(series90d.map((p) => p.id)).toEqual(['r-60d', 'r-20d', 'r-now']);

    const series1y = buildTrendSeries(records, 'weight', '1y', refDate);
    expect(series1y.map((p) => p.id)).toEqual(['r-120d', 'r-60d', 'r-20d', 'r-now']);

    const seriesAll = buildTrendSeries(records, 'weight', 'all', refDate);
    expect(seriesAll.map((p) => p.id)).toEqual(['r-400d', 'r-120d', 'r-60d', 'r-20d', 'r-now']);

    const seriesCustom = buildTrendSeries(records, 'weight', 'custom', refDate, 'kg', {
      startDate: '2026-08-01',
      endDate: '2026-11-20'
    });
    expect(seriesCustom.map((p) => p.id)).toEqual(['r-120d', 'r-60d', 'r-20d']);

    expect(getChartPeriodHeading('30d')).toBe('Últimos 30 dias');
    expect(getChartPeriodHeading('90d')).toBe('Últimos 3 meses');
    expect(getChartPeriodHeading('1y')).toBe('Último 1 ano');
    expect(getChartPeriodHeading('all')).toBe('Todo o período');

    const summary = computeTrendSummary(series30d);
    expect(summary.latestValue).toBe(76.0);
    expect(summary.deltaValue).toBe(-1.5);
    expect(summary.minValue).toBe(76.0);
    expect(summary.maxValue).toBe(77.5);
  });

  it('gera geometria SVG válida para o sparkline', () => {
    const geom = buildSparklineGeometry([80, 79, 77.5], 240, 56, 6);
    expect(geom.points).toHaveLength(3);
    expect(geom.linePath).toMatch(/^M /);
    expect(geom.areaPath).toContain('Z');
  });
});

describe('StorageService settings e habitLogs', () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => {
          store.set(k, String(v));
        },
        removeItem: (k: string) => {
          store.delete(k);
        },
        clear: () => {
          store.clear();
        }
      }
    });
  });

  it('persiste privacyMode, defaultChartPeriod (padrão 90d) e registros de hábitos por usuário', () => {
    expect(StorageService.getSettings().privacyMode).toBe(false);
    expect(StorageService.getSettings().defaultChartPeriod).toBe('90d');
    StorageService.saveSettings({ privacyMode: true, defaultChartPeriod: '1y' });
    expect(StorageService.getSettings().privacyMode).toBe(true);
    expect(StorageService.getSettings().defaultChartPeriod).toBe('1y');

    StorageService.saveHabitLog({
      id: 'h-1',
      userId: 'u-dash',
      type: 'water_ml',
      value: 300,
      timestamp: '2026-12-05T10:00:00.000Z'
    });
    const logs = StorageService.getHabitLogs('u-dash');
    expect(logs).toHaveLength(1);
    expect(logs[0].value).toBe(300);
  });
});
