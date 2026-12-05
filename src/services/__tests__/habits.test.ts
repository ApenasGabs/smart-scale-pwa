import { describe, it, expect, beforeEach } from 'vitest';
import {
  calculateDailyCalorieGoal,
  calculateDailyWaterGoalMl,
  computeFastingProgress,
  convertCircumferenceFromCm,
  convertCircumferenceToCm,
  formatCircumference,
  formatDurationHMS,
  getLatestCircumferences,
  summarizeCaloriesForDate,
  summarizeWaterForDate
} from '../habits';
import { calculateMetrics } from '../bioimpedance';
import { StorageService } from '../storage';
import { FastingSession, HabitLogEntry, MeasurementRecord, UserProfile } from '../../types';

const testUser: UserProfile = {
  id: 'u-habits',
  name: 'Gabriel',
  gender: 'male',
  heightCm: 180,
  birthDate: '1995-05-10',
  activityLevel: 'moderate',
  targetWeightKg: 75,
  createdAt: '2026-01-01T00:00:00.000Z'
};

describe('habits service', () => {
  it('calcula meta diária de água (~35 ml/kg) e resume ingestão do dia', () => {
    expect(calculateDailyWaterGoalMl(80)).toBe(2800);
    expect(calculateDailyWaterGoalMl(null)).toBe(2450); // fallback 70kg * 35
    expect(calculateDailyWaterGoalMl(25)).toBe(1200); // clamp min

    const logs: HabitLogEntry[] = [
      { id: 'w1', userId: 'u-habits', type: 'water_ml', value: 250, timestamp: '2026-12-05T08:00:00.000Z' },
      { id: 'w2', userId: 'u-habits', type: 'water_ml', value: 450, timestamp: '2026-12-05T11:00:00.000Z' },
      { id: 'w3', userId: 'u-habits', type: 'water_ml', value: 500, timestamp: '2026-12-04T11:00:00.000Z' }
    ];

    const summary = summarizeWaterForDate(logs, '2026-12-05', 2800);
    expect(summary.totalMl).toBe(700);
    expect(summary.progressPct).toBe(25);
    expect(summary.entries).toHaveLength(2);
  });

  it('converte e formata circunferências respeitando unidade cm/ft e extrai mais recentes', () => {
    expect(formatCircumference(80, 'cm')).toBe('80.0 cm');
    const inches = convertCircumferenceFromCm(80, 'ft');
    expect(inches).toBeCloseTo(31.5, 1);
    expect(formatCircumference(80, 'ft')).toBe('31.5 in');
    expect(convertCircumferenceToCm(inches, 'ft')).toBeCloseTo(80, 1);

    const logs: HabitLogEntry[] = [
      { id: 'm1', userId: 'u-habits', type: 'waist_cm', value: 84, timestamp: '2026-12-01T10:00:00.000Z' },
      { id: 'm2', userId: 'u-habits', type: 'waist_cm', value: 82.5, timestamp: '2026-12-05T10:00:00.000Z' },
      { id: 'm3', userId: 'u-habits', type: 'hip_cm', value: 98, timestamp: '2026-12-03T10:00:00.000Z' }
    ];

    const latest = getLatestCircumferences(logs);
    expect(latest.waist_cm?.value).toBe(82.5);
    expect(latest.hip_cm?.value).toBe(98);
    expect(latest.neck_cm).toBeUndefined();
  });

  it('calcula progresso do cronômetro de jejum intermitente', () => {
    expect(formatDurationHMS(3661000)).toBe('01:01:01');

    const startIso = '2026-12-05T00:00:00.000Z';
    const session: FastingSession = {
      userId: 'u-habits',
      planId: '16:8',
      targetHours: 16,
      startTime: startIso,
      isActive: true
    };

    const at8h = Date.parse('2026-12-05T08:00:00.000Z');
    const prog8h = computeFastingProgress(session, at8h);
    expect(prog8h.progressPct).toBe(50);
    expect(prog8h.elapsedFormatted).toBe('08:00:00');
    expect(prog8h.remainingFormatted).toBe('08:00:00');
    expect(prog8h.isGoalReached).toBe(false);

    const at17h = Date.parse('2026-12-05T17:00:00.000Z');
    const prog17h = computeFastingProgress(session, at17h);
    expect(prog17h.progressPct).toBe(100);
    expect(prog17h.isGoalReached).toBe(true);
    expect(prog17h.remainingFormatted).toBe('00:00:00');
  });

  it('calcula meta calórica baseada na TMB da última pesagem + fator de atividade e resume refeições', () => {
    const now = new Date('2026-12-05T08:00:00.000Z');
    const record: MeasurementRecord = {
      id: 'rec-1',
      userId: testUser.id,
      timestamp: now.toISOString(),
      isStabilized: true,
      metrics: calculateMetrics(78, 500, testUser, now)
    };

    const goal = calculateDailyCalorieGoal(testUser, record);
    expect(goal).toBe(Math.round(record.metrics.bmrKcal.value * 1.55));

    const logs: HabitLogEntry[] = [
      { id: 'c1', userId: testUser.id, type: 'calories_kcal', value: 400, meal: 'breakfast', timestamp: '2026-12-05T08:30:00.000Z' },
      { id: 'c2', userId: testUser.id, type: 'calories_kcal', value: 700, meal: 'lunch', timestamp: '2026-12-05T12:30:00.000Z' },
      { id: 'c3', userId: testUser.id, type: 'calories_kcal', value: 300, meal: 'snack', timestamp: '2026-12-04T16:00:00.000Z' }
    ];

    const summary = summarizeCaloriesForDate(logs, '2026-12-05', goal);
    expect(summary.totalKcal).toBe(1100);
    expect(summary.byMeal.breakfast).toBe(400);
    expect(summary.byMeal.lunch).toBe(700);
    expect(summary.remainingKcal).toBe(goal - 1100);
  });
});

