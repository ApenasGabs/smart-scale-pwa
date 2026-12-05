import { describe, it, expect } from 'vitest';
import {
  BODY_TYPE_DEFINITIONS,
  calculateAge,
  calculateMetrics,
  classifyBodyType
} from '../bioimpedance';
import { MeasurementRecord, UserProfile } from '../../types';

describe('Motor de Bioimpedância', () => {
  const mockUser: UserProfile = {
    id: 'test-user',
    name: 'Teste Silva',
    gender: 'male',
    heightCm: 180,
    birthDate: '1990-01-01',
    activityLevel: 'moderate',
    targetWeightKg: 75.0,
    createdAt: new Date().toISOString()
  };

  const okokRefUser: UserProfile = {
    id: 'okok-ref',
    name: 'Referência OKOK',
    gender: 'male',
    heightCm: 186,
    birthDate: '1995-05-10',
    activityLevel: 'moderate',
    targetWeightKg: 75.0,
    createdAt: new Date().toISOString()
  };

  it('deve calcular a idade corretamente a partir da data de nascimento', () => {
    const age = calculateAge('1990-01-01');
    expect(age).toBeGreaterThanOrEqual(30);
    expect(age).toBeLessThanOrEqual(50);

    expect(calculateAge('1995-05-10', new Date('2026-05-09T12:00:00Z'))).toBe(30);
    expect(calculateAge('1995-05-10', new Date('2026-05-10T12:00:00Z'))).toBe(31);
    expect(calculateAge('data-invalida')).toBe(30);
  });

  it('deve calcular IMC e métricas sem impedância utilizando fórmula de Deurenberg', () => {
    const metrics = calculateMetrics(80.0, undefined, mockUser, new Date('2026-12-05T10:00:00Z'));

    // IMC esperado para 80kg e 1.80m = 80 / (1.8^2) ≈ 24.7
    expect(metrics.bmi.value).toBe(24.7);
    expect(metrics.bmi.rating).toBe('healthy');
    expect(metrics.bodyFatPercentage.value).toBeGreaterThan(10);
    expect(metrics.bodyFatPercentage.value).toBeLessThan(30);
    expect(metrics.muscleMassKg.value).toBeGreaterThan(30);
    expect(metrics.waterPercentage.value).toBeGreaterThan(45);
    expect(metrics.musclePercentage.value).toBeGreaterThan(50);
    expect(metrics.skeletalMuscleMassKg.value).toBeGreaterThan(20);
    expect(metrics.skeletalMuscleMassKg.value).toBeLessThan(metrics.muscleMassKg.value);
    expect(metrics.skeletalMusclePercentage.value).toBeGreaterThan(25);
  });

  it('deve calcular composição corporal com bioimpedância real em Ohms (Kushner)', () => {
    const metrics = calculateMetrics(75.0, 520, mockUser, new Date('2026-12-05T10:00:00Z'));

    expect(metrics.weightKg).toBe(75.0);
    expect(metrics.impedanceOhms).toBe(520);
    expect(metrics.bodyFatPercentage.value).toBeGreaterThan(5);
    expect(metrics.bodyFatPercentage.value).toBeLessThan(35);
    expect(metrics.leanBodyMassKg.value).toBeGreaterThan(45);
    expect(metrics.bmrKcal.value).toBeGreaterThan(1400);
    expect(metrics.visceralFat.value).toBeGreaterThanOrEqual(1);
  });

  it('deve calcular as 22 métricas calibradas no caso de referência OKOK (186cm, 101.0 kg, 500 Ω)', () => {
    const metrics = calculateMetrics(101.0, 500, okokRefUser, new Date('2026-12-05T10:00:00Z'));

    expect(metrics.idealWeightKg).toBe(74.2);
    expect(metrics.obesityPercentage.value).toBe(36.1);
    expect(metrics.obesityPercentage.rating).toBe('very_high');
    expect(metrics.bmi.value).toBe(29.2);

    const expectedMusclePct = Number(((metrics.muscleMassKg.value / 101.0) * 100).toFixed(1));
    expect(metrics.musclePercentage.value).toBe(expectedMusclePct);

    const expectedSkeletalPct = Number(((metrics.skeletalMuscleMassKg.value / 101.0) * 100).toFixed(1));
    expect(metrics.skeletalMusclePercentage.value).toBe(expectedSkeletalPct);
    expect(metrics.skeletalMuscleMassKg.value).toBeGreaterThan(30);
    expect(metrics.skeletalMuscleMassKg.value).toBeLessThan(metrics.muscleMassKg.value);

    expect(metrics.targetWeightKg).toBe(75.0);
    expect(metrics.weightGoalDeltaKg).toBe(26.0);
    expect(metrics.bodyType.id).toBe('obesity');
    expect(metrics.bodyType.label).toBe('Obesidade');
    expect(metrics.weightControlAdvice.idealWeightKg).toBe(74.2);
    expect(metrics.weightControlAdvice.weightDeltaKg).toBe(-26.8);
    expect(metrics.weightControlAdvice.fatDeltaKg).toBeLessThan(0);
  });

  it('deve calcular delta negativo para meta e omitir meta quando não configurada', () => {
    const belowTarget = calculateMetrics(70.0, 520, mockUser, new Date('2026-12-05T10:00:00Z'));
    expect(belowTarget.targetWeightKg).toBe(75.0);
    expect(belowTarget.weightGoalDeltaKg).toBe(-5.0);

    const noTargetUser: UserProfile = { ...mockUser, targetWeightKg: undefined };
    const withoutTarget = calculateMetrics(70.0, 520, noTargetUser, new Date('2026-12-05T10:00:00Z'));
    expect(withoutTarget.targetWeightKg).toBeUndefined();
    expect(withoutTarget.weightGoalDeltaKg).toBeUndefined();
  });

  it('deve classificar corretamente todos os 11 biotipos da matriz IMC x Gordura %', () => {
    expect(Object.keys(BODY_TYPE_DEFINITIONS)).toHaveLength(11);

    expect(classifyBodyType(16.5, 7, 10, 20).id).toBe('skeletal_thin');
    expect(classifyBodyType(17.8, 9, 10, 20).id).toBe('thin');
    expect(classifyBodyType(17.8, 14, 10, 20).id).toBe('slightly_underweight');
    expect(classifyBodyType(20.0, 23, 10, 20).id).toBe('hidden_obesity');
    expect(classifyBodyType(20.5, 9, 10, 20).id).toBe('lean_muscular');
    expect(classifyBodyType(23.5, 9, 10, 20).id).toBe('muscular');
    expect(classifyBodyType(22.0, 15, 10, 20).id).toBe('healthy');
    expect(classifyBodyType(26.0, 22, 10, 20).id).toBe('slightly_overweight');
    expect(classifyBodyType(26.0, 9, 10, 20).id).toBe('athlete');
    expect(classifyBodyType(26.5, 16, 10, 20).id).toBe('muscular_obesity');
    expect(classifyBodyType(29.2, 33, 10, 20).id).toBe('obesity');
  });

  it('deve respeitar as travas fisiológicas de segurança corporal e casos de borda', () => {
    // Teste com impedância extrema muito baixa
    const lowImpedance = calculateMetrics(70.0, 110, mockUser);
    expect(lowImpedance.bodyFatPercentage.value).toBeGreaterThanOrEqual(5);
    expect(lowImpedance.bodyFatPercentage.value).toBeLessThanOrEqual(60);
    expect(lowImpedance.skeletalMuscleMassKg.value).toBeLessThanOrEqual(70.0 * 0.55);

    // Teste com impedância fora da faixa válida (deve usar fallback sem NaN)
    const outOfRange = calculateMetrics(62.0, 2200, {
      ...mockUser,
      gender: 'female',
      heightCm: 165
    });
    expect(Number.isFinite(outOfRange.obesityPercentage.value)).toBe(true);
    expect(Number.isFinite(outOfRange.skeletalMusclePercentage.value)).toBe(true);
    expect(outOfRange.skeletalMuscleMassKg.value).toBeGreaterThan(10);

    // Retrocompatibilidade com registro legado sem profileSnapshot ou novas métricas
    const legacyRecord: MeasurementRecord = {
      id: 'legacy-1',
      userId: 'default-user',
      timestamp: '2024-01-01T08:00:00.000Z',
      isStabilized: true,
      metrics: {
        weightKg: 72,
        bmi: lowImpedance.bmi,
        bodyFatPercentage: lowImpedance.bodyFatPercentage,
        fatMassKg: lowImpedance.fatMassKg,
        leanBodyMassKg: lowImpedance.leanBodyMassKg,
        muscleMassKg: lowImpedance.muscleMassKg,
        waterPercentage: lowImpedance.waterPercentage,
        waterLiters: lowImpedance.waterLiters,
        visceralFat: lowImpedance.visceralFat,
        boneMassKg: lowImpedance.boneMassKg,
        bmrKcal: lowImpedance.bmrKcal,
        metabolicAge: lowImpedance.metabolicAge,
        proteinPercentage: lowImpedance.proteinPercentage
      }
    };
    expect(legacyRecord.profileSnapshot).toBeUndefined();
    expect(legacyRecord.metrics.obesityPercentage).toBeUndefined();
  });
});
