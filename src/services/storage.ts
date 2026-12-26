import {
  UserProfile,
  MeasurementRecord,
  BodyMetrics,
  MetricDetail,
  ProfileSnapshot,
  AppSettings,
  HabitLogEntry,
  HabitModuleId,
  FastingPlanId,
  FastingSession,
  WeightUnit,
  HeightUnit,
  ThemeMode,
  ChartPeriod,
  ReminderPreferences
} from '../types';
import { calculateAge, calculateMetrics, classifyBodyType } from './bioimpedance';
import { ALL_HABIT_MODULES } from './habits';
import { parseSpreadsheetInput, SpreadsheetCell } from './okokSpreadsheet';
import { normalizeGlassOpacity } from '../styles/tokens';

const STORAGE_KEYS = {
  USERS: 'smart_scale_users',
  ACTIVE_USER_ID: 'smart_scale_active_user_id',
  MEASUREMENTS: 'smart_scale_measurements',
  SETTINGS: 'smart_scale_settings',
  HABIT_LOGS: 'smart_scale_habit_logs',
  FASTING_SESSIONS: 'smart_scale_fasting_sessions',
  HABIT_MODULES: 'smart_scale_habit_modules'
};

const DEFAULT_REMINDERS: ReminderPreferences = {
  weighInEnabled: false,
  weighInTime: '07:30',
  hydrationEnabled: false,
  hydrationIntervalHours: 2,
  hydrationStartTime: '08:00',
  hydrationEndTime: '21:00'
};

const DEFAULT_SETTINGS: AppSettings = {
  privacyMode: false,
  weightUnit: 'kg',
  heightUnit: 'cm',
  themeMode: 'system',
  glassEnabled: false,
  glassOpacity: null,
  defaultChartPeriod: '90d',
  reminders: { ...DEFAULT_REMINDERS }
};

const isWeightUnit = (val: unknown): val is WeightUnit =>
  val === 'kg' || val === 'lb' || val === 'st';

const isHeightUnit = (val: unknown): val is HeightUnit =>
  val === 'cm' || val === 'ft';

const isThemeMode = (val: unknown): val is ThemeMode =>
  val === 'light' || val === 'dark' || val === 'system';

const isChartPeriod = (val: unknown): val is ChartPeriod =>
  val === '30d' || val === '90d' || val === '1y' || val === 'all';

import { OKOK_CSV_HEADERS } from '../shared/sheetsSchema';

export { OKOK_CSV_HEADERS };

const MAX_MEASUREMENTS = 2000;

export interface OkokImportResult {
  importedCount: number;
  skippedCount: number;
  invalidCount: number;
  totalParsed: number;
  importedRecords: MeasurementRecord[];
}

const DEFAULT_USER: UserProfile = {
  id: 'default-user',
  name: 'Meu Perfil',
  gender: 'male',
  heightCm: 175,
  birthDate: '1995-06-15',
  activityLevel: 'moderate',
  targetWeightKg: 72.0,
  createdAt: new Date().toISOString()
};

const pad2 = (n: number): string => String(n).padStart(2, '0');

const formatCsvDateParts = (isoTimestamp: string): { date: string; time: string } => {
  const parsed = new Date(isoTimestamp);
  if (Number.isNaN(parsed.getTime())) {
    return { date: '', time: '' };
  }
  const date = `${parsed.getFullYear()}-${pad2(parsed.getMonth() + 1)}-${pad2(parsed.getDate())}`;
  const time = `${pad2(parsed.getHours())}:${pad2(parsed.getMinutes())}:${pad2(parsed.getSeconds())}`;
  return { date, time };
};

const escapeCsvCell = (value: string | number | undefined): string => {
  if (value === undefined || value === null) return '';
  const str = String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
};

const normalizeHeader = (raw: SpreadsheetCell): string => {
  return String(raw ?? '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ');
};

type OkokFieldKey =
  | 'date'
  | 'time'
  | 'datetime'
  | 'weightKg'
  | 'bmi'
  | 'bodyFatPercentage'
  | 'fatMassKg'
  | 'obesityPercentage'
  | 'musclePercentage'
  | 'muscleMassKg'
  | 'skeletalMusclePercentage'
  | 'skeletalMuscleMassKg'
  | 'proteinPercentage'
  | 'waterPercentage'
  | 'waterLiters'
  | 'bmrKcal'
  | 'boneMassKg'
  | 'metabolicAge'
  | 'leanBodyMassKg'
  | 'visceralFat'
  | 'impedanceOhms'
  | 'age'
  | 'heightCm'
  | 'targetWeightKg'
  | 'weightGoalDeltaKg';

