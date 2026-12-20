import { HeightUnit, MeasurementRecord, UserProfile, WeightUnit } from '../types';

export const KG_TO_LB = 2.20462262185;
export const KG_TO_ST = 0.15747304441777;
export const CM_TO_INCH = 0.3937007874;
const DAY_MS = 24 * 60 * 60 * 1000;

export interface FormatWeightOptions {
  decimals?: number;
  signed?: boolean;
  privacyMode?: boolean;
  includeUnit?: boolean;
}

export const getWeightUnitLabel = (unit: WeightUnit): string => unit;

export const getHeightUnitLabel = (unit: HeightUnit): string =>
  unit === 'ft' ? 'ft/in' : 'cm';

export const convertWeightFromKg = (weightKg: number, unit: WeightUnit): number => {
  if (!Number.isFinite(weightKg)) return 0;
  switch (unit) {
    case 'lb':
      return weightKg * KG_TO_LB;
    case 'st':
      return weightKg * KG_TO_ST;
    case 'kg':
    default:
      return weightKg;
  }
};

export const convertWeightToKg = (value: number, unit: WeightUnit): number => {
  if (!Number.isFinite(value)) return 0;
  switch (unit) {
    case 'lb':
      return value / KG_TO_LB;
    case 'st':
      return value / KG_TO_ST;
    case 'kg':
    default:
      return value;
  }
};

export const kgToStonesAndPounds = (
  weightKg: number
): { stones: number; pounds: number } => {
  if (!Number.isFinite(weightKg) || weightKg <= 0) {
    return { stones: 0, pounds: 0 };
  }
  const totalPounds = weightKg * KG_TO_LB;
  const stones = Math.floor(totalPounds / 14);
  const pounds = Number((totalPounds - stones * 14).toFixed(1));
  if (pounds >= 14) {
    return { stones: stones + 1, pounds: 0 };
  }
  return { stones, pounds };
};

export const formatWeightValue = (
  weightKg: number,
  unit: WeightUnit = 'kg',
  decimals = 1
): string => {
  const converted = convertWeightFromKg(weightKg, unit);
  return converted.toFixed(decimals);
};

export const formatWeight = (
  weightKg: number,
  unit: WeightUnit = 'kg',
  options: FormatWeightOptions = {}
): string => {
  const {
    decimals = 1,
    signed = false,
    privacyMode = false,
    includeUnit = true
  } = options;

  if (privacyMode) {
    return includeUnit ? `***.** ${unit}` : '***.**';
  }

  const converted = convertWeightFromKg(weightKg, unit);
  const rounded = Number(converted.toFixed(decimals));
  const sign = signed && rounded > 0 ? '+' : '';
  const numStr = rounded.toFixed(decimals);
  return includeUnit ? `${sign}${numStr} ${unit}` : `${sign}${numStr}`;
};

export const formatPtBrNumber = (value: number, decimals = 1): string =>
  value.toFixed(decimals).replace('.', ',');

export const formatWeightPtBr = (
  weightKg: number,
  unit: WeightUnit = 'kg',
  options: FormatWeightOptions = {}
): string => {
  const formatted = formatWeight(weightKg, unit, options);
  return options.privacyMode ? formatted : formatted.replace('.', ',');
};

export const convertHeightCmToFeetInches = (
  heightCm: number
): { feet: number; inches: number } => {
  if (!Number.isFinite(heightCm) || heightCm <= 0) {
    return { feet: 0, inches: 0 };
  }
  const totalInches = Math.round(heightCm * CM_TO_INCH);
  const feet = Math.floor(totalInches / 12);
  const inches = totalInches % 12;
  return { feet, inches };
};

export const convertFeetInchesToCm = (feet: number, inches: number): number => {
  const safeFeet = Number.isFinite(feet) ? Math.max(0, feet) : 0;
  const safeInches = Number.isFinite(inches) ? Math.max(0, inches) : 0;
  const totalInches = safeFeet * 12 + safeInches;
  return Math.round(totalInches / CM_TO_INCH);
};

export const formatHeight = (
  heightCm: number,
  unit: HeightUnit = 'cm'
): string => {
  if (!Number.isFinite(heightCm) || heightCm <= 0) {
    return unit === 'ft' ? `0'0"` : '0 cm';
  }
  if (unit === 'ft') {
    const { feet, inches } = convertHeightCmToFeetInches(heightCm);
    return `${feet}'${inches}"`;
  }
  return `${Math.round(heightCm)} cm`;
};

export const getDaysManagingWeight = (
  user: UserProfile,
  records: MeasurementRecord[],
  now: Date = new Date()
): number => {
  const candidates: number[] = [];

  const createdMs = Date.parse(user.createdAt);
  if (Number.isFinite(createdMs)) {
    candidates.push(createdMs);
  }

  for (const record of records) {
    const recMs = Date.parse(record.timestamp);
    if (Number.isFinite(recMs)) {
      candidates.push(recMs);
    }
  }

  if (candidates.length === 0) return 1;
  const earliestMs = Math.min(...candidates);
  const diffDays = Math.floor((now.getTime() - earliestMs) / DAY_MS);
  return Math.max(1, diffDays + 1);
};

export const getUserInitials = (name: string): string => {
  const trimmed = name.trim();
  if (!trimmed) return '?';
  const parts = trimmed.split(/\s+/).filter(Boolean);
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return `${parts[0].charAt(0)}${parts[parts.length - 1].charAt(0)}`.toUpperCase();
};

export const getGreetingForHour = (hour: number): string => {
  if (hour >= 5 && hour < 12) return 'Bom dia';
  if (hour >= 12 && hour < 18) return 'Boa tarde';
  return 'Boa noite';
};
