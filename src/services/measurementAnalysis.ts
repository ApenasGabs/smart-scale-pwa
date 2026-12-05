import {
  BodyTypeAssessment,
  BodyTypeId,
  Gender,
  HealthRating,
  MeasurementRecord,
  UserProfile,
  WeightControlAdvice
} from '../types';
import {
  BODY_TYPE_DEFINITIONS,
  calculateAge,
  calculateWeightControlAdvice,
  classifyBodyType
} from './bioimpedance';

export type WeightRulerCategoryId = 'low' | 'healthy' | 'high' | 'obese';
export type MetricBadgeTone = 'sky' | 'emerald' | 'teal' | 'amber' | 'orange' | 'rose';

export const METRIC_BADGE_CLASSES: Record<MetricBadgeTone, string> = {
  sky: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  emerald: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  teal: 'bg-teal-500/15 text-teal-300 border-teal-500/30',
  amber: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  orange: 'bg-orange-500/15 text-orange-300 border-orange-500/30',
  rose: 'bg-rose-500/15 text-rose-300 border-rose-500/30'
};

export interface WeightRulerThresholds {
  heightCm: number;
  minKg: number;
  lowMaxKg: number;
  healthyMaxKg: number;
  highMaxKg: number;
  maxKg: number;
}

export interface WeightRulerClassification {
  id: WeightRulerCategoryId;
  label: 'Baixo' | 'Saudável' | 'Alto' | 'Obeso';
  tone: MetricBadgeTone;
}

export interface PreviousMeasurementComparison {
  previousRecord: MeasurementRecord;
  weightDeltaKg: number;
  trend: 'down' | 'up' | 'same';
}

export interface Best30DaysComparison {
  bestRecord: MeasurementRecord;
  weightDeltaFromBestKg: number;
  isCurrentBest: boolean;
  windowCount: number;
}

export interface MeasurementComparisons {
  previous: PreviousMeasurementComparison | null;
  best30Days: Best30DaysComparison | null;
}

export interface ResolvedMeasurementSnapshot {
  age: number;
  heightCm: number;
  gender: Gender;
  targetWeightKg?: number;
  weightGoalDeltaKg?: number;
  idealWeightKg: number;
  impedanceOhms?: number;
  isLegacyFallback: boolean;
}

export interface DetailedMetricItem {
  id: string;
  label: string;
  value: number | null;
  formattedValue: string;
  unit: string;
  badgeLabel: string;
  badgeTone: MetricBadgeTone;
  minHealthy?: number;
  maxHealthy?: number;
  scaleMin: number;
  scaleMax: number;
  description: string;
  referenceText: string;
}

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

export const formatThresholdKg = (kg: number): string => {
  const roundedHundredths = Math.round(kg * 100);
  if (roundedHundredths % 10 === 0) {
    return (roundedHundredths / 100).toFixed(1);
  }
  return (roundedHundredths / 100).toFixed(2);
};

export const computeWeightRulerThresholds = (heightCm: number): WeightRulerThresholds => {
  const safeHeightCm = Math.max(50, heightCm);
  const heightM = safeHeightCm / 100;
  const heightSq = heightM * heightM;

  const lowMaxKg = Number((18.5 * heightSq).toFixed(2));
  const healthyMaxKg = Number((24.9 * heightSq).toFixed(2));
  const highMaxKg = Number((29.9 * heightSq).toFixed(2));
  const minKg = Math.max(10, Number((13.5 * heightSq).toFixed(1)));
  const maxKg = Number((35.5 * heightSq).toFixed(1));

  return {
    heightCm: safeHeightCm,
    minKg,
    lowMaxKg,
    healthyMaxKg,
    highMaxKg,
    maxKg
  };
};

export const classifyWeightByRuler = (
  weightKg: number,
  thresholds: WeightRulerThresholds
): WeightRulerClassification => {
  if (weightKg < thresholds.lowMaxKg) {
    return { id: 'low', label: 'Baixo', tone: 'sky' };
  }
  if (weightKg <= thresholds.healthyMaxKg) {
    return { id: 'healthy', label: 'Saudável', tone: 'emerald' };
  }
  if (weightKg <= thresholds.highMaxKg) {
    return { id: 'high', label: 'Alto', tone: 'amber' };
  }
  return { id: 'obese', label: 'Obeso', tone: 'rose' };
};

export const getWeightRulerPositionPct = (
  weightKg: number,
  thresholds: WeightRulerThresholds
): number => {
  const clamp = (val: number, min: number, max: number) => Math.max(min, Math.min(max, val));

  let pct = 50;
  if (weightKg < thresholds.lowMaxKg) {
    const span = Math.max(1, thresholds.lowMaxKg - thresholds.minKg);
    const ratio = clamp((weightKg - thresholds.minKg) / span, 0, 1);
    pct = ratio * 25;
  } else if (weightKg <= thresholds.healthyMaxKg) {
    const span = Math.max(1, thresholds.healthyMaxKg - thresholds.lowMaxKg);
    const ratio = clamp((weightKg - thresholds.lowMaxKg) / span, 0, 1);
    pct = 25 + ratio * 25;
  } else if (weightKg <= thresholds.highMaxKg) {
    const span = Math.max(1, thresholds.highMaxKg - thresholds.healthyMaxKg);
    const ratio = clamp((weightKg - thresholds.healthyMaxKg) / span, 0, 1);
    pct = 50 + ratio * 25;
  } else {
    const span = Math.max(1, thresholds.maxKg - thresholds.highMaxKg);
    const ratio = clamp((weightKg - thresholds.highMaxKg) / span, 0, 1);
    pct = 75 + ratio * 25;
  }

  return Number(clamp(pct, 2, 98).toFixed(2));
};