describe('StorageService persistência de hábitos e jejum', () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => {
          store.set(k, String(v));
        },
        removeItem: (k: string) => {
          store.delete(k);
        },
        clear: () => {
          store.clear();
        }
      }
    });
  });

  it('filtra habitLogs por userId e data, e permite remover registro', () => {
    StorageService.saveHabitLog({
      id: 'h-1',
      userId: 'u-1',
      type: 'water_ml',
      value: 250,
      timestamp: '2026-12-05T09:00:00.000Z'
    });
    StorageService.saveHabitLog({
      id: 'h-2',
      userId: 'u-1',
      type: 'calories_kcal',
      value: 500,
      meal: 'lunch',
      timestamp: '2026-12-04T12:00:00.000Z'
    });
    StorageService.saveHabitLog({
      id: 'h-3',
      userId: 'u-2',
      type: 'waist_cm',
      value: 78,
      timestamp: '2026-12-05T10:00:00.000Z'
    });

    expect(StorageService.getHabitLogs('u-1')).toHaveLength(2);
    expect(StorageService.getHabitLogs('u-1', '2026-12-05')).toHaveLength(1);
    expect(StorageService.getHabitLogs('u-2', '2026-12-05')).toHaveLength(1);

    StorageService.deleteHabitLog('h-1');
    expect(StorageService.getHabitLogs('u-1', '2026-12-05')).toHaveLength(0);
  });

  it('persiste sessão de jejum e preferências de módulos por usuário/settings', () => {
    const session: FastingSession = {
      userId: 'u-1',
      planId: '18:6',
      targetHours: 18,
      startTime: '2026-12-05T06:00:00.000Z',
      isActive: true
    };
    StorageService.saveFastingSession(session);
    expect(StorageService.getFastingSession('u-1')).toEqual(session);
    expect(StorageService.getFastingSession('u-2')).toBeNull();

    StorageService.clearFastingSession('u-1');
    expect(StorageService.getFastingSession('u-1')).toBeNull();

    const updated = StorageService.saveSettings({
      habits: {
        enabledModules: {
          water: true,
          measurements: false,
          fasting: true,
          calories: false
        }
      }
    });
    expect(updated.habits?.enabledModules.measurements).toBe(false);
    expect(StorageService.getSettings().habits?.enabledModules.calories).toBe(false);
  });
});
