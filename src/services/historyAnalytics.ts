import { MeasurementRecord, UserProfile } from '../types';
import { buildDetailedMetricItems } from './measurementAnalysis';

export type ShiftFilter = 'all' | 'morning' | 'afternoon' | 'night';

export interface HistoryFilterOptions {
  shift: ShiftFilter;
  startDate?: string; // YYYY-MM-DD
  endDate?: string; // YYYY-MM-DD
}

export interface MonthlyMeasurementGroup {
  monthKey: string; // YYYY/MM
  records: MeasurementRecord[];
  count: number;
  weightDeltaKg: number | null;
  bodyFatDeltaPct: number | null;
}

export interface ComparisonMetricRow {
  id: string;
  label: string;
  unit: string;
  olderFormatted: string;
  newerFormatted: string;
  delta: number | null;
  formattedDelta: string;
}

export interface SideBySideComparison {
  older: MeasurementRecord;
  newer: MeasurementRecord;
  rows: ComparisonMetricRow[];
}

export const SHIFT_FILTER_OPTIONS: Array<{
  id: ShiftFilter;
  label: string;
  shortLabel: string;
}> = [
  { id: 'all', label: 'Tudo', shortLabel: 'Tudo' },
  { id: 'morning', label: 'Manhã (05h-12h)', shortLabel: 'Manhã' },
  { id: 'afternoon', label: 'Tarde (12h-18h)', shortLabel: 'Tarde' },
  { id: 'night', label: 'Noite (18h-05h)', shortLabel: 'Noite' }
];

const parseLocalDateBoundary = (dateStr: string, endOfDay: boolean): number | null => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const date = endOfDay
    ? new Date(year, month, day, 23, 59, 59, 999)
    : new Date(year, month, day, 0, 0, 0, 0);
  const ms = date.getTime();
  return Number.isNaN(ms) ? null : ms;
};

/**
 * Classifica o turno da medição no fuso horário local:
 * - morning: 05:00 - 11:59
 * - afternoon: 12:00 - 17:59
 * - night: 18:00 - 04:59
 */
export const getMeasurementShift = (timestamp: string): Exclude<ShiftFilter, 'all'> => {
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return 'morning';
  const hour = date.getHours();
  if (hour >= 5 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 18) return 'afternoon';
  return 'night';
};

export const filterMeasurements = (
  records: MeasurementRecord[],
  options: HistoryFilterOptions
): MeasurementRecord[] => {
  const startMs = options.startDate ? parseLocalDateBoundary(options.startDate, false) : null;
  const endMs = options.endDate ? parseLocalDateBoundary(options.endDate, true) : null;

  return records.filter((record) => {
    if (options.shift !== 'all' && getMeasurementShift(record.timestamp) !== options.shift) {
      return false;
    }

    const recordMs = Date.parse(record.timestamp);
    if (startMs !== null && (Number.isNaN(recordMs) || recordMs < startMs)) {
      return false;
    }
    if (endMs !== null && (Number.isNaN(recordMs) || recordMs > endMs)) {
      return false;
    }

    return true;
  });
};

export const getMonthKey = (timestamp: string): string => {
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return '0000/00';
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${year}/${month}`;
};

const round1 = (value: number): number => Number(value.toFixed(1));

export const groupMeasurementsByMonth = (
  records: MeasurementRecord[]
): MonthlyMeasurementGroup[] => {
  const map = new Map<string, MeasurementRecord[]>();

  for (const record of records) {
    const key = getMonthKey(record.timestamp);
    const list = map.get(key);
    if (list) {
      list.push(record);
    } else {
      map.set(key, [record]);
    }
  }

  const groups: MonthlyMeasurementGroup[] = [];

  for (const [monthKey, monthRecords] of map.entries()) {
    const sortedDesc = [...monthRecords].sort(
      (a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp)
    );
    const count = sortedDesc.length;
    const newest = sortedDesc[0];
    const oldest = sortedDesc[count - 1];

    const weightDeltaKg =
      count >= 2 ? round1(newest.metrics.weightKg - oldest.metrics.weightKg) : null;
    const bodyFatDeltaPct =
      count >= 2
        ? round1(
            newest.metrics.bodyFatPercentage.value - oldest.metrics.bodyFatPercentage.value
          )
        : null;

    groups.push({
      monthKey,
      records: sortedDesc,
      count,
      weightDeltaKg,
      bodyFatDeltaPct
    });
  }

  return groups.sort((a, b) => b.monthKey.localeCompare(a.monthKey));
};

export const formatSignedDelta = (delta: number | null, unit: string, decimals = 1): string => {
  if (delta === null || Number.isNaN(delta)) return '--';
  const rounded = Number(delta.toFixed(decimals));
  const safeVal = Object.is(rounded, -0) ? 0 : rounded;
  const sign = safeVal > 0 ? '+' : '';
  return `${sign}${safeVal.toFixed(decimals)}${unit ? ` ${unit}` : ''}`;
};

const getDeltaDecimals = (unit: string): number => {
  if (unit === 'kcal' || unit === 'anos' || unit === 'Ω') return 0;
  return 1;
};

const resolveFallbackUser = (record: MeasurementRecord, user?: UserProfile): UserProfile => {
  if (user) return user;
  return {
    id: record.userId,
    name: 'Usuário',
    gender: record.profileSnapshot?.gender ?? 'male',
    heightCm: record.profileSnapshot?.heightCm ?? 175,
    birthDate: '1995-01-01',
    activityLevel: 'moderate',
    targetWeightKg: record.profileSnapshot?.targetWeightKg,
    createdAt: record.timestamp
  };
};

export const buildSideBySideComparison = (
  recordA: MeasurementRecord,
  recordB: MeasurementRecord,
  user?: UserProfile
): SideBySideComparison => {
  const timeA = Date.parse(recordA.timestamp);
  const timeB = Date.parse(recordB.timestamp);
  const [older, newer] = timeA <= timeB ? [recordA, recordB] : [recordB, recordA];

  const olderItems = buildDetailedMetricItems(older, resolveFallbackUser(older, user)).items;
  const newerItems = buildDetailedMetricItems(newer, resolveFallbackUser(newer, user)).items;
  const newerById = new Map(newerItems.map((item) => [item.id, item]));

  const rows: ComparisonMetricRow[] = olderItems.map((oldItem) => {
    const newItem = newerById.get(oldItem.id);
    const oldVal = oldItem.value;
    const newVal = newItem?.value ?? null;
    const unit = oldItem.unit || newItem?.unit || '';
    const decimals = getDeltaDecimals(unit);

    const delta =
      oldVal !== null && newVal !== null ? Number((newVal - oldVal).toFixed(decimals)) : null;

    return {
      id: oldItem.id,
      label: oldItem.label,
      unit,
      olderFormatted: oldItem.formattedValue,
      newerFormatted: newItem?.formattedValue ?? '--',
      delta,
      formattedDelta: formatSignedDelta(delta, unit, decimals)
    };
  });

  return { older, newer, rows };
};