export const computeMeasurementComparisons = (
  record: MeasurementRecord,
  allRecords: MeasurementRecord[],
  fallbackTargetWeightKg?: number
): MeasurementComparisons => {
  const targetMs = Date.parse(record.timestamp);
  if (!Number.isFinite(targetMs)) {
    return { previous: null, best30Days: null };
  }

  const sameUserRecords = allRecords.filter((r) => r.userId === record.userId);
  const pool = sameUserRecords.length > 0 ? sameUserRecords : allRecords;

  let previousRecord: MeasurementRecord | null = null;
  let previousMs = -Infinity;

  for (const candidate of pool) {
    if (candidate.id === record.id) continue;
    const ms = Date.parse(candidate.timestamp);
    if (!Number.isFinite(ms)) continue;
    if (ms < targetMs && ms > previousMs) {
      previousMs = ms;
      previousRecord = candidate;
    }
  }

  let previous: PreviousMeasurementComparison | null = null;
  if (previousRecord) {
    const delta = Number((record.metrics.weightKg - previousRecord.metrics.weightKg).toFixed(1));
    previous = {
      previousRecord,
      weightDeltaKg: delta,
      trend: delta < 0 ? 'down' : delta > 0 ? 'up' : 'same'
    };
  }

  const windowStartMs = targetMs - THIRTY_DAYS_MS;
  const windowRecords = pool.filter((candidate) => {
    const ms = Date.parse(candidate.timestamp);
    return Number.isFinite(ms) && ms >= windowStartMs && ms <= targetMs;
  });

  if (!windowRecords.some((r) => r.id === record.id)) {
    windowRecords.push(record);
  }

  const targetRef =
    record.profileSnapshot?.targetWeightKg ??
    record.metrics.targetWeightKg ??
    fallbackTargetWeightKg;

  let bestRecord = windowRecords[0];
  for (const candidate of windowRecords.slice(1)) {
    if (targetRef && targetRef > 0) {
      const candidateDiff = Math.abs(candidate.metrics.weightKg - targetRef);
      const bestDiff = Math.abs(bestRecord.metrics.weightKg - targetRef);
      if (
        candidateDiff < bestDiff ||
        (candidateDiff === bestDiff &&
          Date.parse(candidate.timestamp) > Date.parse(bestRecord.timestamp))
      ) {
        bestRecord = candidate;
      }
    } else if (
      candidate.metrics.weightKg < bestRecord.metrics.weightKg ||
      (candidate.metrics.weightKg === bestRecord.metrics.weightKg &&
        Date.parse(candidate.timestamp) > Date.parse(bestRecord.timestamp))
    ) {
      bestRecord = candidate;
    }
  }

  const weightDeltaFromBestKg = Number(
    (record.metrics.weightKg - bestRecord.metrics.weightKg).toFixed(1)
  );

  return {
    previous,
    best30Days: {
      bestRecord,
      weightDeltaFromBestKg,
      isCurrentBest: bestRecord.id === record.id,
      windowCount: windowRecords.length
    }
  };
};

const normalizeBadge = (
  rating: HealthRating | undefined,
  ratingLabel: string | undefined
): { label: string; tone: MetricBadgeTone } => {
  const raw = (ratingLabel || '').trim();
  const lower = raw.toLowerCase();

  if (lower.includes('excelente')) {
    return { label: 'Excelente', tone: 'teal' };
  }
  if (lower.includes('obes')) {
    return { label: 'Obeso', tone: 'rose' };
  }
  if (lower.includes('risco')) {
    return { label: 'Alto', tone: 'rose' };
  }
  if (lower.includes('moderada') || lower.includes('sobrepeso') || lower.includes('atenção')) {
    return { label: 'Moderado', tone: 'amber' };
  }
  if (lower.includes('elevad') || lower.includes('alto') || lower.includes('alta') || lower.includes('acima')) {
    return { label: 'Alto', tone: 'orange' };
  }
  if (lower.includes('baixo') || lower.includes('baixa') || lower.includes('abaixo')) {
    return { label: 'Baixo', tone: 'sky' };
  }
  if (
    lower.includes('saudável') ||
    lower.includes('normal') ||
    lower.includes('ideal') ||
    lower.includes('adequada') ||
    lower.includes('mais jovem')
  ) {
    return { label: 'Saudável', tone: 'emerald' };
  }

  switch (rating) {
    case 'low':
      return { label: 'Baixo', tone: 'sky' };
    case 'moderate':
      return { label: 'Moderado', tone: 'amber' };
    case 'high':
      return { label: 'Alto', tone: 'orange' };
    case 'very_high':
      return { label: 'Obeso', tone: 'rose' };
    case 'healthy':
    default:
      return { label: 'Saudável', tone: 'emerald' };
  }
};

export const getMetricMarkerPct = (
  value: number | null,
  scaleMin: number,
  scaleMax: number
): number => {
  if (value === null || !Number.isFinite(value)) return 50;
  const span = Math.max(0.001, scaleMax - scaleMin);
  const ratio = Math.max(0, Math.min(1, (value - scaleMin) / span));
  return Number(Math.max(2, Math.min(98, ratio * 100)).toFixed(2));
};

