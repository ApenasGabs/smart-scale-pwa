import {
  ActivityLevel,
  CircumferenceType,
  FastingPlanId,
  FastingSession,
  HabitLogEntry,
  HabitModuleId,
  HabitPreferences,
  HeightUnit,
  MealType,
  MeasurementRecord,
  UserProfile
} from '../types';
import { calculateAge } from './bioimpedance';
import { CM_TO_INCH } from './units';

export const DEFAULT_HABIT_PREFERENCES: HabitPreferences = {
  enabledModules: {
    water: true,
    measurements: true,
    fasting: true,
    calories: true
  }
};

export const HABIT_MODULE_META: Record<
  HabitModuleId,
  { id: HabitModuleId; label: string; description: string }
> = {
  water: {
    id: 'water',
    label: 'Beber Água',
    description: 'Meta dinâmica (~35 ml/kg) com atalhos rápidos'
  },
  measurements: {
    id: 'measurements',
    label: 'Medidas Corporais',
    description: 'Cintura, quadril, pescoço, braço e coxa'
  },
  fasting: {
    id: 'fasting',
    label: 'Jejum Intermitente',
    description: 'Cronômetro persistente (16:8, 14:10, 18:6, custom)'
  },
  calories: {
    id: 'calories',
    label: 'Calorias',
    description: 'Meta baseada na TMB + atividade e refeições'
  }
};

// -------------------- 1. Beber Água --------------------

export const WATER_ML_PER_KG = 35;
export const DEFAULT_FALLBACK_WEIGHT_KG = 70;

export const calculateDailyWaterGoalMl = (weightKg?: number | null): number => {
  const safeWeight =
    typeof weightKg === 'number' && Number.isFinite(weightKg) && weightKg > 0
      ? weightKg
      : DEFAULT_FALLBACK_WEIGHT_KG;
  const raw = Math.round(safeWeight * WATER_ML_PER_KG);
  return Math.min(5000, Math.max(1200, raw));
};

export interface WaterDaySummary {
  totalMl: number;
  goalMl: number;
  progressPct: number;
  entries: HabitLogEntry[];
}

export const summarizeWaterForDate = (
  logs: HabitLogEntry[],
  dateStr: string,
  goalMl: number
): WaterDaySummary => {
  const entries = logs.filter(
    (e) => e.type === 'water_ml' && e.timestamp.slice(0, 10) === dateStr
  );
  const totalMl = entries.reduce((sum, e) => sum + e.value, 0);
  const progressPct = goalMl > 0 ? Math.min(100, Math.round((totalMl / goalMl) * 100)) : 0;
  return { totalMl, goalMl, progressPct, entries };
};

// -------------------- 2. Medidas Corporais --------------------

export const CIRCUMFERENCE_TYPES: CircumferenceType[] = [
  'waist_cm',
  'hip_cm',
  'neck_cm',
  'arm_cm',
  'thigh_cm'
];

export const CIRCUMFERENCE_META: Record<
  CircumferenceType,
  { label: string; shortLabel: string; defaultCm: number; minCm: number; maxCm: number }
> = {
  waist_cm: { label: 'Cintura', shortLabel: 'Cintura', defaultCm: 80, minCm: 40, maxCm: 220 },
  hip_cm: { label: 'Quadril', shortLabel: 'Quadril', defaultCm: 95, minCm: 45, maxCm: 230 },
  neck_cm: { label: 'Pescoço', shortLabel: 'Pescoço', defaultCm: 36, minCm: 20, maxCm: 80 },
  arm_cm: { label: 'Braço', shortLabel: 'Braço', defaultCm: 31, minCm: 15, maxCm: 80 },
  thigh_cm: { label: 'Coxa', shortLabel: 'Coxa', defaultCm: 54, minCm: 25, maxCm: 120 }
};

export const isCircumferenceType = (type: string): type is CircumferenceType =>
  (CIRCUMFERENCE_TYPES as string[]).includes(type);

export const getCircumferenceUnitLabel = (heightUnit: HeightUnit): string =>
  heightUnit === 'ft' ? 'in' : 'cm';

export const convertCircumferenceFromCm = (valueCm: number, heightUnit: HeightUnit): number => {
  if (!Number.isFinite(valueCm)) return 0;
  return heightUnit === 'ft' ? valueCm * CM_TO_INCH : valueCm;
};

export const convertCircumferenceToCm = (value: number, heightUnit: HeightUnit): number => {
  if (!Number.isFinite(value)) return 0;
  return heightUnit === 'ft' ? value / CM_TO_INCH : value;
};

export const formatCircumference = (valueCm: number, heightUnit: HeightUnit = 'cm'): string => {
  const converted = convertCircumferenceFromCm(valueCm, heightUnit);
  const unit = getCircumferenceUnitLabel(heightUnit);
  return `${converted.toFixed(1)} ${unit}`;
};