const HEADER_ALIASES: Record<string, OkokFieldKey> = {
  // Date / Time
  data: 'date',
  date: 'date',
  fecha: 'date',
  tempo: 'time',
  hora: 'time',
  time: 'time',
  datetime: 'datetime',
  'data e hora': 'datetime',
  'data/hora': 'datetime',
  timestamp: 'datetime',

  // Weight
  'peso (kg)': 'weightKg',
  'peso(kg)': 'weightKg',
  peso: 'weightKg',
  'weight (kg)': 'weightKg',
  'weight(kg)': 'weightKg',
  weight: 'weightKg',
  weight_kg: 'weightKg',

  // BMI
  imc: 'bmi',
  bmi: 'bmi',

  // Body fat %
  'percentagem de gordura (%)': 'bodyFatPercentage',
  'percentagem de gordura(%)': 'bodyFatPercentage',
  'percentagem de gordura': 'bodyFatPercentage',
  'percentual de gordura (%)': 'bodyFatPercentage',
  'percentual de gordura': 'bodyFatPercentage',
  'gordura corporal (%)': 'bodyFatPercentage',
  'gordura (%)': 'bodyFatPercentage',
  'body fat (%)': 'bodyFatPercentage',
  'body fat(%)': 'bodyFatPercentage',
  'fat (%)': 'bodyFatPercentage',
  'fat(%)': 'bodyFatPercentage',
  fat_percentage: 'bodyFatPercentage',

  // Fat mass kg
  'peso da gordura (kg)': 'fatMassKg',
  'peso da gordura(kg)': 'fatMassKg',
  'peso da gordura': 'fatMassKg',
  'massa gorda (kg)': 'fatMassKg',
  'fat mass (kg)': 'fatMassKg',
  'fat mass(kg)': 'fatMassKg',
  fat_mass_kg: 'fatMassKg',

  // Obesity %
  'obesidade (%)': 'obesityPercentage',
  'obesidade(%)': 'obesityPercentage',
  obesidade: 'obesityPercentage',
  'obesity (%)': 'obesityPercentage',
  'obesity(%)': 'obesityPercentage',
  obesity: 'obesityPercentage',
  obesity_percentage: 'obesityPercentage',

  // Muscle %
  'registro de massa muscular (%)': 'musclePercentage',
  'registro de massa muscular(%)': 'musclePercentage',
  'registro de massa muscular': 'musclePercentage',
  'taxa de massa muscular (%)': 'musclePercentage',
  'massa muscular (%)': 'musclePercentage',
  'muscle (%)': 'musclePercentage',
  'muscle(%)': 'musclePercentage',
  'muscle rate (%)': 'musclePercentage',
  'muscle rate(%)': 'musclePercentage',
  muscle_percentage: 'musclePercentage',

  // Muscle mass kg
  'peso da massa muscular (kg)': 'muscleMassKg',
  'peso da massa muscular(kg)': 'muscleMassKg',
  'peso da massa muscular': 'muscleMassKg',
  'massa muscular (kg)': 'muscleMassKg',
  'muscle mass (kg)': 'muscleMassKg',
  'muscle mass(kg)': 'muscleMassKg',
  muscle_kg: 'muscleMassKg',

  // Skeletal muscle %
  'percentual da massa muscular esqueletica (%)': 'skeletalMusclePercentage',
  'percentual da massa muscular esqueletica(%)': 'skeletalMusclePercentage',
  'percentual da massa muscular esqueletica': 'skeletalMusclePercentage',
  'massa muscular esqueletica (%)': 'skeletalMusclePercentage',
  'skeletal muscle (%)': 'skeletalMusclePercentage',
  'skeletal muscle(%)': 'skeletalMusclePercentage',
  skeletal_muscle_percentage: 'skeletalMusclePercentage',

  // Skeletal muscle kg
  'peso da massa muscular esqueletica (kg)': 'skeletalMuscleMassKg',
  'peso da massa muscular esqueletica(kg)': 'skeletalMuscleMassKg',
  'peso da massa muscular esqueletica': 'skeletalMuscleMassKg',
  'massa muscular esqueletica (kg)': 'skeletalMuscleMassKg',
  'skeletal muscle mass (kg)': 'skeletalMuscleMassKg',
  'skeletal muscle mass(kg)': 'skeletalMuscleMassKg',
  skeletal_muscle_kg: 'skeletalMuscleMassKg',

  // Protein %
  'proteina (%)': 'proteinPercentage',
  'proteina(%)': 'proteinPercentage',
  proteina: 'proteinPercentage',
  'protein (%)': 'proteinPercentage',
  'protein(%)': 'proteinPercentage',
  protein_percentage: 'proteinPercentage',

  // Water %
  'agua (%)': 'waterPercentage',
  'agua(%)': 'waterPercentage',
  agua: 'waterPercentage',
  'agua corporal (%)': 'waterPercentage',
  'water (%)': 'waterPercentage',
  'water(%)': 'waterPercentage',
  'body water (%)': 'waterPercentage',
  'body water(%)': 'waterPercentage',
  water_percentage: 'waterPercentage',

  // Water liters / mass
  'peso da agua (kg)': 'waterLiters',
  'peso da agua(kg)': 'waterLiters',
  'peso da agua': 'waterLiters',
  'peso da agua (l)': 'waterLiters',
  'peso da agua (kg/l)': 'waterLiters',
  'volume de agua (l)': 'waterLiters',
  'water mass (kg)': 'waterLiters',
  'water mass(kg)': 'waterLiters',
  'water (kg)': 'waterLiters',
  'water(kg)': 'waterLiters',
  water_liters: 'waterLiters',

  // BMR
  'metabolismo (kcal)': 'bmrKcal',
  'metabolismo(kcal)': 'bmrKcal',
  'metabolismo basal': 'bmrKcal',
  metabolismo: 'bmrKcal',
  tmb: 'bmrKcal',
  'bmr (kcal)': 'bmrKcal',
  'bmr(kcal)': 'bmrKcal',
  bmr: 'bmrKcal',
  bmr_kcal: 'bmrKcal',

  // Bone mass
  'ossos (kg)': 'boneMassKg',
  'ossos(kg)': 'boneMassKg',
  ossos: 'boneMassKg',
  'massa ossea (kg)': 'boneMassKg',
  'bone mass (kg)': 'boneMassKg',
  'bone mass(kg)': 'boneMassKg',
  'bone (kg)': 'boneMassKg',
  bone_kg: 'boneMassKg',

  // Metabolic age
  'idade metabolica': 'metabolicAge',
  'metabolic age': 'metabolicAge',
  metabolic_age: 'metabolicAge',

  // LBM
  'lbm (kg)': 'leanBodyMassKg',
  'lbm(kg)': 'leanBodyMassKg',
  lbm: 'leanBodyMassKg',
  'massa livre de gordura (kg)': 'leanBodyMassKg',
  'massa magra (kg)': 'leanBodyMassKg',
  'lean body mass (kg)': 'leanBodyMassKg',
  'lean body mass(kg)': 'leanBodyMassKg',
  lean_body_mass_kg: 'leanBodyMassKg',

  // Visceral fat
  'gordura visceral': 'visceralFat',
  'visceral fat': 'visceralFat',
  visceral_fat: 'visceralFat',

  // Impedance
  impedancia: 'impedanceOhms',
  'impedancia (ω)': 'impedanceOhms',
  'impedancia (ohm)': 'impedanceOhms',
  'impedancia (ohms)': 'impedanceOhms',
  impedance: 'impedanceOhms',
  impedance_ohms: 'impedanceOhms',

  // Snapshot profile fields
  idade: 'age',
  age: 'age',
  'altura (cm)': 'heightCm',
  'altura(cm)': 'heightCm',
  altura: 'heightCm',
  'height (cm)': 'heightCm',
  'height(cm)': 'heightCm',
  height_cm: 'heightCm',
  'peso objetivo (kg)': 'targetWeightKg',
  'peso objetivo(kg)': 'targetWeightKg',
  'peso objetivo': 'targetWeightKg',
  'meta de peso (kg)': 'targetWeightKg',
  'target weight (kg)': 'targetWeightKg',
  'target weight(kg)': 'targetWeightKg',
  target_weight_kg: 'targetWeightKg',
  'objetivo (kg)': 'weightGoalDeltaKg',
  'objetivo(kg)': 'weightGoalDeltaKg',
  objetivo: 'weightGoalDeltaKg',
  'goal (kg)': 'weightGoalDeltaKg',
  'goal(kg)': 'weightGoalDeltaKg',
  weight_goal_delta_kg: 'weightGoalDeltaKg'
};

const resolveHeaderField = (raw: SpreadsheetCell): OkokFieldKey | null => {
  const norm = normalizeHeader(raw);
  if (!norm) return null;
  if (HEADER_ALIASES[norm]) return HEADER_ALIASES[norm];
  const compact = norm.replace(/[_\s]+/g, ' ');
  if (HEADER_ALIASES[compact]) return HEADER_ALIASES[compact];
  return null;
};

export const parseOptionalNumber = (raw: SpreadsheetCell | undefined): number | undefined => {
  if (raw === undefined || raw === null || typeof raw === 'boolean') return undefined;
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? raw : undefined;
  }

  let str = String(raw).trim();
  if (!str || str === '-' || str === '--' || /^n\/?a$/i.test(str)) {
    return undefined;
  }

  str = str
    .replace(/\s*(kg|kcal|cm|pts|anos|ohms?|ω|%)\s*$/i, '')
    .replace(/\s+/g, '');

  if (str.includes(',') && str.includes('.')) {
    if (str.lastIndexOf(',') > str.lastIndexOf('.')) {
      str = str.replace(/\./g, '').replace(',', '.');
    } else {
      str = str.replace(/,/g, '');
    }
  } else if (/^[+-]?\d+,\d+$/.test(str)) {
    str = str.replace(',', '.');
  }

  const num = Number(str);
  return Number.isFinite(num) ? num : undefined;
};