export const resolveMeasurementSnapshot = (
  record: MeasurementRecord,
  fallbackUser: UserProfile
): ResolvedMeasurementSnapshot => {
  const measurementDate = new Date(record.timestamp);
  const safeDate = Number.isNaN(measurementDate.getTime()) ? new Date() : measurementDate;
  const snapshot = record.profileSnapshot;

  const heightCm = snapshot?.heightCm ?? fallbackUser.heightCm;
  const gender = snapshot?.gender ?? fallbackUser.gender;
  const age = snapshot?.age ?? calculateAge(fallbackUser.birthDate, safeDate);
  const targetWeightKg =
    snapshot?.targetWeightKg ?? record.metrics.targetWeightKg ?? fallbackUser.targetWeightKg;
  const heightM = Math.max(50, heightCm) / 100;
  const idealWeightKg =
    record.metrics.idealWeightKg ?? Number((heightM * heightM * 21.45).toFixed(1));
  const weightGoalDeltaKg =
    record.metrics.weightGoalDeltaKg ??
    (targetWeightKg !== undefined
      ? Number((record.metrics.weightKg - targetWeightKg).toFixed(1))
      : undefined);

  return {
    age,
    heightCm,
    gender,
    targetWeightKg,
    weightGoalDeltaKg,
    idealWeightKg,
    impedanceOhms: record.metrics.impedanceOhms,
    isLegacyFallback: !snapshot
  };
};