export const getLatestCircumferences = (
  logs: HabitLogEntry[]
): Partial<Record<CircumferenceType, HabitLogEntry>> => {
  const latest: Partial<Record<CircumferenceType, HabitLogEntry>> = {};
  for (const entry of logs) {
    if (!isCircumferenceType(entry.type)) continue;
    const current = latest[entry.type];
    if (!current || entry.timestamp > current.timestamp) {
      latest[entry.type] = entry;
    }
  }
  return latest;
};

// -------------------- 3. Jejum Intermitente --------------------

export interface FastingPlan {
  id: FastingPlanId;
  label: string;
  fastingHours: number;
  eatingHours: number;
  description: string;
}

export const FASTING_PLANS: FastingPlan[] = [
  { id: '16:8', label: '16:8', fastingHours: 16, eatingHours: 8, description: '16h jejum • 8h janela' },
  { id: '14:10', label: '14:10', fastingHours: 14, eatingHours: 10, description: '14h jejum • 10h janela' },
  { id: '18:6', label: '18:6', fastingHours: 18, eatingHours: 6, description: '18h jejum • 6h janela' },
  { id: 'custom', label: 'Custom', fastingHours: 16, eatingHours: 8, description: 'Duração personalizada' }
];

export const formatDurationHMS = (ms: number): string => {
  const safeSeconds = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(safeSeconds / 3600);
  const minutes = Math.floor((safeSeconds % 3600) / 60);
  const seconds = safeSeconds % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
};

export interface FastingProgress {
  elapsedMs: number;
  remainingMs: number;
  elapsedFormatted: string;
  remainingFormatted: string;
  progressPct: number;
  isGoalReached: boolean;
  estimatedEndTime: string;
}

export const computeFastingProgress = (
  session: FastingSession,
  nowMs: number = Date.now()
): FastingProgress => {
  const startMs = Date.parse(session.startTime);
  const safeStartMs = Number.isFinite(startMs) ? startMs : nowMs;
  const targetMs = Math.max(1, session.targetHours) * 3600 * 1000;
  const elapsedMs = Math.max(0, nowMs - safeStartMs);
  const remainingMs = Math.max(0, targetMs - elapsedMs);
  const progressPct = Math.min(100, Math.round((elapsedMs / targetMs) * 100));

  return {
    elapsedMs,
    remainingMs,
    elapsedFormatted: formatDurationHMS(elapsedMs),
    remainingFormatted: formatDurationHMS(remainingMs),
    progressPct,
    isGoalReached: elapsedMs >= targetMs,
    estimatedEndTime: new Date(safeStartMs + targetMs).toISOString()
  };
};

// -------------------- 4. Calorias --------------------

export const ACTIVITY_FACTORS: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  moderate: 1.55,
  active: 1.725,
  athlete: 1.9
};

export const MEAL_META: Record<
  MealType,
  { id: MealType; label: string; defaultKcal: number }
> = {
  breakfast: { id: 'breakfast', label: 'Café', defaultKcal: 350 },
  lunch: { id: 'lunch', label: 'Almoço', defaultKcal: 650 },
  dinner: { id: 'dinner', label: 'Jantar', defaultKcal: 550 },
  snack: { id: 'snack', label: 'Lanche', defaultKcal: 200 }
};

export const calculateDailyCalorieGoal = (
  user: UserProfile,
  latestRecord?: MeasurementRecord | null
): number => {
  let bmr = latestRecord?.metrics.bmrKcal?.value;
  if (typeof bmr !== 'number' || !Number.isFinite(bmr) || bmr <= 0) {
    const weight =
      latestRecord?.metrics.weightKg ?? user.targetWeightKg ?? DEFAULT_FALLBACK_WEIGHT_KG;
    const age = calculateAge(user.birthDate);
    const genderOffset = user.gender === 'male' ? 5 : -161;
    bmr = 10 * weight + 6.25 * user.heightCm - 5 * age + genderOffset;
  }
  const factor = ACTIVITY_FACTORS[user.activityLevel] ?? ACTIVITY_FACTORS.moderate;
  return Math.max(1000, Math.round(bmr * factor));
};

export interface CaloriesDaySummary {
  totalKcal: number;
  goalKcal: number;
  remainingKcal: number;
  progressPct: number;
  byMeal: Record<MealType, number>;
  entries: HabitLogEntry[];
}

export const summarizeCaloriesForDate = (
  logs: HabitLogEntry[],
  dateStr: string,
  goalKcal: number
): CaloriesDaySummary => {
  const entries = logs.filter(
    (e) => e.type === 'calories_kcal' && e.timestamp.slice(0, 10) === dateStr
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
    const meal: MealType = entry.meal ?? 'snack';
    byMeal[meal] += entry.value;
  }
  const progressPct = goalKcal > 0 ? Math.min(100, Math.round((totalKcal / goalKcal) * 100)) : 0;
  return {
    totalKcal,
    goalKcal,
    remainingKcal: Math.max(0, goalKcal - totalKcal),
    progressPct,
    byMeal,
    entries
  };
};
