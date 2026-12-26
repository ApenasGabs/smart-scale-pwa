import { ChartPeriod, MeasurementRecord, WeightUnit } from '../types';
import { convertWeightFromKg, formatWeight } from './units';

export type TrendMetricKey = 'weight' | 'bodyFat' | 'muscleMass';
export type TrendPeriodKey = '7d' | '30d' | '90d' | '1y' | 'all' | 'custom';

export interface CustomDateRange {
  startDate?: string; // YYYY-MM-DD
  endDate?: string;   // YYYY-MM-DD
}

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

const PERIOD_DAYS: Record<Exclude<TrendPeriodKey, 'all' | 'custom'>, number> = {
  '7d': 7,
  '30d': 30,
  '90d': 90,
  '1y': 365
};

export const getChartPeriodHeading = (period: ChartPeriod): string => {
  switch (period) {
    case '30d':
      return 'Últimos 30 dias';
    case '1y':
      return 'Último 1 ano';
    case 'all':
      return 'Todo o período';
    case '90d':
    default:
      return 'Últimos 3 meses';
  }
};

export const parseDateBoundaryMs = (
  dateStr: string | undefined,
  endOfDay: boolean
): number | null => {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return null;
  }
  const [year, month, day] = dateStr.split('-').map(Number);
  const date = endOfDay
    ? new Date(year, month - 1, day, 23, 59, 59, 999)
    : new Date(year, month - 1, day, 0, 0, 0, 0);
  const ms = date.getTime();
  return Number.isFinite(ms) ? ms : null;
};

export const formatPrivacyWeight = (
  weightKg: number,
  privacyMode: boolean,
  decimals = 1,
  weightUnit: WeightUnit = 'kg'
): string => {
  return formatWeight(weightKg, weightUnit, { decimals, privacyMode });
};

export const formatPrivacyDelta = (
  deltaKg: number,
  privacyMode: boolean,
  weightUnit: WeightUnit = 'kg'
): string => {
  return formatWeight(deltaKg, weightUnit, { decimals: 1, signed: true, privacyMode });
};

export const getMetricValue = (
  record: MeasurementRecord,
  metric: TrendMetricKey,
  weightUnit: WeightUnit = 'kg'
): number => {
  switch (metric) {
    case 'bodyFat':
      return record.metrics.bodyFatPercentage.value;
    case 'muscleMass':
      return convertWeightFromKg(record.metrics.muscleMassKg.value, weightUnit);
    case 'weight':
    default:
      return convertWeightFromKg(record.metrics.weightKg, weightUnit);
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
        strokeClass: 'text-warning',
        fillHex: 'var(--color-warning)'
      };
    case 'muscleMass':
      return {
        label: 'Massa Muscular',
        unit: weightUnit,
        decimals: 1,
        strokeClass: 'text-success',
        fillHex: 'var(--color-success)'
      };
    case 'weight':
    default:
      return {
        label: 'Peso',
        unit: weightUnit,
        decimals: 1,
        strokeClass: 'text-brand',
        fillHex: 'var(--color-brand)'
      };
  }
};

export const buildTrendSeries = (
  records: MeasurementRecord[],
  metric: TrendMetricKey,
  period: TrendPeriodKey,
  referenceDate: Date = new Date(),
  weightUnit: WeightUnit = 'kg',
  customRange?: CustomDateRange
): TrendPoint[] => {
  const refMs = referenceDate.getTime();
  let minMs = -Infinity;
  let maxMs = refMs + DAY_MS;

  if (period === 'custom') {
    const startMs = parseDateBoundaryMs(customRange?.startDate, false);
    const endMs = parseDateBoundaryMs(customRange?.endDate, true);
    if (startMs !== null && endMs !== null && startMs > endMs) {
      minMs = parseDateBoundaryMs(customRange?.endDate, false) ?? endMs;
      maxMs = parseDateBoundaryMs(customRange?.startDate, true) ?? startMs;
    } else {
      if (startMs !== null) minMs = startMs;
      if (endMs !== null) maxMs = endMs;
    }
  } else if (period !== 'all') {
    minMs = refMs - PERIOD_DAYS[period] * DAY_MS;
  }

  return records
    .map((record) => {
      const ms = Date.parse(record.timestamp);
      return { record, ms };
    })
    .filter(({ ms }) => Number.isFinite(ms) && ms >= minMs && ms <= maxMs)
    .sort((a, b) => a.ms - b.ms)
    .map(({ record, ms }) => {
      const dateObj = new Date(ms);
      const shortDate = dateObj.toLocaleDateString('pt-BR', {
        day: '2-digit',
        month: '2-digit'
      });
      return {
        id: record.id,
        timestamp: record.timestamp,
        ms,
        value: Number(getMetricValue(record, metric, weightUnit).toFixed(1)),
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