export const buildDetailedMetricItems = (
  record: MeasurementRecord,
  fallbackUser: UserProfile
): { snapshot: ResolvedMeasurementSnapshot; items: DetailedMetricItem[] } => {
  const m = record.metrics;
  const snapshot = resolveMeasurementSnapshot(record, fallbackUser);
  const thresholds = computeWeightRulerThresholds(snapshot.heightCm);
  const weightClass = classifyWeightByRuler(m.weightKg, thresholds);

  const isMale = snapshot.gender === 'male';
  const minFat = m.bodyFatPercentage.minHealthy ?? (isMale ? 10 : 18);
  const maxFat = m.bodyFatPercentage.maxHealthy ?? (isMale ? 20 : 28);
  const minWater = m.waterPercentage.minHealthy ?? (isMale ? 55 : 45);
  const maxWater = m.waterPercentage.maxHealthy ?? (isMale ? 65 : 60);
  const minMusclePct = m.musclePercentage?.minHealthy ?? (isMale ? 60 : 50);
  const maxMusclePct = m.musclePercentage?.maxHealthy ?? (isMale ? 78 : 68);
  const minSkeletalPct = m.skeletalMusclePercentage?.minHealthy ?? (isMale ? 33 : 26);
  const maxSkeletalPct = m.skeletalMusclePercentage?.maxHealthy ?? (isMale ? 44 : 36);

  const obesityValue =
    m.obesityPercentage?.value ??
    Number((((m.weightKg - snapshot.idealWeightKg) / snapshot.idealWeightKg) * 100).toFixed(1));
  const obesityBadge = m.obesityPercentage
    ? normalizeBadge(m.obesityPercentage.rating, m.obesityPercentage.ratingLabel)
    : obesityValue < -10
      ? { label: 'Baixo', tone: 'sky' as MetricBadgeTone }
      : obesityValue <= 10
        ? { label: 'Saudável', tone: 'emerald' as MetricBadgeTone }
        : obesityValue <= 20
          ? { label: 'Moderado', tone: 'amber' as MetricBadgeTone }
          : obesityValue <= 30
            ? { label: 'Alto', tone: 'orange' as MetricBadgeTone }
            : { label: 'Obeso', tone: 'rose' as MetricBadgeTone };

  const musclePctVal =
    m.musclePercentage?.value ??
    (m.weightKg > 0 ? Number(((m.muscleMassKg.value / m.weightKg) * 100).toFixed(1)) : 0);
  const musclePctBadge = normalizeBadge(
    m.musclePercentage?.rating ?? m.muscleMassKg.rating,
    m.musclePercentage?.ratingLabel ?? m.muscleMassKg.ratingLabel
  );

  const skeletalPctVal = m.skeletalMusclePercentage?.value ?? null;
  const skeletalKgVal = m.skeletalMuscleMassKg?.value ?? null;

  const minHealthyFatKg = Number((snapshot.idealWeightKg * (minFat / 100)).toFixed(1));
  const maxHealthyFatKg = Number((snapshot.idealWeightKg * (maxFat / 100)).toFixed(1));
  const minHealthyMuscleKg = Number((snapshot.idealWeightKg * (minMusclePct / 100)).toFixed(1));
  const maxHealthyMuscleKg = Number((snapshot.idealWeightKg * (maxMusclePct / 100)).toFixed(1));
  const minHealthySkeletalKg = Number((snapshot.idealWeightKg * (minSkeletalPct / 100)).toFixed(1));
  const maxHealthySkeletalKg = Number((snapshot.idealWeightKg * (maxSkeletalPct / 100)).toFixed(1));
  const minHealthyWaterL = Number((snapshot.idealWeightKg * (minWater / 100)).toFixed(1));
  const maxHealthyWaterL = Number((snapshot.idealWeightKg * (maxWater / 100)).toFixed(1));
  const minBoneKg = Number((snapshot.idealWeightKg * (isMale ? 0.038 : 0.034)).toFixed(1));
  const maxBoneKg = Number((snapshot.idealWeightKg * (isMale ? 0.052 : 0.046)).toFixed(1));

  const bmiBadge = normalizeBadge(m.bmi.rating, m.bmi.ratingLabel);
  const fatBadge = normalizeBadge(m.bodyFatPercentage.rating, m.bodyFatPercentage.ratingLabel);
  const fatMassBadge = normalizeBadge(m.fatMassKg.rating, m.fatMassKg.ratingLabel);
  const muscleMassBadge = normalizeBadge(m.muscleMassKg.rating, m.muscleMassKg.ratingLabel);
  const skeletalPctBadge =
    skeletalPctVal !== null
      ? normalizeBadge(m.skeletalMusclePercentage?.rating, m.skeletalMusclePercentage?.ratingLabel)
      : { label: 'Baixo', tone: 'sky' as MetricBadgeTone };
  const skeletalKgBadge =
    skeletalKgVal !== null
      ? normalizeBadge(m.skeletalMuscleMassKg?.rating, m.skeletalMuscleMassKg?.ratingLabel)
      : { label: 'Baixo', tone: 'sky' as MetricBadgeTone };
  const proteinBadge = normalizeBadge(m.proteinPercentage.rating, m.proteinPercentage.ratingLabel);
  const waterBadge = normalizeBadge(m.waterPercentage.rating, m.waterPercentage.ratingLabel);
  const visceralBadge = normalizeBadge(m.visceralFat.rating, m.visceralFat.ratingLabel);
  const metabolicAgeBadge =
    m.metabolicAge.value <= snapshot.age
      ? { label: 'Excelente', tone: 'teal' as MetricBadgeTone }
      : m.metabolicAge.value <= snapshot.age + 4
        ? { label: 'Moderado', tone: 'amber' as MetricBadgeTone }
        : { label: 'Alto', tone: 'orange' as MetricBadgeTone };

  const items: DetailedMetricItem[] = [
    {
      id: 'weight',
      label: 'Peso Corporal',
      value: m.weightKg,
      formattedValue: m.weightKg.toFixed(1),
      unit: 'kg',
      badgeLabel: weightClass.label,
      badgeTone: weightClass.tone,
      minHealthy: Number(thresholds.lowMaxKg.toFixed(1)),
      maxHealthy: Number(thresholds.healthyMaxKg.toFixed(1)),
      scaleMin: thresholds.minKg,
      scaleMax: thresholds.maxKg,
      description:
        'Massa corporal total medida pela balança. Os limiares saudáveis são calculados proporcionalmente à sua altura.',
      referenceText: `Faixa saudável: ${formatThresholdKg(thresholds.lowMaxKg)} – ${formatThresholdKg(thresholds.healthyMaxKg)} kg`
    },
    {
      id: 'bmi',
      label: 'IMC (Índice de Massa Corporal)',
      value: m.bmi.value,
      formattedValue: m.bmi.value.toFixed(1),
      unit: 'kg/m²',
      badgeLabel: bmiBadge.label,
      badgeTone: bmiBadge.tone,
      minHealthy: 18.5,
      maxHealthy: 24.9,
      scaleMin: 14,
      scaleMax: 38,
      description:
        'Relação entre peso e altura ao quadrado. Indicador clássico de triagem ponderal.',
      referenceText: 'Faixa saudável: 18.5 – 24.9 kg/m²'
    },
    {
      id: 'bodyFatPercentage',
      label: 'Gordura Corporal',
      value: m.bodyFatPercentage.value,
      formattedValue: m.bodyFatPercentage.value.toFixed(1),
      unit: '%',
      badgeLabel: fatBadge.label,
      badgeTone: fatBadge.tone,
      minHealthy: minFat,
      maxHealthy: maxFat,
      scaleMin: 5,
      scaleMax: 45,
      description:
        'Proporção de tecido adiposo em relação ao peso total. Calculada via impedância elétrica (Kushner) ou estimativa biométrica.',
      referenceText: `Faixa saudável: ${minFat}% – ${maxFat}%`
    },
    {
      id: 'fatMassKg',
      label: 'Peso da Gordura',
      value: m.fatMassKg.value,
      formattedValue: m.fatMassKg.value.toFixed(1),
      unit: 'kg',
      badgeLabel: fatMassBadge.label,
      badgeTone: fatMassBadge.tone,
      minHealthy: minHealthyFatKg,
      maxHealthy: maxHealthyFatKg,
      scaleMin: 3,
      scaleMax: Math.max(45, Number((m.fatMassKg.value * 1.4).toFixed(1))),
      description: 'Quantidade absoluta de gordura corporal armazenada no organismo em quilogramas.',
      referenceText: `Referência para peso ideal: ${minHealthyFatKg} – ${maxHealthyFatKg} kg`
    },
    {
      id: 'obesityPercentage',
      label: 'Grau de Obesidade',
      value: obesityValue,
      formattedValue: `${obesityValue > 0 ? '+' : ''}${obesityValue.toFixed(1)}`,
      unit: '%',
      badgeLabel: obesityBadge.label,
      badgeTone: obesityBadge.tone,
      minHealthy: -10,
      maxHealthy: 10,
      scaleMin: -30,
      scaleMax: 60,
      description:
        'Desvio percentual do peso atual em comparação ao peso ideal padrão para a sua estatura.',
      referenceText: 'Faixa normal: -10% a +10%'
    },
    {
      id: 'musclePercentage',
      label: 'Taxa de Massa Muscular',
      value: musclePctVal,
      formattedValue: musclePctVal.toFixed(1),
      unit: '%',
      badgeLabel: musclePctBadge.label,
      badgeTone: musclePctBadge.tone,
      minHealthy: minMusclePct,
      maxHealthy: maxMusclePct,
      scaleMin: 35,
      scaleMax: 85,
      description:
        'Percentual do peso corporal composto por massa muscular total (músculo esquelético, liso e cardíaco).',
      referenceText: `Faixa recomendada: ≥ ${minMusclePct}% (ideal ${minMusclePct}% – ${maxMusclePct}%)`
    },
    {
      id: 'muscleMassKg',
      label: 'Massa Muscular',
      value: m.muscleMassKg.value,
      formattedValue: m.muscleMassKg.value.toFixed(1),
      unit: 'kg',
      badgeLabel: muscleMassBadge.label,
      badgeTone: muscleMassBadge.tone,
      minHealthy: minHealthyMuscleKg,
      maxHealthy: maxHealthyMuscleKg,
      scaleMin: 20,
      scaleMax: Math.max(85, Number((m.muscleMassKg.value * 1.25).toFixed(1))),
      description:
        'Peso absoluto da musculatura corporal. Mais massa muscular eleva o gasto calórico basal.',
      referenceText: `Referência estimada: ${minHealthyMuscleKg} – ${maxHealthyMuscleKg} kg`
    },
    {
      id: 'skeletalMusclePercentage',
      label: 'Massa Muscular Esquelética',
      value: skeletalPctVal,
      formattedValue: skeletalPctVal !== null ? skeletalPctVal.toFixed(1) : '--',
      unit: '%',
      badgeLabel: skeletalPctVal !== null ? skeletalPctBadge.label : 'Legado',
      badgeTone: skeletalPctVal !== null ? skeletalPctBadge.tone : 'sky',
      minHealthy: minSkeletalPct,
      maxHealthy: maxSkeletalPct,
      scaleMin: 18,
      scaleMax: 55,
      description:
        'Percentual dos músculos ligados aos ossos (responsáveis por postura, força e movimento, equação de Janssen).',
      referenceText: `Faixa saudável: ${minSkeletalPct}% – ${maxSkeletalPct}%`
    },
    {
      id: 'skeletalMuscleMassKg',
      label: 'Peso Muscular Esquelético',
      value: skeletalKgVal,
      formattedValue: skeletalKgVal !== null ? skeletalKgVal.toFixed(1) : '--',
      unit: 'kg',
      badgeLabel: skeletalKgVal !== null ? skeletalKgBadge.label : 'Legado',
      badgeTone: skeletalKgVal !== null ? skeletalKgBadge.tone : 'sky',
      minHealthy: minHealthySkeletalKg,
      maxHealthy: maxHealthySkeletalKg,
      scaleMin: 12,
      scaleMax: Math.max(55, Number(((skeletalKgVal ?? 40) * 1.3).toFixed(1))),
      description: 'Massa absoluta de músculo esquelético ativo que responde diretamente a treino de força.',
      referenceText: `Referência estimada: ${minHealthySkeletalKg} – ${maxHealthySkeletalKg} kg`
    },
    {
      id: 'proteinPercentage',
      label: 'Taxa de Proteína',
      value: m.proteinPercentage.value,
      formattedValue: m.proteinPercentage.value.toFixed(1),
      unit: '%',
      badgeLabel: proteinBadge.label,
      badgeTone: proteinBadge.tone,
      minHealthy: 16,
      maxHealthy: 22,
      scaleMin: 10,
      scaleMax: 26,
      description:
        'Indicador proteico associado à preservação de massa magra, tecidos e imunidade.',
      referenceText: 'Faixa saudável: 16% – 22%'
    },
    {
      id: 'waterPercentage',
      label: 'Água Corporal',
      value: m.waterPercentage.value,
      formattedValue: m.waterPercentage.value.toFixed(1),
      unit: '%',
      badgeLabel: waterBadge.label,
      badgeTone: waterBadge.tone,
      minHealthy: minWater,
      maxHealthy: maxWater,
      scaleMin: 35,
      scaleMax: 75,
      description:
        'Percentual de hidratação total do corpo. Flutuações diárias de peso costumam refletir variações hídricas.',
      referenceText: `Faixa saudável: ${minWater}% – ${maxWater}%`
    },
    {
      id: 'waterLiters',
      label: 'Volume de Água',
      value: m.waterLiters.value,
      formattedValue: m.waterLiters.value.toFixed(1),
      unit: 'L',
      badgeLabel: waterBadge.label,
      badgeTone: waterBadge.tone,
      minHealthy: minHealthyWaterL,
      maxHealthy: maxHealthyWaterL,
      scaleMin: 20,
      scaleMax: Math.max(65, Number((m.waterLiters.value * 1.3).toFixed(1))),
      description: 'Volume estimado de água intra e extracelular em litros (aprox. 73.2% da LBM).',
      referenceText: `Referência estimada: ${minHealthyWaterL} – ${maxHealthyWaterL} L`
    },
    {
      id: 'bmrKcal',
      label: 'Metabolismo Basal (TMB)',
      value: m.bmrKcal.value,
      formattedValue: String(Math.round(m.bmrKcal.value)),
      unit: 'kcal',
      badgeLabel: 'Saudável',
      badgeTone: 'emerald',
      minHealthy: isMale ? 1500 : 1200,
      maxHealthy: isMale ? 2200 : 1800,
      scaleMin: 900,
      scaleMax: 2800,
      description:
        'Gasto energético mínimo diário em repouso absoluto estimado pela equação de Mifflin-St Jeor.',
      referenceText: `Referência adulta: ${isMale ? '1500 – 2200' : '1200 – 1800'} kcal/dia`
    },
    {
      id: 'boneMassKg',
      label: 'Massa Óssea',
      value: m.boneMassKg.value,
      formattedValue: m.boneMassKg.value.toFixed(1),
      unit: 'kg',
      badgeLabel: 'Saudável',
      badgeTone: 'emerald',
      minHealthy: minBoneKg,
      maxHealthy: maxBoneKg,
      scaleMin: 1.5,
      scaleMax: 6.0,
      description: 'Estimativa de conteúdo mineral ósseo estrutural com base no peso e biotipo.',
      referenceText: `Referência estimada: ${minBoneKg} – ${maxBoneKg} kg`
    },
    {
      id: 'metabolicAge',
      label: 'Idade Metabólica',
      value: m.metabolicAge.value,
      formattedValue: String(Math.round(m.metabolicAge.value)),
      unit: 'anos',
      badgeLabel: metabolicAgeBadge.label,
      badgeTone: metabolicAgeBadge.tone,
      minHealthy: Math.max(18, snapshot.age - 8),
      maxHealthy: snapshot.age,
      scaleMin: 18,
      scaleMax: 80,
      description:
        'Comparação da eficiência metabólica e percentual de gordura com a idade cronológica real.',
      referenceText: `Ideal: ≤ ${snapshot.age} anos (sua idade na medição)`
    },
    {
      id: 'leanBodyMassKg',
      label: 'Massa Livre de Gordura (LBM)',
      value: m.leanBodyMassKg.value,
      formattedValue: m.leanBodyMassKg.value.toFixed(1),
      unit: 'kg',
      badgeLabel: 'Saudável',
      badgeTone: 'emerald',
      minHealthy: Number((snapshot.idealWeightKg * (1 - maxFat / 100)).toFixed(1)),
      maxHealthy: Number((snapshot.idealWeightKg * (1 - minFat / 100)).toFixed(1)),
      scaleMin: 25,
      scaleMax: Math.max(90, Number((m.leanBodyMassKg.value * 1.25).toFixed(1))),
      description:
        'Soma de músculos, água, órgãos e ossos — todo o peso corporal exceto a gordura.',
      referenceText: `Composição magra total para ${snapshot.heightCm} cm`
    },
    {
      id: 'visceralFat',
      label: 'Gordura Visceral',
      value: m.visceralFat.value,
      formattedValue: String(Math.round(m.visceralFat.value)),
      unit: 'pts',
      badgeLabel: visceralBadge.label,
      badgeTone: visceralBadge.tone,
      minHealthy: 1,
      maxHealthy: 9,
      scaleMin: 1,
      scaleMax: 30,
      description:
        'Índice de gordura profunda ao redor dos órgãos abdominais. Valores até 9 indicam excelente saúde metabólica.',
      referenceText: 'Saudável: 1–9 • Atenção: 10–14 • Risco: 15+'
    },
    {
      id: 'idealWeightKg',
      label: 'Peso Ideal de Referência',
      value: snapshot.idealWeightKg,
      formattedValue: snapshot.idealWeightKg.toFixed(1),
      unit: 'kg',
      badgeLabel: Math.abs(m.weightKg - snapshot.idealWeightKg) <= 3 ? 'Excelente' : 'Saudável',
      badgeTone: Math.abs(m.weightKg - snapshot.idealWeightKg) <= 3 ? 'teal' : 'emerald',
      minHealthy: Number(thresholds.lowMaxKg.toFixed(1)),
      maxHealthy: Number(thresholds.healthyMaxKg.toFixed(1)),
      scaleMin: thresholds.minKg,
      scaleMax: thresholds.maxKg,
      description:
        'Peso padrão calculado para IMC alvo de 21.45 kg/m² considerando sua estatura na data da medição.',
      referenceText: `Baseado na altura de ${snapshot.heightCm} cm`
    }
  ];

  return { snapshot, items };
};

