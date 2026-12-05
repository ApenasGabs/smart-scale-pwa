import { MeasurementRecord, WeightUnit } from '../types';
import { convertWeightFromKg, formatWeight, formatWeightDelta } from './units';

export type TrendMetricKey = 'weight' | 'bodyFat' | 'muscleMass';
export type TrendPeriodKey = '7d' | '30d' | '90d' | 'all';

export interface TrendPoint {
  id: string;
  timestamp: string;
  ms: number;
  value: number;
  weightKg: number;
  bodyFatPercentage: number;
  muscleMassKg: number;
  shortDate: string;
}

export interface TrendSummary {
  latestValue: number | null;
  deltaValue: number | null;
  minValue: number | null;
  maxValue: number | null;
  avgValue: number | null;
}

export interface SparklineGeometry {
  linePath: string;
  areaPath: string;
  points: Array<{ x: number; y: number }>;
}

const DAY_MS = 24 * 60 * 60 * 1000;

const PERIOD_DAYS: Record<Exclude<TrendPeriodKey, 'all'>, number> = {
  '7d': 7,
  '30d': 30,
  '90d': 90
};

export const formatPrivacyWeight = (
  weightKg: number,
  privacyMode: boolean,
  decimals = 1,
  unit: WeightUnit = 'kg'
): string => {
  if (privacyMode) return `***.** ${unit}`;
  return formatWeight(weightKg, unit, decimals);
};

export const formatPrivacyDelta = (
  deltaKg: number,
  privacyMode: boolean,
  unit: WeightUnit = 'kg'
): string => {
  if (privacyMode) return `***.** ${unit}`;
  return formatWeightDelta(deltaKg, unit, 1);
};

export const getMetricValue = (record: MeasurementRecord, metric: TrendMetricKey): number => {
  switch (metric) {
    case 'bodyFat':
      return record.metrics.bodyFatPercentage.value;
    case 'muscleMass':
      return record.metrics.muscleMassKg.value;
    case 'weight':
    default:
      return record.metrics.weightKg;
  }
};

export const getMetricMeta = (
  metric: TrendMetricKey,
  weightUnit: WeightUnit = 'kg'
): { label: string; unit: string; decimals: number; strokeClass: string; fillHex: string } => {
  switch (metric) {
    case 'bodyFat':
      return {
        label: 'Gordura Corporal',
        unit: '%',
        decimals: 1,
        strokeClass: 'text-amber-400',
        fillHex: '#fbbf24'
      };
    case 'muscleMass':
      return {
        label: 'Massa Muscular',
        unit: weightUnit,
        decimals: 1,
        strokeClass: 'text-emerald-400',
        fillHex: '#34d399'
      };
    case 'weight':
    default:
      return {
        label: 'Peso',
        unit: weightUnit,
        decimals: 1,
        strokeClass: 'text-brand-400',
        fillHex: '#2dd4bf'
      };
  }
};

export const buildTrendSeries = (
  records: MeasurementRecord[],
  metric: TrendMetricKey,
  period: TrendPeriodKey,
  referenceDate: Date = new Date(),
  weightUnit: WeightUnit = 'kg'
): TrendPoint[] => {
  const refMs = referenceDate.getTime();
  const cutoffMs = period === 'all' ? -Infinity : refMs - PERIOD_DAYS[period] * DAY_MS;

  return records
    .map((record) => {
      const ms = Date.parse(record.timestamp);
      return { record, ms };
    })
    .filter(({ ms }) => Number.isFinite(ms) && ms >= cutoffMs && ms <= refMs + DAY_MS)
    .sort((a, b) => a.ms - b.ms)
    .map(({ record, ms }) => {
      const dateObj = new Date(ms);
      const shortDate = dateObj.toLocaleDateString('pt-BR', {
        day: '2-digit',
        month: '2-digit'
      });
      const rawVal = getMetricValue(record, metric);
      const convertedVal = metric === 'bodyFat' ? rawVal : convertWeightFromKg(rawVal, weightUnit);
      return {
        id: record.id,
        timestamp: record.timestamp,
        ms,
        value: Number(convertedVal.toFixed(1)),
        weightKg: Number(record.metrics.weightKg.toFixed(1)),
        bodyFatPercentage: Number(record.metrics.bodyFatPercentage.value.toFixed(1)),
        muscleMassKg: Number(record.metrics.muscleMassKg.value.toFixed(1)),
        shortDate
      };
    });
};

export const computeTrendSummary = (points: TrendPoint[]): TrendSummary => {
  if (points.length === 0) {
    return {
      latestValue: null,
      deltaValue: null,
      minValue: null,
      maxValue: null,
      avgValue: null
    };
  }

  const values = points.map((p) => p.value);
  const latestValue = values[values.length - 1];
  const firstValue = values[0];
  const deltaValue =
    points.length >= 2 ? Number((latestValue - firstValue).toFixed(1)) : 0;
  const minValue = Math.min(...values);
  const maxValue = Math.max(...values);
  const sum = values.reduce((acc, v) => acc + v, 0);
  const avgValue = Number((sum / values.length).toFixed(1));

  return {
    latestValue,
    deltaValue,
    minValue,
    maxValue,
    avgValue
  };
};

export const buildSparklineGeometry = (
  values: number[],
  width: number,
  height: number,
  padding = 6
): SparklineGeometry => {
  if (values.length === 0) {
    return { linePath: '', areaPath: '', points: [] };
  }

  const innerW = Math.max(1, width - padding * 2);
  const innerH = Math.max(1, height - padding * 2);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min;

  const points = values.map((val, index) => {
    const x =
      values.length === 1
        ? padding + innerW / 2
        : padding + (index / (values.length - 1)) * innerW;
    const norm = range === 0 ? 0.5 : (val - min) / range;
    const y = padding + innerH - norm * innerH;
    return {
      x: Number(x.toFixed(2)),
      y: Number(y.toFixed(2))
    };
  });

  const linePath = points
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x} ${pt.y}`)
    .join(' ');

  const baselineY = Number((height - padding).toFixed(2));
  const areaPath =
    points.length > 1
      ? `${linePath} L ${points[points.length - 1].x} ${baselineY} L ${points[0].x} ${baselineY} Z`
      : '';

  return { linePath, areaPath, points };
};
