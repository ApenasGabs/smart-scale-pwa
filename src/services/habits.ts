import {
  ActivityLevel,
  BodyMeasurementField,
  FastingPlanId,
  FastingSession,
  HabitLogEntry,
  HabitModuleId,
  HeightUnit,
  MealType,
  MeasurementRecord,
  UserProfile
} from '../types';
import { calculateAge } from './bioimpedance';
import { CM_TO_INCH } from './units';

export const ALL_HABIT_MODULES: HabitModuleId[] = [
  'water',
  'measurements',
  'fasting',
  'calories'
];

export const HABIT_MODULE_LABELS: Record<HabitModuleId, string> = {
  water: 'Água',
  measurements: 'Medidas',
  fasting: 'Jejum',
  calories: 'Calorias'
};

export const ACTIVITY_FACTORS: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  moderate: 1.55,
  active: 1.725,
  athlete: 1.9
};

export const FASTING_PLANS: Array<{
  id: FastingPlanId;
  label: string;
  fastHours: number;
  eatHours: number;
}> = [
  { id: '16:8', label: '16:8', fastHours: 16, eatHours: 8 },
  { id: '14:10', label: '14:10', fastHours: 14, eatHours: 10 },
  { id: '18:6', label: '18:6', fastHours: 18, eatHours: 6 },
  { id: 'custom', label: 'Custom', fastHours: 16, eatHours: 8 }
];

export const BODY_MEASUREMENT_FIELDS: Array<{
  type: BodyMeasurementField;
  label: string;
  defaultCm: number;
}> = [
  { type: 'waist_cm', label: 'Cintura', defaultCm: 80 },
  { type: 'hip_cm', label: 'Quadril', defaultCm: 96 },
  { type: 'neck_cm', label: 'Pescoço', defaultCm: 37 },
  { type: 'arm_cm', label: 'Braço', defaultCm: 32 },
  { type: 'thigh_cm', label: 'Coxa', defaultCm: 54 }
];

export const MEAL_OPTIONS: Array<{ id: MealType; label: string; defaultKcal: number }> = [
  { id: 'breakfast', label: 'Café', defaultKcal: 350 },
  { id: 'lunch', label: 'Almoço', defaultKcal: 650 },
  { id: 'dinner', label: 'Jantar', defaultKcal: 550 },
  { id: 'snack', label: 'Lanche', defaultKcal: 200 }
];

const pad2 = (n: number): string => String(Math.floor(n)).padStart(2, '0');

export const getLocalDateKey = (input: string | Date = new Date()): string => {
  const date = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(date.getTime())) {
    const now = new Date();
    return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
  }
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
};

export const formatDurationHms = (totalMs: number): string => {
  const clampedSec = Math.max(0, Math.floor(totalMs / 1000));
  const hours = Math.floor(clampedSec / 3600);
  const minutes = Math.floor((clampedSec % 3600) / 60);
  const seconds = clampedSec % 60;
  return `${pad2(hours)}:${pad2(minutes)}:${pad2(seconds)}`;
};

/**
 * Meta diária de água: ~35 ml por kg de peso atual (ou peso alvo / 70kg fallback).
 */
export const calculateDailyWaterGoalMl = (
  user: UserProfile,
  latestRecord: MeasurementRecord | null
): number => {
  const weightKg =
    latestRecord && latestRecord.metrics.weightKg > 0
      ? latestRecord.metrics.weightKg
      : user.targetWeightKg && user.targetWeightKg > 0
        ? user.targetWeightKg
        : 70;
  return Math.max(1200, Math.round(weightKg * 35));
};

export interface DailyWaterSummary {
  totalMl: number;
  goalMl: number;
  progressPct: number;
  remainingMl: number;
  entries: HabitLogEntry[];
}

export const summarizeDailyWater = (
  habitLogs: HabitLogEntry[],
  goalMl: number,
  dateKey: string = getLocalDateKey()
): DailyWaterSummary => {
  const entries = habitLogs.filter(
    (entry) => entry.type === 'water_ml' && getLocalDateKey(entry.timestamp) === dateKey
  );
  const totalMl = Math.round(entries.reduce((acc, entry) => acc + entry.value, 0));
  const safeGoal = Math.max(1, goalMl);
  const progressPct = Math.min(100, Math.round((totalMl / safeGoal) * 100));
  const remainingMl = Math.max(0, safeGoal - totalMl);
  return { totalMl, goalMl: safeGoal, progressPct, remainingMl, entries };
};

export const getCircumferenceUnitLabel = (heightUnit: HeightUnit): string =>
  heightUnit === 'ft' ? 'in' : 'cm';

export const convertCircumferenceFromCm = (cm: number, heightUnit: HeightUnit): number => {
  if (!Number.isFinite(cm)) return 0;
  return heightUnit === 'ft' ? Number((cm * CM_TO_INCH).toFixed(1)) : Number(cm.toFixed(1));
};