export type BodyCompositionComponentId = 'water' | 'fat' | 'protein' | 'bone';

export interface BodyCompositionComponent {
  id: BodyCompositionComponentId;
  label: string;
  kg: number;
  percentage: number;
  silhouetteSharePct: number;
  standardMinPct: number;
  standardMaxPct: number;
  scaleMinPct: number;
  scaleMaxPct: number;
  status: 'low' | 'standard' | 'high';
  statusLabel: string;
  tone: MetricBadgeTone;
}

export interface BodyTypeMatrixCell {
  id: BodyTypeId;
  assessment: BodyTypeAssessment;
  fatRow: 'high' | 'normal' | 'low';
  bmiCol: 'low' | 'normal' | 'high';
  subPosition?: 'left' | 'right';
}

export interface WeightControlBarItem {
  id: 'weight' | 'muscle' | 'fat';
  label: string;
  currentKg: number;
  targetKg: number;
  deltaKg: number;
  scaleMaxKg: number;
  actionLabel: string;
  tone: MetricBadgeTone;
}

export interface ReportAnalysisData {
  snapshot: ResolvedMeasurementSnapshot;
  composition: {
    totalWeightKg: number;
    componentsSumKg: number;
    components: BodyCompositionComponent[];
  };
  bodyType: {
    detected: BodyTypeAssessment;
    bmiValue: number;
    fatPercentage: number;
    minHealthyFat: number;
    maxHealthyFat: number;
    matrixCells: BodyTypeMatrixCell[];
  };
  weightControl: {
    idealWeightKg: number;
    currentWeightKg: number;
    targetWeightKg?: number;
    summary: string;
    advice: WeightControlAdvice;
    items: WeightControlBarItem[];
  };
}

