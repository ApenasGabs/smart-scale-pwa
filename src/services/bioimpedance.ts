import {
  UserProfile,
  CompleteBodyMetrics,
  MetricDetail,
  HealthRating,
  BodyTypeId,
  BodyTypeAssessment,
  WeightControlAdvice,
  Gender
} from '../types';

export const BODY_TYPE_DEFINITIONS: Record<BodyTypeId, BodyTypeAssessment> = {
  athlete: {
    id: 'athlete',
    label: 'Atleta',
    description: 'Excelente desenvolvimento muscular com percentual de gordura reduzido e alto condicionamento físico.',
    bmiCategory: 'high',
    fatCategory: 'low'
  },
  muscular_obesity: {
    id: 'muscular_obesity',
    label: 'Obesidade muscular',
    description: 'Peso elevado impulsionado por grande volume muscular com gordura dentro da faixa padrão.',
    bmiCategory: 'high',
    fatCategory: 'normal'
  },
  obesity: {
    id: 'obesity',
    label: 'Obesidade',
    description: 'IMC e percentual de gordura acima da faixa ideal. Priorize déficit calórico leve e atividade física regular.',
    bmiCategory: 'high',
    fatCategory: 'high'
  },
  muscular: {
    id: 'muscular',
    label: 'Muscular',
    description: 'Composição equilibrada com excelente massa muscular e baixo acúmulo de gordura corporal.',
    bmiCategory: 'normal',
    fatCategory: 'low'
  },
  healthy: {
    id: 'healthy',
    label: 'Saudável',
    description: 'Equilíbrio ideal entre peso, massa muscular e percentual de gordura para sua estatura.',
    bmiCategory: 'normal',
    fatCategory: 'normal'
  },
  slightly_overweight: {
    id: 'slightly_overweight',
    label: 'Levemente acima do peso',
    description: 'Pequeno excesso de gordura corporal em relação à faixa recomendada. Ajustes graduais trazem rápido retorno.',
    bmiCategory: 'high',
    fatCategory: 'high'
  },
  lean_muscular: {
    id: 'lean_muscular',
    label: 'Muscular esbelto',
    description: 'Biotipo enxuto com baixo índice de gordura e boa definição muscular.',
    bmiCategory: 'normal',
    fatCategory: 'low'
  },
  thin: {
    id: 'thin',
    label: 'Magro',
    description: 'Peso e gordura abaixo da faixa padrão. Avalie reforço nutricional e treino de força.',
    bmiCategory: 'low',
    fatCategory: 'low'
  },
  hidden_obesity: {
    id: 'hidden_obesity',
    label: 'Obesidade oculta',
    description: 'Peso ou IMC aparentemente normal, porém com percentual de gordura elevado e baixa reserva muscular.',
    bmiCategory: 'normal',
    fatCategory: 'high'
  },
  skeletal_thin: {
    id: 'skeletal_thin',
    label: 'Magro esquelético',
    description: 'Peso e reservas de gordura e músculo bastante reduzidos. Recomenda-se acompanhamento nutricional.',
    bmiCategory: 'low',
    fatCategory: 'low'
  },
  slightly_underweight: {
    id: 'slightly_underweight',
    label: 'Levemente abaixo do peso',
    description: 'IMC um pouco abaixo do ideal, mantendo percentual de gordura dentro da normalidade.',
    bmiCategory: 'low',
    fatCategory: 'normal'
  }
};

export const calculateAge = (birthDateStr: string, referenceDate: Date = new Date()): number => {
  const birth = new Date(birthDateStr);
  if (Number.isNaN(birth.getTime())) {
    return 30;
  }
  let age = referenceDate.getFullYear() - birth.getFullYear();
  const m = referenceDate.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && referenceDate.getDate() < birth.getDate())) {
    age--;
  }
  return Math.max(10, Math.min(100, age));
};