const excelSerialToDateParts = (
  serial: number,
  is1904DateMode: boolean
): { year: number; month: number; day: number; hour: number; minute: number; second: number } => {
  const days = Math.floor(serial);
  const frac = serial - days;
  const baseUtc = is1904DateMode ? Date.UTC(1904, 0, 1) : Date.UTC(1899, 11, 30);
  const dateObj = new Date(baseUtc + days * 86400000);
  const totalSec = Math.round(frac * 86400);
  const hour = Math.floor(totalSec / 3600) % 24;
  const minute = Math.floor((totalSec % 3600) / 60);
  const second = totalSec % 60;

  return {
    year: dateObj.getUTCFullYear(),
    month: dateObj.getUTCMonth() + 1,
    day: dateObj.getUTCDate(),
    hour,
    minute,
    second
  };
};

const parseTimeParts = (
  rawTime: SpreadsheetCell | undefined
): { hour: number; minute: number; second: number } | null => {
  if (rawTime === undefined || rawTime === null || typeof rawTime === 'boolean') return null;

  if (typeof rawTime === 'number' && Number.isFinite(rawTime)) {
    const frac = rawTime >= 1 ? rawTime - Math.floor(rawTime) : rawTime;
    const totalSec = Math.round(Math.max(0, frac) * 86400);
    return {
      hour: Math.floor(totalSec / 3600) % 24,
      minute: Math.floor((totalSec % 3600) / 60),
      second: totalSec % 60
    };
  }

  const str = String(rawTime).trim();
  if (!str) return null;

  const numVal = Number(str);
  if (Number.isFinite(numVal) && numVal >= 0 && numVal < 1 && !str.includes(':')) {
    const totalSec = Math.round(numVal * 86400);
    return {
      hour: Math.floor(totalSec / 3600) % 24,
      minute: Math.floor((totalSec % 3600) / 60),
      second: totalSec % 60
    };
  }

  const match = str.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?(?:\s*(am|pm))?$/i);
  if (!match) return null;

  let hour = Number(match[1]);
  const minute = Number(match[2]);
  const second = match[3] ? Number(match[3]) : 0;
  const meridiem = match[4]?.toLowerCase();

  if (meridiem === 'pm' && hour < 12) hour += 12;
  if (meridiem === 'am' && hour === 12) hour = 0;

  if (hour > 23 || minute > 59 || second > 59) return null;
  return { hour, minute, second };
};

export const parseRowTimestamp = (
  dateCell: SpreadsheetCell | undefined,
  timeCell: SpreadsheetCell | undefined,
  datetimeCell: SpreadsheetCell | undefined,
  is1904DateMode: boolean
): Date | null => {
  if (datetimeCell !== undefined && datetimeCell !== null && String(datetimeCell).trim() !== '') {
    if (typeof datetimeCell === 'number' && datetimeCell > 20000 && datetimeCell < 100000) {
      const p = excelSerialToDateParts(datetimeCell, is1904DateMode);
      return new Date(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
    }
    const dtStr = String(datetimeCell).trim();
    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(dtStr) && /(Z|[+-]\d{2}:?\d{2})$/i.test(dtStr)) {
      const isoDate = new Date(dtStr);
      if (!Number.isNaN(isoDate.getTime())) return isoDate;
    }
    const combinedMatch = dtStr.match(
      /^(\d{4}[/-]\d{1,2}[/-]\d{1,2}|\d{1,2}[/-]\d{1,2}[/-]\d{4})[\sT]+(\d{1,2}:\d{2}(?::\d{2})?(?:\s*(?:am|pm))?)$/i
    );
    if (combinedMatch) {
      return parseRowTimestamp(combinedMatch[1], combinedMatch[2], undefined, is1904DateMode);
    }
    const fallback = new Date(dtStr);
    if (!Number.isNaN(fallback.getTime())) return fallback;
  }

  if (dateCell === undefined || dateCell === null || String(dateCell).trim() === '') {
    return null;
  }

  const parsedTime = parseTimeParts(timeCell);

  if (typeof dateCell === 'number' && dateCell > 20000 && dateCell < 100000) {
    const p = excelSerialToDateParts(dateCell, is1904DateMode);
    const hour = parsedTime ? parsedTime.hour : p.hour;
    const minute = parsedTime ? parsedTime.minute : p.minute;
    const second = parsedTime ? parsedTime.second : p.second;
    return new Date(p.year, p.month - 1, p.day, hour, minute, second);
  }

  const dateStr = String(dateCell).trim();

  // Check if pure numeric string representing Excel serial
  const serialNum = Number(dateStr);
  if (Number.isFinite(serialNum) && serialNum > 20000 && serialNum < 100000 && /^\d+(\.\d+)?$/.test(dateStr)) {
    const p = excelSerialToDateParts(serialNum, is1904DateMode);
    const hour = parsedTime ? parsedTime.hour : p.hour;
    const minute = parsedTime ? parsedTime.minute : p.minute;
    const second = parsedTime ? parsedTime.second : p.second;
    return new Date(p.year, p.month - 1, p.day, hour, minute, second);
  }

  // ISO with explicit Z or offset
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(dateStr) && /(Z|[+-]\d{2}:?\d{2})$/i.test(dateStr)) {
    const d = new Date(dateStr);
    return Number.isNaN(d.getTime()) ? null : d;
  }

  // YYYY-MM-DD or YYYY/MM/DD [optional time]
  const ymdMatch = dateStr.match(
    /^(\d{4})[/-](\d{1,2})[/-](\d{1,2})(?:[\sT]+(\d{1,2}:\d{2}(?::\d{2})?(?:\s*(?:am|pm))?))?$/i
  );
  if (ymdMatch) {
    const year = Number(ymdMatch[1]);
    const month = Number(ymdMatch[2]);
    const day = Number(ymdMatch[3]);
    const inlineTime = ymdMatch[4] ? parseTimeParts(ymdMatch[4]) : null;
    const t = parsedTime ?? inlineTime ?? { hour: 0, minute: 0, second: 0 };
    const d = new Date(year, month - 1, day, t.hour, t.minute, t.second);
    if (d.getFullYear() === year && d.getMonth() === month - 1 && d.getDate() === day) {
      return d;
    }
    return null;
  }

  // DD/MM/YYYY or DD-MM-YYYY [optional time]
  const dmyMatch = dateStr.match(
    /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})(?:[\sT]+(\d{1,2}:\d{2}(?::\d{2})?(?:\s*(?:am|pm))?))?$/i
  );
  if (dmyMatch) {
    const day = Number(dmyMatch[1]);
    const month = Number(dmyMatch[2]);
    const year = Number(dmyMatch[3]);
    const inlineTime = dmyMatch[4] ? parseTimeParts(dmyMatch[4]) : null;
    const t = parsedTime ?? inlineTime ?? { hour: 0, minute: 0, second: 0 };
    const d = new Date(year, month - 1, day, t.hour, t.minute, t.second);
    if (d.getFullYear() === year && d.getMonth() === month - 1 && d.getDate() === day) {
      return d;
    }
    return null;
  }

  return null;
};

export interface OkokDateRange {
  start: { year: number; month: number; day: number };
  end: { year: number; month: number; day: number };
}

