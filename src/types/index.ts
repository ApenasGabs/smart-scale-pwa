export type Gender = 'male' | 'female';

export type ActivityLevel = 'sedentary' | 'moderate' | 'active' | 'athlete';

export interface UserProfile {
  id: string;
  name: string;
  gender: Gender;
  heightCm: number;
  birthDate: string; // YYYY-MM-DD
  activityLevel: ActivityLevel;
  targetWeightKg?: number;
  createdAt: string;
}

export type HealthRating = 'low' | 'healthy' | 'moderate' | 'high' | 'very_high';

export interface MetricDetail {
  value: number;
  unit: string;
  label: string;
  rating: HealthRating;
  ratingLabel: string;
  minHealthy?: number;
  maxHealthy?: number;
}

export type BodyTypeId =
  | 'athlete'
  | 'muscular_obesity'
  | 'obesity'
  | 'muscular'
  | 'healthy'
  | 'slightly_overweight'
  | 'lean_muscular'
  | 'thin'
  | 'hidden_obesity'
  | 'skeletal_thin'
  | 'slightly_underweight';

export interface BodyTypeAssessment {
  id: BodyTypeId;
  label: string;
  description: string;
  bmiCategory: 'low' | 'normal' | 'high';
  fatCategory: 'low' | 'normal' | 'high';
}

export interface WeightControlAdvice {
  idealWeightKg: number;
  weightDeltaKg: number;
  muscleDeltaKg: number;
  fatDeltaKg: number;
  summary: string;
}

export interface ProfileSnapshot {
  age: number;
  heightCm: number;
  gender: Gender;
  targetWeightKg?: number;
}

export interface BodyMetrics {
  weightKg: number;
  impedanceOhms?: number;
  idealWeightKg?: number;
  targetWeightKg?: number;
  weightGoalDeltaKg?: number;
  bmi: MetricDetail;
  bodyFatPercentage: MetricDetail;
  fatMassKg: MetricDetail;
  leanBodyMassKg: MetricDetail;
  muscleMassKg: MetricDetail;
  musclePercentage?: MetricDetail;
  skeletalMusclePercentage?: MetricDetail;
  skeletalMuscleMassKg?: MetricDetail;
  waterPercentage: MetricDetail;
  waterLiters: MetricDetail;
  visceralFat: MetricDetail;
  boneMassKg: MetricDetail;
  bmrKcal: MetricDetail;
  metabolicAge: MetricDetail;
  proteinPercentage: MetricDetail;
  obesityPercentage?: MetricDetail;
  bodyType?: BodyTypeAssessment;
  weightControlAdvice?: WeightControlAdvice;
}

export type CompleteBodyMetrics = BodyMetrics &
  Required<
    Pick<
      BodyMetrics,
      | 'idealWeightKg'
      | 'obesityPercentage'
      | 'musclePercentage'
      | 'skeletalMusclePercentage'
      | 'skeletalMuscleMassKg'
      | 'bodyType'
      | 'weightControlAdvice'
    >
  >;

export interface MeasurementRecord {
  id: string;
  userId: string;
  timestamp: string; // ISO string
  metrics: BodyMetrics;
  isStabilized: boolean;
  notes?: string;
  hasPhoto?: boolean;
  profileSnapshot?: ProfileSnapshot;
}

export type BluetoothStatus = 
  | 'unsupported'
  | 'disconnected'
  | 'scanning'
  | 'connecting'
  | 'connected'
  | 'measuring'
  | 'stabilized'
  | 'error';

export interface BluetoothReading {
  weightKg: number;
  impedanceOhms?: number;
  isStabilized: boolean;
  rawBytes?: string;
  unit?: 'kg' | 'lbs';
  deviceName?: string;
  protocol?: string;
}

export interface BleDiagnosticPacket {
  id: string;
  timestamp: string;
  deviceName: string;
  rssi?: number;
  companyIdHex?: string;
  serviceUuid?: string;
  rawHex: string;
  decodedWeightKg?: number;
  matchedProtocol?: string;
}

export interface AppSettings {
  privacyMode: boolean;
}

export type HabitLogType = 'water_ml' | 'waist_cm' | 'calories_kcal';

export interface HabitLogEntry {
  id: string;
  userId: string;
  type: HabitLogType;
  value: number;
  timestamp: string; // ISO string
}