export const convertCircumferenceToCm = (value: number, heightUnit: HeightUnit): number => {
  if (!Number.isFinite(value)) return 0;
  return heightUnit === 'ft' ? Number((value / CM_TO_INCH).toFixed(1)) : Number(value.toFixed(1));
};

export const formatCircumference = (cm: number, heightUnit: HeightUnit = 'cm'): string => {
  const converted = convertCircumferenceFromCm(cm, heightUnit);
  return `${converted.toFixed(1)} ${getCircumferenceUnitLabel(heightUnit)}`;
};

export interface BodyMeasurementSnapshot {
  type: BodyMeasurementField;
  label: string;
  latest?: HabitLogEntry;
  previous?: HabitLogEntry;
  deltaCm: number | null;
}

export const getBodyMeasurementSnapshots = (
  habitLogs: HabitLogEntry[]
): BodyMeasurementSnapshot[] => {
  return BODY_MEASUREMENT_FIELDS.map((field) => {
    const matching = habitLogs
      .filter((entry) => entry.type === field.type)
      .sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp));
    const latest = matching[0];
    const previous = matching[1];
    const deltaCm =
      latest && previous ? Number((latest.value - previous.value).toFixed(1)) : null;
    return {
      type: field.type,
      label: field.label,
      latest,
      previous,
      deltaCm
    };
  });
};

export interface FastingProgress {
  elapsedMs: number;
  targetMs: number;
  remainingMs: number;
  progressPct: number;
  isGoalReached: boolean;
  formattedElapsed: string;
  formattedRemaining: string;
}

export const computeFastingProgress = (
  session: FastingSession,
  nowMs: number = Date.now()
): FastingProgress => {
  const startMs = Date.parse(session.startTime);
  const endRefMs =
    session.status === 'completed' && session.endTime
      ? Date.parse(session.endTime)
      : nowMs;
  const elapsedMs = Number.isFinite(startMs) && Number.isFinite(endRefMs)
    ? Math.max(0, endRefMs - startMs)
    : 0;
  const targetMs = Math.max(1, session.targetHours) * 3600 * 1000;
  const remainingMs = Math.max(0, targetMs - elapsedMs);
  const progressPct = Math.min(100, Math.round((elapsedMs / targetMs) * 100));
  return {
    elapsedMs,
    targetMs,
    remainingMs,
    progressPct,
    isGoalReached: elapsedMs >= targetMs,
    formattedElapsed: formatDurationHms(elapsedMs),
    formattedRemaining: formatDurationHms(remainingMs)
  };
};

export const calculateDailyCalorieGoal = (
  user: UserProfile,
  latestRecord: MeasurementRecord | null
): { bmrKcal: number; tdeeKcal: number; factor: number } => {
  const factor = ACTIVITY_FACTORS[user.activityLevel] ?? 1.55;
  let bmrKcal = latestRecord?.metrics.bmrKcal.value ?? 0;

  if (!Number.isFinite(bmrKcal) || bmrKcal <= 0) {
    const weightKg =
      latestRecord && latestRecord.metrics.weightKg > 0
        ? latestRecord.metrics.weightKg
        : user.targetWeightKg && user.targetWeightKg > 0
          ? user.targetWeightKg
          : 70;
    const age = calculateAge(user.birthDate);
    const genderOffset = user.gender === 'male' ? 5 : -161;
    bmrKcal = Math.max(1000, Math.round(10 * weightKg + 6.25 * user.heightCm - 5 * age + genderOffset));
  }

  return {
    bmrKcal: Math.round(bmrKcal),
    tdeeKcal: Math.round(bmrKcal * factor),
    factor
  };
};

export interface DailyCaloriesSummary {
  totalKcal: number;
  goalKcal: number;
  remainingKcal: number;
  progressPct: number;
  byMeal: Record<MealType, number>;
  entries: HabitLogEntry[];
}

export const summarizeDailyCalories = (
  habitLogs: HabitLogEntry[],
  goalKcal: number,
  dateKey: string = getLocalDateKey()
): DailyCaloriesSummary => {
  const entries = habitLogs.filter(
    (entry) => entry.type === 'calories_kcal' && getLocalDateKey(entry.timestamp) === dateKey
  );
  const byMeal: Record<MealType, number> = {
    breakfast: 0,
    lunch: 0,
    dinner: 0,
    snack: 0
  };
  let totalKcal = 0;
  for (const entry of entries) {
    totalKcal += entry.value;
    const meal: MealType = entry.mealType ?? 'snack';
    byMeal[meal] += entry.value;
  }
  totalKcal = Math.round(totalKcal);
  const safeGoal = Math.max(1, goalKcal);
  return {
    totalKcal,
    goalKcal: safeGoal,
    remainingKcal: Math.max(0, safeGoal - totalKcal),
    progressPct: Math.min(100, Math.round((totalKcal / safeGoal) * 100)),
    byMeal,
    entries
  };
};