export const extractOkokDateRange = (metadataRows: SpreadsheetCell[][]): OkokDateRange | null => {
  const pattern = /(\d{4})[/-](\d{1,2})[/-](\d{1,2})\s*[~–—]\s*(\d{4})[/-](\d{1,2})[/-](\d{1,2})/;
  for (const row of metadataRows) {
    for (const cell of row) {
      if (cell === null || cell === undefined) continue;
      const match = String(cell).match(pattern);
      if (!match) continue;
      const start = {
        year: Number(match[1]),
        month: Number(match[2]),
        day: Number(match[3])
      };
      const end = {
        year: Number(match[4]),
        month: Number(match[5]),
        day: Number(match[6])
      };
      const startDate = new Date(start.year, start.month - 1, start.day);
      const endDate = new Date(end.year, end.month - 1, end.day);
      const validStart =
        startDate.getFullYear() === start.year &&
        startDate.getMonth() === start.month - 1 &&
        startDate.getDate() === start.day;
      const validEnd =
        endDate.getFullYear() === end.year &&
        endDate.getMonth() === end.month - 1 &&
        endDate.getDate() === end.day;
      if (validStart && validEnd && startDate.getTime() <= endDate.getTime()) {
        return { start, end };
      }
    }
  }
  return null;
};

interface ParsedMonthDay {
  month: number;
  day: number;
  inlineTime: { hour: number; minute: number; second: number } | null;
}