export const classifyBodyType = (
  bmiVal: number,
  fatPercentage: number,
  minFat: number,
  maxFat: number
): BodyTypeAssessment => {
  if (bmiVal < 18.5) {
    if (fatPercentage < minFat - 2) return BODY_TYPE_DEFINITIONS.skeletal_thin;
    if (fatPercentage < minFat) return BODY_TYPE_DEFINITIONS.thin;
    if (fatPercentage <= maxFat) return BODY_TYPE_DEFINITIONS.slightly_underweight;
    return BODY_TYPE_DEFINITIONS.hidden_obesity;
  }

  if (bmiVal < 25) {
    if (fatPercentage < minFat) {
      return bmiVal < 22 ? BODY_TYPE_DEFINITIONS.lean_muscular : BODY_TYPE_DEFINITIONS.muscular;
    }
    if (fatPercentage <= maxFat) {
      return BODY_TYPE_DEFINITIONS.healthy;
    }
    return bmiVal < 22 ? BODY_TYPE_DEFINITIONS.hidden_obesity : BODY_TYPE_DEFINITIONS.slightly_overweight;
  }

  if (fatPercentage < minFat) {
    return BODY_TYPE_DEFINITIONS.athlete;
  }
  if (fatPercentage <= maxFat) {
    return BODY_TYPE_DEFINITIONS.muscular_obesity;
  }
  if (bmiVal < 27.5 && fatPercentage <= maxFat + 5) {
    return BODY_TYPE_DEFINITIONS.slightly_overweight;
  }
  return BODY_TYPE_DEFINITIONS.obesity;
};

export const calculateWeightControlAdvice = (
  weightKg: number,
  idealWeightKg: number,
  fatMassKg: number,
  fatPercentage: number,
  muscleMassKg: number,
  musclePercentage: number,
  minFat: number,
  maxFat: number,
  minMusclePct: number,
  gender: Gender
): WeightControlAdvice => {
  const weightDeltaKg = Number((idealWeightKg - weightKg).toFixed(1));
  const idealFatPct = gender === 'male' ? 15 : 23;

  let fatDeltaKg = 0;
  if (fatPercentage > maxFat) {
    const referenceWeight = Math.min(weightKg, idealWeightKg);
    const targetFatMass = referenceWeight * (idealFatPct / 100);
    fatDeltaKg = Number(Math.min(-0.1, targetFatMass - fatMassKg).toFixed(1));
  } else if (fatPercentage < minFat) {
    const referenceWeight = Math.max(weightKg, idealWeightKg);
    const targetFatMass = referenceWeight * (minFat / 100);
    fatDeltaKg = Number(Math.max(0.1, targetFatMass - fatMassKg).toFixed(1));
  }

  const targetMusclePct = gender === 'male' ? 68 : 58;
  const targetMuscleMass = idealWeightKg * (targetMusclePct / 100);
  const muscleDeltaKg =
    muscleMassKg < targetMuscleMass || musclePercentage < minMusclePct
      ? Number(Math.max(0.1, targetMuscleMass - muscleMassKg).toFixed(1))
      : 0;

  let summary = 'Composição corporal equilibrada. Mantenha seus hábitos atuais.';
  if (fatDeltaKg < 0 && muscleDeltaKg > 0) {
    summary = 'Recomenda-se reduzir gordura corporal enquanto fortalece a massa muscular.';
  } else if (fatDeltaKg < 0) {
    summary = 'Recomenda-se reduzir peso e gordura corporal preservando a massa muscular.';
  } else if (muscleDeltaKg > 0) {
    summary = 'Recomenda-se ganho gradual de massa muscular e peso corporal.';
  } else if (fatDeltaKg > 0) {
    summary = 'Percentual de gordura abaixo do mínimo saudável. Recomenda-se ganho leve de peso.';
  }

  return {
    idealWeightKg,
    weightDeltaKg,
    muscleDeltaKg,
    fatDeltaKg,
    summary
  };
};

const rateObesity = (obesityVal: number): { rating: HealthRating; ratingLabel: string } => {
  if (obesityVal < -10) return { rating: 'low', ratingLabel: 'Abaixo do Peso' };
  if (obesityVal <= 10) return { rating: 'healthy', ratingLabel: 'Normal' };
  if (obesityVal <= 20) return { rating: 'moderate', ratingLabel: 'Sobrepeso' };
  if (obesityVal <= 30) return { rating: 'high', ratingLabel: 'Obesidade' };
  return { rating: 'very_high', ratingLabel: 'Obesidade Elevada' };
};

const rateUpperOptimalPercentage = (
  value: number,
  minHealthy: number,
  maxHealthy: number
): { rating: HealthRating; ratingLabel: string } => {
  if (value < minHealthy) return { rating: 'low', ratingLabel: 'Baixa' };
  if (value <= maxHealthy) return { rating: 'healthy', ratingLabel: 'Normal' };
  return { rating: 'healthy', ratingLabel: 'Excelente' };
};

