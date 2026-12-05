import { HeightUnit, MeasurementRecord, UserProfile, WeightUnit } from '../types';

export const KG_TO_LB = 2.2046226218;
export const KG_TO_ST = 0.1574730444; // 1 st = 6.35029318 kg
export const CM_PER_INCH = 2.54;
export const INCHES_PER_FOOT = 12;

export function convertWeightFromKg(weightKg: number, unit: WeightUnit): number {
  if (!Number.isFinite(weightKg)) return 0;
  if (unit === 'lb') return weightKg * KG_TO_LB;
  if (unit === 'st') return weightKg * KG_TO_ST;
  return weightKg;
}

export function convertWeightToKg(value: number, unit: WeightUnit): number {
  if (!Number.isFinite(value)) return 0;
  if (unit === 'lb') return value / KG_TO_LB;
  if (unit === 'st') return value / KG_TO_ST;
  return value;
}

export function formatWeightValue(weightKg: number, unit: WeightUnit, decimals = 1): string {
  const converted = convertWeightFromKg(weightKg, unit);
  return converted.toFixed(decimals);
}

export function formatWeight(weightKg: number, unit: WeightUnit, decimals = 1): string {
  return `${formatWeightValue(weightKg, unit, decimals)} ${unit}`;
}

export function formatWeightDelta(deltaKg: number, unit: WeightUnit, decimals = 1): string {
  const converted = convertWeightFromKg(deltaKg, unit);
  const sign = converted > 0 ? '+' : '';
  return `${sign}${converted.toFixed(decimals)} ${unit}`;
}

export function cmToFeetInches(cm: number): { feet: number; inches: number } {
  if (!Number.isFinite(cm) || cm <= 0) return { feet: 0, inches: 0 };
  const totalInches = Math.round(cm / CM_PER_INCH);
  const feet = Math.floor(totalInches / INCHES_PER_FOOT);
  const inches = totalInches % INCHES_PER_FOOT;
  return { feet, inches };
}

export function feetInchesToCm(feet: number, inches: number): number {
  const safeFeet = Number.isFinite(feet) ? Math.max(0, feet) : 0;
  const safeInches = Number.isFinite(inches) ? Math.max(0, inches) : 0;
  return Math.round((safeFeet * INCHES_PER_FOOT + safeInches) * CM_PER_INCH);
}

export function formatHeight(heightCm: number, unit: HeightUnit): string {
  if (!Number.isFinite(heightCm) || heightCm <= 0) {
    return unit === 'ft' ? `0'0"` : '0 cm';
  }
  if (unit === 'ft') {
    const { feet, inches } = cmToFeetInches(heightCm);
    return `${feet}'${inches}"`;
  }
  return `${Math.round(heightCm)} cm`;
}

export function calculateDaysManagingWeight(
  user: Pick<UserProfile, 'createdAt'>,
  records: Pick<MeasurementRecord, 'timestamp'>[] = [],
  now: Date = new Date()
): number {
  const timestamps: number[] = [];
  const createdMs = Date.parse(user.createdAt);
  if (Number.isFinite(createdMs)) {
    timestamps.push(createdMs);
  }
  for (const rec of records) {
    const recMs = Date.parse(rec.timestamp);
    if (Number.isFinite(recMs)) {
      timestamps.push(recMs);
    }
  }
  if (timestamps.length === 0) return 1;
  const earliestMs = Math.min(...timestamps);
  const diffDays = Math.floor((now.getTime() - earliestMs) / (1000 * 60 * 60 * 24));
  return Math.max(1, diffDays + 1);
}