const parseMonthDayCell = (dateCell: SpreadsheetCell | undefined): ParsedMonthDay | null => {
  if (dateCell === undefined || dateCell === null || typeof dateCell !== 'string') {
    return null;
  }
  const str = dateCell.trim();
  const match = str.match(
    /^(\d{1,2})[/-](\d{1,2})(?:[\sT]+(\d{1,2}:\d{2}(?::\d{2})?(?:\s*(?:am|pm))?))?$/i
  );
  if (!match) return null;

  const month = Number(match[1]);
  const day = Number(match[2]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;

  const inlineTime = match[3] ? parseTimeParts(match[3]) : null;
  return { month, day, inlineTime };
};

export interface ImportFeedbackBanner {
  kind: 'success' | 'warning' | 'error';
  message: string;
}

export const buildOkokImportBanner = (
  result: Pick<OkokImportResult, 'totalParsed' | 'importedCount' | 'skippedCount' | 'invalidCount'>,
  source: 'csv' | 'okok' = 'okok'
): ImportFeedbackBanner => {
  if (result.totalParsed === 0) {
    return {
      kind: 'error',
      message:
        source === 'csv'
          ? 'Nenhum registro válido encontrado. Verifique se o arquivo CSV foi exportado por este app.'
          : 'Nenhum registro válido encontrado. Verifique se o arquivo é uma planilha OKOK (.xls ou .csv).'
    };
  }

  if (result.importedCount === 0 && result.skippedCount === 0 && result.invalidCount > 0) {
    return {
      kind: 'error',
      message: `Nenhuma pesagem importada: ${result.invalidCount} linha(s) inválida(s). Verifique o formato do arquivo.`
    };
  }

  if (result.importedCount === 0 && result.skippedCount > 0) {
    const extraInvalid =
      result.invalidCount > 0 ? ` · ${result.invalidCount} linha(s) inválida(s)` : '';
    return {
      kind: 'warning',
      message: `Nenhuma pesagem nova importada: ${result.skippedCount} registro(s) ignorado(s) por já existirem${extraInvalid}.`
    };
  }

  if (result.invalidCount > 0) {
    return {
      kind: 'warning',
      message: `Importação parcial: ${result.importedCount} importada(s) · ${result.skippedCount} duplicada(s) ignorada(s) · ${result.invalidCount} linha(s) inválida(s).`
    };
  }

  return {
    kind: 'success',
    message: `Importação concluída: ${result.importedCount} importada(s) · ${result.skippedCount} duplicada(s) ignorada(s).`
  };
};

export const getTimestampDedupKey = (isoTimestamp: string): string => {
  const ms = Date.parse(isoTimestamp);
  if (Number.isFinite(ms)) {
    return String(Math.floor(ms / 1000));
  }
  return isoTimestamp.trim();
};

export type OkokCsvColumnKey = (typeof OKOK_CSV_HEADERS)[number];

export const extractOkokCsvRow = (
  r: MeasurementRecord
): Record<OkokCsvColumnKey, string | number | undefined> => {
  const m = r.metrics;
  const { date, time } = formatCsvDateParts(r.timestamp);
  const targetWeight = m.targetWeightKg ?? r.profileSnapshot?.targetWeightKg;
  const goalDelta =
    m.weightGoalDeltaKg !== undefined
      ? m.weightGoalDeltaKg
      : targetWeight !== undefined
        ? Number((m.weightKg - targetWeight).toFixed(1))
        : undefined;
  const musclePercentage =
    m.musclePercentage?.value ??
    (m.muscleMassKg?.value !== undefined && m.weightKg > 0
      ? Number(((m.muscleMassKg.value / m.weightKg) * 100).toFixed(1))
      : undefined);

  return {
    date,
    time,
    weight_kg: m.weightKg,
    bmi: m.bmi?.value,
    fat_percentage: m.bodyFatPercentage?.value,
    fat_mass_kg: m.fatMassKg?.value,
    obesity_percentage: m.obesityPercentage?.value,
    muscle_percentage: musclePercentage,
    muscle_kg: m.muscleMassKg?.value,
    skeletal_muscle_percentage: m.skeletalMusclePercentage?.value,
    skeletal_muscle_kg: m.skeletalMuscleMassKg?.value,
    protein_percentage: m.proteinPercentage?.value,
    water_percentage: m.waterPercentage?.value,
    water_liters: m.waterLiters?.value,
    bmr_kcal: m.bmrKcal?.value,
    bone_kg: m.boneMassKg?.value,
    metabolic_age: m.metabolicAge?.value,
    lean_body_mass_kg: m.leanBodyMassKg?.value,
    age: r.profileSnapshot?.age,
    height_cm: r.profileSnapshot?.heightCm,
    target_weight_kg: targetWeight,
    weight_goal_delta_kg: goalDelta,
    visceral_fat: m.visceralFat?.value,
    impedance_ohms: m.impedanceOhms
  };
};

export type OkokNumericFields = Partial<Record<Exclude<OkokFieldKey, 'date' | 'time' | 'datetime'>, number>>;

export const buildMeasurementFromOkokFields = (
  fields: OkokNumericFields,
  user: UserProfile,
  measurementDate: Date,
  recordId: string,
  notes?: string
): MeasurementRecord | null => {
  const weightKg = fields.weightKg;
  if (weightKg === undefined || weightKg <= 0 || weightKg > 400) {
    return null;
  }

  const rowImpedance = fields.impedanceOhms;
  const rowAge = fields.age;
  const rowHeight = fields.heightCm;
  const rowTargetWeight = fields.targetWeightKg;
  const rowGoalDelta = fields.weightGoalDeltaKg;

  const resolvedHeightCm =
    rowHeight !== undefined && rowHeight >= 50 && rowHeight <= 250
      ? Math.round(rowHeight)
      : user.heightCm;

  const resolvedAge =
    rowAge !== undefined && rowAge >= 5 && rowAge <= 120
      ? Math.round(rowAge)
      : calculateAge(user.birthDate, measurementDate);

  let resolvedTargetWeightKg = user.targetWeightKg;
  if (rowTargetWeight !== undefined && rowTargetWeight > 0) {
    resolvedTargetWeightKg = Number(rowTargetWeight.toFixed(1));
  } else if (rowGoalDelta !== undefined && weightKg - rowGoalDelta > 0) {
    resolvedTargetWeightKg = Number((weightKg - rowGoalDelta).toFixed(1));
  }

  const snapshotUser: UserProfile = {
    ...user,
    heightCm: resolvedHeightCm,
    targetWeightKg: resolvedTargetWeightKg,
    birthDate:
      rowAge !== undefined && rowAge >= 5 && rowAge <= 120
        ? `${measurementDate.getFullYear() - resolvedAge}-01-01`
        : user.birthDate
  };

  const baseline = calculateMetrics(weightKg, rowImpedance, snapshotUser, measurementDate);

  const bmiVal = fields.bmi;
  const fatPctVal = fields.bodyFatPercentage;
  const fatMassVal =
    fields.fatMassKg ??
    (fatPctVal !== undefined ? Number((weightKg * (fatPctVal / 100)).toFixed(1)) : undefined);
  const muscleMassVal = fields.muscleMassKg;
  const musclePctVal =
    fields.musclePercentage ??
    (muscleMassVal !== undefined ? Number(((muscleMassVal / weightKg) * 100).toFixed(1)) : undefined);
  const skeletalKgVal = fields.skeletalMuscleMassKg;
  const skeletalPctVal =
    fields.skeletalMusclePercentage ??
    (skeletalKgVal !== undefined ? Number(((skeletalKgVal / weightKg) * 100).toFixed(1)) : undefined);

  const finalBmi = overrideMetricValue(baseline.bmi, bmiVal, 1);
  const finalFatPct = overrideMetricValue(baseline.bodyFatPercentage, fatPctVal, 1);
  const minFat = user.gender === 'male' ? 10 : 18;
  const maxFat = user.gender === 'male' ? 20 : 28;

  const resolvedGoalDelta =
    rowGoalDelta !== undefined
      ? Number(rowGoalDelta.toFixed(1))
      : baseline.weightGoalDeltaKg;

  const metrics: BodyMetrics = {
    ...baseline,
    weightKg: Number(weightKg.toFixed(1)),
    impedanceOhms: rowImpedance !== undefined ? Math.round(rowImpedance) : baseline.impedanceOhms,
    targetWeightKg: resolvedTargetWeightKg,
    weightGoalDeltaKg: resolvedGoalDelta,
    bmi: finalBmi,
    bodyFatPercentage: finalFatPct,
    fatMassKg: overrideMetricValue(baseline.fatMassKg, fatMassVal, 1),
    obesityPercentage: overrideMetricValue(baseline.obesityPercentage, fields.obesityPercentage, 1),
    musclePercentage: overrideMetricValue(baseline.musclePercentage, musclePctVal, 1),
    muscleMassKg: overrideMetricValue(baseline.muscleMassKg, muscleMassVal, 1),
    skeletalMusclePercentage: overrideMetricValue(
      baseline.skeletalMusclePercentage,
      skeletalPctVal,
      1
    ),
    skeletalMuscleMassKg: overrideMetricValue(baseline.skeletalMuscleMassKg, skeletalKgVal, 1),
    proteinPercentage: overrideMetricValue(baseline.proteinPercentage, fields.proteinPercentage, 1),
    waterPercentage: overrideMetricValue(baseline.waterPercentage, fields.waterPercentage, 1),
    waterLiters: overrideMetricValue(baseline.waterLiters, fields.waterLiters, 1),
    bmrKcal: overrideMetricValue(baseline.bmrKcal, fields.bmrKcal, 0),
    boneMassKg: overrideMetricValue(baseline.boneMassKg, fields.boneMassKg, 1),
    metabolicAge: overrideMetricValue(baseline.metabolicAge, fields.metabolicAge, 0),
    leanBodyMassKg: overrideMetricValue(baseline.leanBodyMassKg, fields.leanBodyMassKg, 1),
    visceralFat: overrideMetricValue(baseline.visceralFat, fields.visceralFat, 0),
    bodyType: classifyBodyType(finalBmi.value, finalFatPct.value, minFat, maxFat)
  };

  const profileSnapshot: ProfileSnapshot = {
    age: resolvedAge,
    heightCm: resolvedHeightCm,
    gender: user.gender,
    targetWeightKg: resolvedTargetWeightKg
  };

  return {
    id: recordId,
    userId: user.id,
    timestamp: measurementDate.toISOString(),
    metrics,
    isStabilized: true,
    notes: notes?.trim() ? notes.trim() : undefined,
    profileSnapshot
  };
};

const overrideMetricValue = (
  base: MetricDetail,
  value: number | undefined,
  decimals = 1
): MetricDetail => {
  if (value === undefined) return base;
  return {
    ...base,
    value: Number(value.toFixed(decimals))
  };
};

const findHeaderRow = (
  rows: SpreadsheetCell[][]
): { headerRowIdx: number; colMap: Map<OkokFieldKey, number> } | null => {
  const maxInspect = Math.min(rows.length, 6);
  let bestIdx = -1;
  let bestMap = new Map<OkokFieldKey, number>();

  for (let i = 0; i < maxInspect; i++) {
    const row = rows[i];
    const map = new Map<OkokFieldKey, number>();
    row.forEach((cell, colIdx) => {
      const field = resolveHeaderField(cell);
      if (field && !map.has(field)) {
        map.set(field, colIdx);
      }
    });

    const hasWeight = map.has('weightKg');
    const hasDate = map.has('date') || map.has('datetime');
    if (hasWeight && hasDate && map.size > bestMap.size) {
      bestIdx = i;
      bestMap = map;
    }
  }

  if (bestIdx < 0) return null;
  return { headerRowIdx: bestIdx, colMap: bestMap };
};

const buildImportedMeasurement = (
  row: SpreadsheetCell[],
  colMap: Map<OkokFieldKey, number>,
  user: UserProfile,
  measurementDate: Date,
  recordId: string
): MeasurementRecord | null => {
  const getCell = (field: OkokFieldKey): SpreadsheetCell | undefined => {
    const idx = colMap.get(field);
    return idx !== undefined ? row[idx] : undefined;
  };
  const getNum = (field: OkokFieldKey): number | undefined => parseOptionalNumber(getCell(field));

  return buildMeasurementFromOkokFields(
    {
      weightKg: getNum('weightKg'),
      bmi: getNum('bmi'),
      bodyFatPercentage: getNum('bodyFatPercentage'),
      fatMassKg: getNum('fatMassKg'),
      obesityPercentage: getNum('obesityPercentage'),
      musclePercentage: getNum('musclePercentage'),
      muscleMassKg: getNum('muscleMassKg'),
      skeletalMusclePercentage: getNum('skeletalMusclePercentage'),
      skeletalMuscleMassKg: getNum('skeletalMuscleMassKg'),
      proteinPercentage: getNum('proteinPercentage'),
      waterPercentage: getNum('waterPercentage'),
      waterLiters: getNum('waterLiters'),
      bmrKcal: getNum('bmrKcal'),
      boneMassKg: getNum('boneMassKg'),
      metabolicAge: getNum('metabolicAge'),
      leanBodyMassKg: getNum('leanBodyMassKg'),
      visceralFat: getNum('visceralFat'),
      impedanceOhms: getNum('impedanceOhms'),
      age: getNum('age'),
      heightCm: getNum('heightCm'),
      targetWeightKg: getNum('targetWeightKg'),
      weightGoalDeltaKg: getNum('weightGoalDeltaKg')
    },
    user,
    measurementDate,
    recordId
  );
};

export const StorageService = {
  getUsers(): UserProfile[] {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.USERS);
      if (!data) {
        this.saveUsers([DEFAULT_USER]);
        return [DEFAULT_USER];
      }
      const parsed = JSON.parse(data);
      if (!Array.isArray(parsed) || parsed.length === 0) {
        return [DEFAULT_USER];
      }
      return parsed
        .filter((u): u is Partial<UserProfile> => Boolean(u && typeof u === 'object' && u.id))
        .map((u) => ({
          id: String(u.id),
          name: u.name || 'Meu Perfil',
          gender: u.gender === 'female' ? 'female' : 'male',
          heightCm: typeof u.heightCm === 'number' && u.heightCm > 0 ? u.heightCm : 175,
          birthDate: u.birthDate || '1995-06-15',
          activityLevel: u.activityLevel || 'moderate',
          targetWeightKg: typeof u.targetWeightKg === 'number' ? u.targetWeightKg : undefined,
          avatarColor: typeof u.avatarColor === 'string' ? u.avatarColor : undefined,
          avatarEmoji: typeof u.avatarEmoji === 'string' ? u.avatarEmoji : undefined,
          createdAt: u.createdAt || new Date().toISOString()
        }));
    } catch {
      return [DEFAULT_USER];
    }
  },

  saveUsers(users: UserProfile[]): void {
    localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(users));
  },

  getActiveUserId(): string {
    const id = localStorage.getItem(STORAGE_KEYS.ACTIVE_USER_ID);
    if (!id) {
      this.setActiveUserId(DEFAULT_USER.id);
      return DEFAULT_USER.id;
    }
    return id;
  },

  setActiveUserId(id: string): void {
    localStorage.setItem(STORAGE_KEYS.ACTIVE_USER_ID, id);
  },

  getActiveUser(): UserProfile {
    const users = this.getUsers();
    const activeId = this.getActiveUserId();
    return users.find(u => u.id === activeId) || users[0] || DEFAULT_USER;
  },

  saveUser(user: UserProfile): void {
    const users = this.getUsers();
    const idx = users.findIndex(u => u.id === user.id);
    if (idx >= 0) {
      users[idx] = user;
    } else {
      users.push(user);
    }
    this.saveUsers(users);
  },

  deleteUser(userId: string): UserProfile[] {
    const users = this.getUsers();
    if (users.length <= 1) return users;
    const remaining = users.filter((u) => u.id !== userId);
    if (remaining.length === 0) return users;
    this.saveUsers(remaining);
    if (this.getActiveUserId() === userId) {
      this.setActiveUserId(remaining[0].id);
    }
    return remaining;
  },

  getMeasurements(userId?: string): MeasurementRecord[] {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.MEASUREMENTS);
      if (!data) return [];
      const parsed = JSON.parse(data);
      if (!Array.isArray(parsed)) return [];
      const records = parsed.filter(
        (r): r is MeasurementRecord =>
          Boolean(
            r &&
              typeof r === 'object' &&
              typeof r.id === 'string' &&
              typeof r.timestamp === 'string' &&
              r.metrics &&
              typeof r.metrics.weightKg === 'number'
          )
      );
      if (userId) {
        return records.filter(r => r.userId === userId);
      }
      return records;
    } catch {
      return [];
    }
  },

  saveMeasurement(record: MeasurementRecord): void {
    const records = this.getMeasurements();
    records.unshift(record);
    if (records.length > MAX_MEASUREMENTS) {
      records.length = MAX_MEASUREMENTS;
    }
    localStorage.setItem(STORAGE_KEYS.MEASUREMENTS, JSON.stringify(records));
  },

  updateMeasurement(
    id: string,
    patch: Partial<Pick<MeasurementRecord, 'notes' | 'hasPhoto'>>
  ): MeasurementRecord | null {
    const records = this.getMeasurements();
    const index = records.findIndex((r) => r.id === id);
    if (index < 0) return null;

    const current = records[index];
    const updated: MeasurementRecord = { ...current };

    if ('notes' in patch) {
      const normalized = patch.notes?.trim();
      if (normalized) {
        updated.notes = normalized;
      } else {
        delete updated.notes;
      }
    }

    if ('hasPhoto' in patch) {
      if (patch.hasPhoto) {
        updated.hasPhoto = true;
      } else {
        delete updated.hasPhoto;
      }
    }

    records[index] = updated;
    localStorage.setItem(STORAGE_KEYS.MEASUREMENTS, JSON.stringify(records));
    return updated;
  },

  deleteMeasurement(id: string): void {
    const records = this.getMeasurements().filter(r => r.id !== id);
    localStorage.setItem(STORAGE_KEYS.MEASUREMENTS, JSON.stringify(records));
  },

  deleteMeasurements(ids: string[]): void {
    if (ids.length === 0) return;
    const idSet = new Set(ids);
    const records = this.getMeasurements().filter(r => !idSet.has(r.id));
    localStorage.setItem(STORAGE_KEYS.MEASUREMENTS, JSON.stringify(records));
  },

  mergeMeasurements(newRecords: MeasurementRecord[]): MeasurementRecord[] {
    const existing = this.getMeasurements();
    const merged = [...existing, ...newRecords].sort(
      (a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp)
    );
    if (merged.length > MAX_MEASUREMENTS) {
      merged.length = MAX_MEASUREMENTS;
    }
    localStorage.setItem(STORAGE_KEYS.MEASUREMENTS, JSON.stringify(merged));
    return merged;
  },

  exportToCSV(userId?: string): string {
    const records = this.getMeasurements(userId);

    const rows = records.map((r) => {
      const rowMap = extractOkokCsvRow(r);
      return OKOK_CSV_HEADERS.map((header) => escapeCsvCell(rowMap[header]));
    });

    return [OKOK_CSV_HEADERS.join(','), ...rows.map(row => row.join(','))].join('\n');
  },

  importFromOKOK(input: string | ArrayBuffer | Uint8Array, user?: UserProfile): OkokImportResult {
    const targetUser = user ?? this.getActiveUser();
    const { rows, is1904DateMode } = parseSpreadsheetInput(input);

    const headerInfo = findHeaderRow(rows);
    if (!headerInfo) {
      return {
        importedCount: 0,
        skippedCount: 0,
        invalidCount: 0,
        totalParsed: 0,
        importedRecords: []
      };
    }

    const { headerRowIdx, colMap } = headerInfo;
    const dateRange = extractOkokDateRange(rows.slice(0, headerRowIdx));
    const allExisting = this.getMeasurements();
    const existingKeys = new Set<string>(
      allExisting
        .filter(r => r.userId === targetUser.id)
        .map(r => getTimestampDedupKey(r.timestamp))
    );

    const dataRows: SpreadsheetCell[][] = [];
    for (let i = headerRowIdx + 1; i < rows.length; i++) {
      const row = rows[i];
      if (!row || row.every(cell => cell === null || String(cell).trim() === '')) {
        continue;
      }
      dataRows.push(row);
    }

    const dateIdx = colMap.get('date');
    const timeIdx = colMap.get('time');
    const datetimeIdx = colMap.get('datetime');
    const ageIdx = colMap.get('age');

    // Detecta se datas MM-DD estão em ordem crescente (padrão OKOK é decrescente)
    let isAscendingMonthDay = false;
    if (dateRange && dateIdx !== undefined && dataRows.length > 0) {
      const firstMd = parseMonthDayCell(dataRows[0][dateIdx]);
      const lastMd = parseMonthDayCell(dataRows[dataRows.length - 1][dateIdx]);
      const startDiffersFromEnd =
        dateRange.start.month !== dateRange.end.month ||
        dateRange.start.day !== dateRange.end.day;
      if (
        firstMd &&
        lastMd &&
        startDiffersFromEnd &&
        firstMd.month === dateRange.start.month &&
        firstMd.day === dateRange.start.day &&
        lastMd.month === dateRange.end.month &&
        lastMd.day === dateRange.end.day
      ) {
        isAscendingMonthDay = true;
      }
    }

    let inferredYear = dateRange
      ? isAscendingMonthDay
        ? dateRange.start.year
        : dateRange.end.year
      : new Date().getFullYear();
    let prevMonthDayKey: number | null = null;
    let prevAge: number | undefined;

    const importedRecords: MeasurementRecord[] = [];
    let skippedCount = 0;
    let invalidCount = 0;
    const totalParsed = dataRows.length;

    for (const row of dataRows) {
      const dateCell = dateIdx !== undefined ? row[dateIdx] : undefined;
      const timeCell = timeIdx !== undefined ? row[timeIdx] : undefined;
      const datetimeCell = datetimeIdx !== undefined ? row[datetimeIdx] : undefined;
      const curAge = ageIdx !== undefined ? parseOptionalNumber(row[ageIdx]) : undefined;

      let measurementDate = parseRowTimestamp(
        dateCell,
        timeCell,
        datetimeCell,
        is1904DateMode
      );

      if (!measurementDate) {
        const md = parseMonthDayCell(dateCell);
        if (md) {
          const curMonthDayKey = md.month * 100 + md.day;
          let candidateYear = inferredYear;

          if (prevMonthDayKey === null && dateRange) {
            const endMonthDayKey = dateRange.end.month * 100 + dateRange.end.day;
            const startMonthDayKey = dateRange.start.month * 100 + dateRange.start.day;
            if (isAscendingMonthDay) {
              if (curMonthDayKey < startMonthDayKey && candidateYear < dateRange.end.year) {
                candidateYear += 1;
              }
            } else if (curMonthDayKey > endMonthDayKey && candidateYear > dateRange.start.year) {
              candidateYear -= 1;
            }
          } else if (prevMonthDayKey !== null) {
            if (isAscendingMonthDay) {
              if (curMonthDayKey < prevMonthDayKey) {
                candidateYear += 1;
              } else if (
                curAge !== undefined &&
                prevAge !== undefined &&
                curAge - prevAge >= 2
              ) {
                candidateYear += Math.round(curAge - prevAge) - 1;
              }
              if (dateRange && candidateYear > dateRange.end.year) {
                candidateYear = dateRange.end.year;
              }
            } else {
              if (curMonthDayKey > prevMonthDayKey) {
                candidateYear -= 1;
              } else if (
                curAge !== undefined &&
                prevAge !== undefined &&
                prevAge - curAge >= 2
              ) {
                candidateYear -= Math.round(prevAge - curAge) - 1;
              }
              if (dateRange && candidateYear < dateRange.start.year) {
                candidateYear = dateRange.start.year;
              }
            }
          }

          const parsedTime = parseTimeParts(timeCell);
          const t = parsedTime ?? md.inlineTime ?? { hour: 0, minute: 0, second: 0 };
          const candidate = new Date(
            candidateYear,
            md.month - 1,
            md.day,
            t.hour,
            t.minute,
            t.second
          );
          if (
            candidate.getFullYear() === candidateYear &&
            candidate.getMonth() === md.month - 1 &&
            candidate.getDate() === md.day
          ) {
            measurementDate = candidate;
            inferredYear = candidateYear;
            prevMonthDayKey = curMonthDayKey;
            if (curAge !== undefined) prevAge = curAge;
          }
        }
      } else {
        inferredYear = measurementDate.getFullYear();
        prevMonthDayKey = (measurementDate.getMonth() + 1) * 100 + measurementDate.getDate();
        if (curAge !== undefined) prevAge = curAge;
      }

      if (!measurementDate) {
        invalidCount++;
        continue;
      }

      const iso = measurementDate.toISOString();
      const dedupKey = getTimestampDedupKey(iso);
      if (existingKeys.has(dedupKey)) {
        skippedCount++;
        continue;
      }

      const record = buildImportedMeasurement(
        row,
        colMap,
        targetUser,
        measurementDate,
        `imp-${measurementDate.getTime()}-${importedRecords.length}`
      );

      if (!record) {
        invalidCount++;
        continue;
      }

      existingKeys.add(dedupKey);
      importedRecords.push(record);
    }

    if (importedRecords.length > 0) {
      this.mergeMeasurements(importedRecords);
    }

    return {
      importedCount: importedRecords.length,
      skippedCount,
      invalidCount,
      totalParsed,
      importedRecords
    };
  },

  async importFromOKOKFile(file: File, user?: UserProfile): Promise<OkokImportResult> {
    const buffer = await file.arrayBuffer();
    return this.importFromOKOK(buffer, user);
  },

  exportToJSON(): string {
    return JSON.stringify({
      version: '1.0',
      exportedAt: new Date().toISOString(),
      users: this.getUsers(),
      measurements: this.getMeasurements()
    }, null, 2);
  },

  importFromJSON(jsonStr: string): boolean {
    try {
      const data = JSON.parse(jsonStr);
      if (Array.isArray(data.users)) {
        this.saveUsers(data.users);
      }
      if (Array.isArray(data.measurements)) {
        localStorage.setItem(STORAGE_KEYS.MEASUREMENTS, JSON.stringify(data.measurements));
      }
      return true;
    } catch {
      return false;
    }
  },

  getSettings(): AppSettings {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.SETTINGS);
      if (!raw) {
        return {
          ...DEFAULT_SETTINGS,
          reminders: { ...DEFAULT_REMINDERS }
        };
      }
      const parsed = JSON.parse(raw);
      const rawRem = parsed?.reminders;
      return {
        privacyMode: Boolean(parsed?.privacyMode),
        weightUnit: isWeightUnit(parsed?.weightUnit) ? parsed.weightUnit : DEFAULT_SETTINGS.weightUnit,
        heightUnit: isHeightUnit(parsed?.heightUnit) ? parsed.heightUnit : DEFAULT_SETTINGS.heightUnit,
        themeMode: isThemeMode(parsed?.themeMode) ? parsed.themeMode : DEFAULT_SETTINGS.themeMode,
        glassEnabled: Boolean(parsed?.glassEnabled),
        glassOpacity: normalizeGlassOpacity(parsed?.glassOpacity),
        defaultChartPeriod: isChartPeriod(parsed?.defaultChartPeriod)
          ? parsed.defaultChartPeriod
          : DEFAULT_SETTINGS.defaultChartPeriod,
        reminders: {
          weighInEnabled: Boolean(rawRem?.weighInEnabled),
          weighInTime:
            typeof rawRem?.weighInTime === 'string' && /^\d{2}:\d{2}$/.test(rawRem.weighInTime)
              ? rawRem.weighInTime
              : DEFAULT_REMINDERS.weighInTime,
          hydrationEnabled: Boolean(rawRem?.hydrationEnabled),
          hydrationIntervalHours:
            typeof rawRem?.hydrationIntervalHours === 'number' && rawRem.hydrationIntervalHours >= 1
              ? rawRem.hydrationIntervalHours
              : DEFAULT_REMINDERS.hydrationIntervalHours,
          hydrationStartTime:
            typeof rawRem?.hydrationStartTime === 'string' && /^\d{2}:\d{2}$/.test(rawRem.hydrationStartTime)
              ? rawRem.hydrationStartTime
              : DEFAULT_REMINDERS.hydrationStartTime,
          hydrationEndTime:
            typeof rawRem?.hydrationEndTime === 'string' && /^\d{2}:\d{2}$/.test(rawRem.hydrationEndTime)
              ? rawRem.hydrationEndTime
              : DEFAULT_REMINDERS.hydrationEndTime
        }
      };
    } catch {
      return {
        ...DEFAULT_SETTINGS,
        reminders: { ...DEFAULT_REMINDERS }
      };
    }
  },

  saveSettings(patch: Partial<AppSettings>): AppSettings {
    const current = this.getSettings();
    const next: AppSettings = {
      ...current,
      ...patch,
      glassOpacity:
        patch.glassOpacity !== undefined
          ? normalizeGlassOpacity(patch.glassOpacity)
          : current.glassOpacity,
      defaultChartPeriod:
        patch.defaultChartPeriod !== undefined && isChartPeriod(patch.defaultChartPeriod)
          ? patch.defaultChartPeriod
          : current.defaultChartPeriod,
      reminders: patch.reminders
        ? { ...current.reminders, ...patch.reminders }
        : current.reminders
    };
    localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(next));
    return next;
  },

  getHabitLogs(userId?: string): HabitLogEntry[] {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.HABIT_LOGS);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      const entries = parsed.filter(
        (entry): entry is HabitLogEntry =>
          Boolean(
            entry &&
              typeof entry === 'object' &&
              typeof entry.id === 'string' &&
              typeof entry.userId === 'string' &&
              typeof entry.type === 'string' &&
              typeof entry.value === 'number' &&
              typeof entry.timestamp === 'string'
          )
      );
      return userId ? entries.filter((entry) => entry.userId === userId) : entries;
    } catch {
      return [];
    }
  },

  saveHabitLog(entry: HabitLogEntry): void {
    const entries = this.getHabitLogs();
    entries.unshift(entry);
    if (entries.length > MAX_MEASUREMENTS) {
      entries.length = MAX_MEASUREMENTS;
    }
    localStorage.setItem(STORAGE_KEYS.HABIT_LOGS, JSON.stringify(entries));
  },

  deleteHabitLog(id: string): void {
    const entries = this.getHabitLogs().filter((entry) => entry.id !== id);
    localStorage.setItem(STORAGE_KEYS.HABIT_LOGS, JSON.stringify(entries));
  },

  getFastingSessions(userId?: string): FastingSession[] {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.FASTING_SESSIONS);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      const sessions = parsed.filter(
        (s): s is FastingSession =>
          Boolean(
            s &&
              typeof s === 'object' &&
              typeof s.id === 'string' &&
              typeof s.userId === 'string' &&
              typeof s.planId === 'string' &&
              typeof s.targetHours === 'number' &&
              typeof s.startTime === 'string' &&
              (s.status === 'active' || s.status === 'completed')
          )
      );
      return userId ? sessions.filter((s) => s.userId === userId) : sessions;
    } catch {
      return [];
    }
  },

  getActiveFastingSession(userId: string): FastingSession | null {
    const sessions = this.getFastingSessions(userId);
    return sessions.find((s) => s.status === 'active') ?? null;
  },

  startFastingSession(
    userId: string,
    planId: FastingPlanId,
    targetHours: number,
    startTime: string = new Date().toISOString()
  ): FastingSession {
    const all = this.getFastingSessions();
    const nowIso = startTime;
    const updated = all.map((s) =>
      s.userId === userId && s.status === 'active'
        ? { ...s, status: 'completed' as const, endTime: nowIso }
        : s
    );
    const created: FastingSession = {
      id: `fast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      userId,
      planId,
      targetHours: Math.max(1, Math.min(72, targetHours)),
      startTime: nowIso,
      status: 'active'
    };
    updated.unshift(created);
    if (updated.length > 200) {
      updated.length = 200;
    }
    localStorage.setItem(STORAGE_KEYS.FASTING_SESSIONS, JSON.stringify(updated));
    return created;
  },

  stopFastingSession(
    userId: string,
    endTime: string = new Date().toISOString()
  ): FastingSession | null {
    const all = this.getFastingSessions();
    let stopped: FastingSession | null = null;
    const updated = all.map((s) => {
      if (s.userId === userId && s.status === 'active' && !stopped) {
        stopped = { ...s, status: 'completed', endTime };
        return stopped;
      }
      return s;
    });
    if (stopped) {
      localStorage.setItem(STORAGE_KEYS.FASTING_SESSIONS, JSON.stringify(updated));
    }
    return stopped;
  },

  deleteFastingSession(id: string): void {
    const updated = this.getFastingSessions().filter((s) => s.id !== id);
    localStorage.setItem(STORAGE_KEYS.FASTING_SESSIONS, JSON.stringify(updated));
  },

  getEnabledHabitModules(userId: string): HabitModuleId[] {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.HABIT_MODULES);
      if (!raw) return [...ALL_HABIT_MODULES];
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return [...ALL_HABIT_MODULES];
      const list = (parsed as Record<string, unknown>)[userId];
      if (!Array.isArray(list)) return [...ALL_HABIT_MODULES];
      return list.filter((item): item is HabitModuleId =>
        ALL_HABIT_MODULES.includes(item as HabitModuleId)
      );
    } catch {
      return [...ALL_HABIT_MODULES];
    }
  },

  setEnabledHabitModules(userId: string, modules: HabitModuleId[]): HabitModuleId[] {
    const valid = modules.filter((m, idx, arr) =>
      ALL_HABIT_MODULES.includes(m) && arr.indexOf(m) === idx
    );
    let map: Record<string, HabitModuleId[]> = {};
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.HABIT_MODULES);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          map = parsed as Record<string, HabitModuleId[]>;
        }
      }
    } catch {
      map = {};
    }
    map[userId] = valid;
    localStorage.setItem(STORAGE_KEYS.HABIT_MODULES, JSON.stringify(map));
    return valid;
  }
};