export const calculateMetrics = (
  weightKg: number,
  impedanceOhms: number | undefined,
  user: UserProfile,
  referenceDate: Date = new Date()
): CompleteBodyMetrics => {
  const safeWeightKg = Math.max(1, weightKg);
  const safeHeightCm = Math.max(50, user.heightCm);
  const age = calculateAge(user.birthDate, referenceDate);
  const heightM = safeHeightCm / 100;
  const bmiVal = Number((safeWeightKg / (heightM * heightM)).toFixed(1));
  const idealWeightKg = Math.max(1, Number((heightM * heightM * 21.45).toFixed(1)));

  // 1. BMI Rating
  let bmiRating: HealthRating = 'healthy';
  let bmiLabel = 'Normal / Saudável';
  if (bmiVal < 18.5) {
    bmiRating = 'low';
    bmiLabel = 'Abaixo do Peso';
  } else if (bmiVal >= 25 && bmiVal < 30) {
    bmiRating = 'moderate';
    bmiLabel = 'Sobrepeso';
  } else if (bmiVal >= 30) {
    bmiRating = 'high';
    bmiLabel = 'Obesidade';
  }

  const bmiMetric: MetricDetail = {
    value: bmiVal,
    unit: 'kg/m²',
    label: 'IMC (Índice de Massa Corporal)',
    rating: bmiRating,
    ratingLabel: bmiLabel,
    minHealthy: 18.5,
    maxHealthy: 24.9
  };

  // 2. Obesidade (%) em relação ao peso ideal OKOK
  const obesityVal = Number((((safeWeightKg - idealWeightKg) / idealWeightKg) * 100).toFixed(1));
  const obesityAssessment = rateObesity(obesityVal);

  // 3. Gordura Corporal e Massa Magra
  const hasValidImpedance = Boolean(impedanceOhms && impedanceOhms > 100 && impedanceOhms < 1500);
  let fatPercentage = 0;
  let leanBodyMassKg = 0;

  if (hasValidImpedance && impedanceOhms) {
    // Equação de bioimpedância de Kushner baseada na resistência corporal (Ω)
    const heightSq = safeHeightCm * safeHeightCm;
    const genderConstant = user.gender === 'male' ? 5.2 : 0;
    leanBodyMassKg = 0.734 * (heightSq / impedanceOhms) + 0.116 * safeWeightKg + genderConstant;

    // Travas fisiológicas de segurança
    leanBodyMassKg = Math.max(safeWeightKg * 0.45, Math.min(safeWeightKg * 0.95, leanBodyMassKg));
    const fatMassKg = safeWeightKg - leanBodyMassKg;
    fatPercentage = Number(((fatMassKg / safeWeightKg) * 100).toFixed(1));
  } else {
    // Fallback: Fórmula empírica de Deurenberg para adultos
    const genderFactor = user.gender === 'male' ? 1 : 0;
    fatPercentage = Number((1.20 * bmiVal + 0.23 * age - 10.8 * genderFactor - 5.4).toFixed(1));
    fatPercentage = Math.max(5, Math.min(60, fatPercentage));
    const fatMass = safeWeightKg * (fatPercentage / 100);
    leanBodyMassKg = safeWeightKg - fatMass;
  }

  // Avaliação de Gordura
  let fatRating: HealthRating = 'healthy';
  let fatRatingLabel = 'Ideal';
  const minFat = user.gender === 'male' ? 10 : 18;
  const maxFat = user.gender === 'male' ? 20 : 28;

  if (fatPercentage < minFat) {
    fatRating = 'low';
    fatRatingLabel = 'Baixo';
  } else if (fatPercentage > maxFat && fatPercentage <= maxFat + 5) {
    fatRating = 'moderate';
    fatRatingLabel = 'Moderadamente Alto';
  } else if (fatPercentage > maxFat + 5) {
    fatRating = 'high';
    fatRatingLabel = 'Elevado';
  }

  const fatMassKgVal = Number((safeWeightKg * (fatPercentage / 100)).toFixed(1));
  const leanMassKgVal = Number(leanBodyMassKg.toFixed(1));

  // 4. Massa Óssea estimada
  const boneFactor = user.gender === 'male' ? 0.045 : 0.040;
  const boneMassKgVal = Number((safeWeightKg * boneFactor).toFixed(1));

  // 5. Massa Muscular Total (Massa Magra menos Massa Óssea) & Percentual Muscular
  const muscleMassKgVal = Number(Math.max(10, leanMassKgVal - boneMassKgVal).toFixed(1));
  const musclePercentageVal = Number(((muscleMassKgVal / safeWeightKg) * 100).toFixed(1));
  const minMusclePct = user.gender === 'male' ? 60 : 50;
  const maxMusclePct = user.gender === 'male' ? 78 : 68;
  const musclePctAssessment = rateUpperOptimalPercentage(musclePercentageVal, minMusclePct, maxMusclePct);

  // 6. Massa Muscular Esquelética (Janssen et al., 2000 com fallback proporcional)
  const genderNum = user.gender === 'male' ? 1 : 0;
  const rawSkeletalKg =
    hasValidImpedance && impedanceOhms
      ? 0.401 * ((safeHeightCm * safeHeightCm) / impedanceOhms) + 3.825 * genderNum - 0.071 * age + 5.102
      : muscleMassKgVal * (user.gender === 'male' ? 0.56 : 0.54);

  const maxSkeletalKg = Math.min(muscleMassKgVal * 0.85, safeWeightKg * 0.55);
  const minSkeletalKg = Math.min(maxSkeletalKg, safeWeightKg * 0.15);
  const skeletalMuscleMassKgVal = Number(
    Math.max(minSkeletalKg, Math.min(maxSkeletalKg, rawSkeletalKg)).toFixed(1)
  );
  const skeletalMusclePercentageVal = Number(((skeletalMuscleMassKgVal / safeWeightKg) * 100).toFixed(1));
  const minSkeletalPct = user.gender === 'male' ? 33 : 26;
  const maxSkeletalPct = user.gender === 'male' ? 44 : 36;
  const skeletalAssessment = rateUpperOptimalPercentage(
    skeletalMusclePercentageVal,
    minSkeletalPct,
    maxSkeletalPct
  );

  // 7. Água Corporal (Água compõe ~73.2% da massa livre de gordura)
  const waterLitersVal = Number((leanMassKgVal * 0.732).toFixed(1));
  const waterPercentageVal = Number(((waterLitersVal / safeWeightKg) * 100).toFixed(1));

  let waterRating: HealthRating = 'healthy';
  let waterLabel = 'Hidratação Normal';
  const minWater = user.gender === 'male' ? 55 : 45;
  const maxWater = user.gender === 'male' ? 65 : 60;
  if (waterPercentageVal < minWater) {
    waterRating = 'low';
    waterLabel = 'Baixa Hidratação';
  } else if (waterPercentageVal > maxWater) {
    waterRating = 'high';
    waterLabel = 'Alta Hidratação';
  }

  // 8. Gordura Visceral (Escala 1 a 50)
  const baseVisceral = Math.round(
    (bmiVal - 18) * 0.5 +
      (fatPercentage - (user.gender === 'male' ? 15 : 22)) * 0.25 +
      age * 0.08
  );
  const visceralVal = Math.max(1, Math.min(30, baseVisceral));
  let visceralRating: HealthRating = 'healthy';
  let visceralLabel = 'Excelente (1-9)';
  if (visceralVal >= 10 && visceralVal <= 14) {
    visceralRating = 'moderate';
    visceralLabel = 'Atenção (10-14)';
  } else if (visceralVal >= 15) {
    visceralRating = 'high';
    visceralLabel = 'Risco Cardiovascular (15+)';
  }

  // 9. TMB (Taxa Metabólica Basal) - Fórmula Mifflin-St Jeor
  const bmrBase = 10 * safeWeightKg + 6.25 * safeHeightCm - 5 * age + (user.gender === 'male' ? 5 : -161);
  const bmrVal = Math.round(bmrBase);

  // 10. Idade Metabólica
  const idealFat = user.gender === 'male' ? 15 : 23;
  const ageDelta = Math.round((fatPercentage - idealFat) * 0.5);
  const metabolicAgeVal = Math.max(18, Math.min(90, age + ageDelta));

  // 11. Proteína %
  const proteinVal = Number(Math.max(10, Math.min(25, 100 - (fatPercentage + waterPercentageVal + 4.5))).toFixed(1));

  // 12. Meta de peso, Tipo de Corpo (11 biotipos OKOK) e Dicas de Controle
  const hasTargetWeight = typeof user.targetWeightKg === 'number' && user.targetWeightKg > 0;
  const targetWeightKg = hasTargetWeight ? Number(user.targetWeightKg!.toFixed(1)) : undefined;
  const weightGoalDeltaKg =
    targetWeightKg !== undefined ? Number((safeWeightKg - targetWeightKg).toFixed(1)) : undefined;

  const bodyType = classifyBodyType(bmiVal, fatPercentage, minFat, maxFat);
  const weightControlAdvice = calculateWeightControlAdvice(
    safeWeightKg,
    idealWeightKg,
    fatMassKgVal,
    fatPercentage,
    muscleMassKgVal,
    musclePercentageVal,
    minFat,
    maxFat,
    minMusclePct,
    user.gender
  );

  return {
    weightKg: Number(safeWeightKg.toFixed(1)),
    impedanceOhms,
    idealWeightKg,
    targetWeightKg,
    weightGoalDeltaKg,
    bmi: bmiMetric,
    obesityPercentage: {
      value: obesityVal,
      unit: '%',
      label: 'Obesidade',
      rating: obesityAssessment.rating,
      ratingLabel: obesityAssessment.ratingLabel,
      minHealthy: -10,
      maxHealthy: 10
    },
    bodyFatPercentage: {
      value: fatPercentage,
      unit: '%',
      label: 'Gordura Corporal',
      rating: fatRating,
      ratingLabel: fatRatingLabel,
      minHealthy: minFat,
      maxHealthy: maxFat
    },
    fatMassKg: {
      value: fatMassKgVal,
      unit: 'kg',
      label: 'Massa Gorda',
      rating: fatRating,
      ratingLabel: fatRatingLabel
    },
    leanBodyMassKg: {
      value: leanMassKgVal,
      unit: 'kg',
      label: 'Massa Livre de Gordura',
      rating: 'healthy',
      ratingLabel: 'Saudável'
    },
    muscleMassKg: {
      value: muscleMassKgVal,
      unit: 'kg',
      label: 'Massa Muscular',
      rating: musclePctAssessment.rating,
      ratingLabel: musclePctAssessment.ratingLabel
    },
    musclePercentage: {
      value: musclePercentageVal,
      unit: '%',
      label: 'Taxa de Massa Muscular',
      rating: musclePctAssessment.rating,
      ratingLabel: musclePctAssessment.ratingLabel,
      minHealthy: minMusclePct,
      maxHealthy: maxMusclePct
    },
    skeletalMusclePercentage: {
      value: skeletalMusclePercentageVal,
      unit: '%',
      label: 'Massa Muscular Esquelética',
      rating: skeletalAssessment.rating,
      ratingLabel: skeletalAssessment.ratingLabel,
      minHealthy: minSkeletalPct,
      maxHealthy: maxSkeletalPct
    },
    skeletalMuscleMassKg: {
      value: skeletalMuscleMassKgVal,
      unit: 'kg',
      label: 'Peso Muscular Esquelético',
      rating: skeletalAssessment.rating,
      ratingLabel: skeletalAssessment.ratingLabel
    },
    waterPercentage: {
      value: waterPercentageVal,
      unit: '%',
      label: 'Água Corporal',
      rating: waterRating,
      ratingLabel: waterLabel,
      minHealthy: minWater,
      maxHealthy: maxWater
    },
    waterLiters: {
      value: waterLitersVal,
      unit: 'L',
      label: 'Volume de Água',
      rating: waterRating,
      ratingLabel: waterLabel
    },
    visceralFat: {
      value: visceralVal,
      unit: 'pts',
      label: 'Gordura Visceral',
      rating: visceralRating,
      ratingLabel: visceralLabel,
      minHealthy: 1,
      maxHealthy: 9
    },
    boneMassKg: {
      value: boneMassKgVal,
      unit: 'kg',
      label: 'Massa Óssea',
      rating: 'healthy',
      ratingLabel: 'Normal'
    },
    bmrKcal: {
      value: bmrVal,
      unit: 'kcal',
      label: 'Metabolismo Basal (TMB)',
      rating: 'healthy',
      ratingLabel: 'Estimativa'
    },
    metabolicAge: {
      value: metabolicAgeVal,
      unit: 'anos',
      label: 'Idade Metabólica',
      rating: metabolicAgeVal <= age ? 'healthy' : 'moderate',
      ratingLabel: metabolicAgeVal <= age ? 'Mais jovem ou igual' : 'Acima da idade real'
    },
    proteinPercentage: {
      value: proteinVal,
      unit: '%',
      label: 'Taxa de Proteína',
      rating: proteinVal >= 16 ? 'healthy' : 'moderate',
      ratingLabel: proteinVal >= 16 ? 'Adequada' : 'Baixa'
    },
    bodyType,
    weightControlAdvice
  };
};