export const BODY_TYPE_MATRIX_CELLS: BodyTypeMatrixCell[] = [
  // Gordura Alta
  {
    id: 'hidden_obesity',
    assessment: BODY_TYPE_DEFINITIONS.hidden_obesity,
    fatRow: 'high',
    bmiCol: 'low'
  },
  {
    id: 'slightly_overweight',
    assessment: BODY_TYPE_DEFINITIONS.slightly_overweight,
    fatRow: 'high',
    bmiCol: 'normal'
  },
  {
    id: 'obesity',
    assessment: BODY_TYPE_DEFINITIONS.obesity,
    fatRow: 'high',
    bmiCol: 'high'
  },
  // Gordura Normal
  {
    id: 'slightly_underweight',
    assessment: BODY_TYPE_DEFINITIONS.slightly_underweight,
    fatRow: 'normal',
    bmiCol: 'low'
  },
  {
    id: 'healthy',
    assessment: BODY_TYPE_DEFINITIONS.healthy,
    fatRow: 'normal',
    bmiCol: 'normal'
  },
  {
    id: 'muscular_obesity',
    assessment: BODY_TYPE_DEFINITIONS.muscular_obesity,
    fatRow: 'normal',
    bmiCol: 'high'
  },
  // Gordura Baixa
  {
    id: 'skeletal_thin',
    assessment: BODY_TYPE_DEFINITIONS.skeletal_thin,
    fatRow: 'low',
    bmiCol: 'low',
    subPosition: 'left'
  },
  {
    id: 'thin',
    assessment: BODY_TYPE_DEFINITIONS.thin,
    fatRow: 'low',
    bmiCol: 'low',
    subPosition: 'right'
  },
  {
    id: 'lean_muscular',
    assessment: BODY_TYPE_DEFINITIONS.lean_muscular,
    fatRow: 'low',
    bmiCol: 'normal',
    subPosition: 'left'
  },
  {
    id: 'muscular',
    assessment: BODY_TYPE_DEFINITIONS.muscular,
    fatRow: 'low',
    bmiCol: 'normal',
    subPosition: 'right'
  },
  {
    id: 'athlete',
    assessment: BODY_TYPE_DEFINITIONS.athlete,
    fatRow: 'low',
    bmiCol: 'high'
  }
];

