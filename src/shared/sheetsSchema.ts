/**
 * Schema compartilhado entre o app web/Capacitor e a Cloudflare Pages Function.
 * Mantém zero dependências de DOM, React ou localStorage.
 */
export const OKOK_CSV_HEADERS = [
  'date',
  'time',
  'weight_kg',
  'bmi',
  'fat_percentage',
  'fat_mass_kg',
  'obesity_percentage',
  'muscle_percentage',
  'muscle_kg',
  'skeletal_muscle_percentage',
  'skeletal_muscle_kg',
  'protein_percentage',
  'water_percentage',
  'water_liters',
  'bmr_kcal',
  'bone_kg',
  'metabolic_age',
  'lean_body_mass_kg',
  'age',
  'height_cm',
  'target_weight_kg',
  'weight_goal_delta_kg',
  'visceral_fat',
  'impedance_ohms'
] as const;

export const MEDICOES_SHEET_HEADERS = [
  'id',
  'user_id',
  'timestamp',
  ...OKOK_CSV_HEADERS,
  'notes'
] as const;

export const PERFIL_SHEET_HEADERS = [
  'id',
  'name',
  'gender',
  'height_cm',
  'birth_date',
  'activity_level',
  'target_weight_kg',
  'created_at'
] as const;

export const HABITOS_SHEET_HEADERS = [
  'id',
  'user_id',
  'habit_type',
  'recorded_at',
  'value',
  'unit',
  'notes',
  'metadata_json'
] as const;

export const SHEET_SCHEMA_MAP = {
  Medicoes: MEDICOES_SHEET_HEADERS,
  Perfil: PERFIL_SHEET_HEADERS,
  Habitos: HABITOS_SHEET_HEADERS
} as const;

export type SheetTabName = keyof typeof SHEET_SCHEMA_MAP;