const classifyStandardRange = (
  value: number,
  minStd: number,
  maxStd: number,
  highIsRisk: boolean
): { status: 'low' | 'standard' | 'high'; statusLabel: string; tone: MetricBadgeTone } => {
  if (value < minStd) {
    return { status: 'low', statusLabel: 'Baixo', tone: 'sky' };
  }
  if (value <= maxStd) {
    return { status: 'standard', statusLabel: 'Padrão', tone: 'emerald' };
  }
  return highIsRisk
    ? { status: 'high', statusLabel: 'Alto', tone: 'rose' }
    : { status: 'high', statusLabel: 'Elevado', tone: 'teal' };
};

export const buildReportAnalysis = (
  record: MeasurementRecord,
  fallbackUser: UserProfile
): ReportAnalysisData => {
  const m = record.metrics;
  const snapshot = resolveMeasurementSnapshot(record, fallbackUser);
  const isMale = snapshot.gender === 'male';
  const safeWeightKg = Math.max(1, Number(m.weightKg.toFixed(1)));

  const minFat = m.bodyFatPercentage.minHealthy ?? (isMale ? 10 : 18);
  const maxFat = m.bodyFatPercentage.maxHealthy ?? (isMale ? 20 : 28);
  const minWater = m.waterPercentage.minHealthy ?? (isMale ? 55 : 45);
  const maxWater = m.waterPercentage.maxHealthy ?? (isMale ? 65 : 60);
  const minMusclePct = m.musclePercentage?.minHealthy ?? (isMale ? 60 : 50);
  const minProtein = 16;
  const maxProtein = 22;
  const minBonePct = isMale ? 3.8 : 3.4;
  const maxBonePct = isMale ? 5.2 : 4.6;

  const waterKg = Number(Math.max(0, m.waterLiters.value).toFixed(1));
  const waterPct = Number(Math.max(0, m.waterPercentage.value).toFixed(1));
  const fatKg = Number(Math.max(0, m.fatMassKg.value).toFixed(1));
  const fatPct = Number(Math.max(0, m.bodyFatPercentage.value).toFixed(1));
  const proteinPct = Number(Math.max(0, m.proteinPercentage.value).toFixed(1));
  const proteinKg = Number(Math.max(0, safeWeightKg * (proteinPct / 100)).toFixed(1));
  const boneKg = Number(Math.max(0, m.boneMassKg.value).toFixed(1));
  const bonePct = Number(((boneKg / safeWeightKg) * 100).toFixed(1));

  const rawSumPct = Math.max(1, waterPct + fatPct + proteinPct + bonePct);
  const waterShare = Number(((waterPct / rawSumPct) * 100).toFixed(2));
  const fatShare = Number(((fatPct / rawSumPct) * 100).toFixed(2));
  const proteinShare = Number(((proteinPct / rawSumPct) * 100).toFixed(2));
  const boneShare = Number(Math.max(0, 100 - (waterShare + fatShare + proteinShare)).toFixed(2));

  const components: BodyCompositionComponent[] = [
    {
      id: 'water',
      label: 'Água',
      kg: waterKg,
      percentage: waterPct,
      silhouetteSharePct: waterShare,
      standardMinPct: minWater,
      standardMaxPct: maxWater,
      scaleMinPct: 30,
      scaleMaxPct: 75,
      ...classifyStandardRange(waterPct, minWater, maxWater, false)
    },
    {
      id: 'fat',
      label: 'Gordura',
      kg: fatKg,
      percentage: fatPct,
      silhouetteSharePct: fatShare,
      standardMinPct: minFat,
      standardMaxPct: maxFat,
      scaleMinPct: 4,
      scaleMaxPct: 55,
      ...classifyStandardRange(fatPct, minFat, maxFat, true)
    },
    {
      id: 'protein',
      label: 'Proteína',
      kg: proteinKg,
      percentage: proteinPct,
      silhouetteSharePct: proteinShare,
      standardMinPct: minProtein,
      standardMaxPct: maxProtein,
      scaleMinPct: 8,
      scaleMaxPct: 28,
      ...classifyStandardRange(proteinPct, minProtein, maxProtein, false)
    },
    {
      id: 'bone',
      label: 'Osso',
      kg: boneKg,
      percentage: bonePct,
      silhouetteSharePct: boneShare,
      standardMinPct: minBonePct,
      standardMaxPct: maxBonePct,
      scaleMinPct: 2,
      scaleMaxPct: 7,
      ...classifyStandardRange(bonePct, minBonePct, maxBonePct, false)
    }
  ];

  const componentsSumKg = Number((waterKg + fatKg + proteinKg + boneKg).toFixed(1));

  const detectedBodyType =
    m.bodyType ?? classifyBodyType(m.bmi.value, fatPct, minFat, maxFat);

  const musclePctVal =
    m.musclePercentage?.value ??
    Number(((m.muscleMassKg.value / safeWeightKg) * 100).toFixed(1));

  const advice =
    m.weightControlAdvice ??
    calculateWeightControlAdvice(
      safeWeightKg,
      snapshot.idealWeightKg,
      fatKg,
      fatPct,
      m.muscleMassKg.value,
      musclePctVal,
      minFat,
      maxFat,
      minMusclePct,
      snapshot.gender
    );

  const buildWeightAction = (
    delta: number,
    preferGainTone = false
  ): { actionLabel: string; tone: MetricBadgeTone } => {
    if (Math.abs(delta) < 0.05) {
      return { actionLabel: 'Manter', tone: 'emerald' };
    }
    if (delta > 0) {
      return { actionLabel: 'Ganhar', tone: preferGainTone ? 'teal' : 'sky' };
    }
    return { actionLabel: 'Reduzir', tone: 'amber' };
  };

  const targetMuscleKg = Number(Math.max(0, m.muscleMassKg.value + advice.muscleDeltaKg).toFixed(1));
  const targetFatKg = Number(Math.max(0, fatKg + advice.fatDeltaKg).toFixed(1));

  const weightAction = buildWeightAction(advice.weightDeltaKg);
  const muscleAction = buildWeightAction(advice.muscleDeltaKg, true);
  const fatAction = buildWeightAction(advice.fatDeltaKg);

  const weightControlItems: WeightControlBarItem[] = [
    {
      id: 'weight',
      label: 'Peso (Kg)',
      currentKg: safeWeightKg,
      targetKg: advice.idealWeightKg,
      deltaKg: advice.weightDeltaKg,
      scaleMaxKg: Number((Math.max(safeWeightKg, advice.idealWeightKg) * 1.15).toFixed(1)),
      ...weightAction
    },
    {
      id: 'muscle',
      label: 'Massa muscular (Kg)',
      currentKg: Number(m.muscleMassKg.value.toFixed(1)),
      targetKg: targetMuscleKg,
      deltaKg: advice.muscleDeltaKg,
      scaleMaxKg: Number((Math.max(m.muscleMassKg.value, targetMuscleKg) * 1.2).toFixed(1)),
      ...muscleAction
    },
    {
      id: 'fat',
      label: 'Gordura (Kg)',
      currentKg: fatKg,
      targetKg: targetFatKg,
      deltaKg: advice.fatDeltaKg,
      scaleMaxKg: Number((Math.max(fatKg, targetFatKg, 15) * 1.2).toFixed(1)),
      ...fatAction
    }
  ];

  return {
    snapshot,
    composition: {
      totalWeightKg: safeWeightKg,
      componentsSumKg,
      components
    },
    bodyType: {
      detected: detectedBodyType,
      bmiValue: m.bmi.value,
      fatPercentage: fatPct,
      minHealthyFat: minFat,
      maxHealthyFat: maxFat,
      matrixCells: BODY_TYPE_MATRIX_CELLS
    },
    weightControl: {
      idealWeightKg: advice.idealWeightKg,
      currentWeightKg: safeWeightKg,
      targetWeightKg: snapshot.targetWeightKg,
      summary: advice.summary,
      advice,
      items: weightControlItems
    }
  };
};
