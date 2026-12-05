import { describe, it, expect, beforeEach } from 'vitest';
import {
  calculateDailyCalorieGoal,
  calculateDailyWaterGoalMl,
  computeFastingProgress,
  convertCircumferenceFromCm,
  convertCircumferenceToCm,
  formatCircumference,
  formatDurationHms,
  getBodyMeasurementSnapshots,
  getLocalDateKey,
  summarizeDailyCalories,
  summarizeDailyWater
} from '../habits';
import { calculateMetrics } from '../bioimpedance';
import { StorageService } from '../storage';
import { HabitLogEntry, MeasurementRecord, UserProfile } from '../../types';

class MemoryStorage implements Storage {
  private store = new Map<string, string>();
  get length(): number {
    return this.store.size;
  }
  clear(): void {
    this.store.clear();
  }
  getItem(key: string): string | null {
    return this.store.get(key) ?? null;
  }
  key(index: number): string | null {
    return Array.from(this.store.keys())[index] ?? null;
  }
  removeItem(key: string): void {
    this.store.delete(key);
  }
  setItem(key: string, value: string): void {
    this.store.set(key, String(value));
  }
}

const user: UserProfile = {
  id: 'u-habits',
  name: 'Teste Hábitos',
  gender: 'male',
  heightCm: 180,
  birthDate: '1994-05-10',
  activityLevel: 'moderate',
  targetWeightKg: 75,
  createdAt: '2026-01-01T00:00:00.000Z'
};

const sampleRecord: MeasurementRecord = {
  id: 'rec-1',
  userId: user.id,
  timestamp: new Date().toISOString(),
  isStabilized: true,
  metrics: calculateMetrics(80, 500, user)
};

describe('habits service', () => {
  beforeEach(() => {
    Object.defineProperty(globalThis, 'localStorage', {
      value: new MemoryStorage(),
      configurable: true,
      writable: true
    });
  });

  it('calcula meta de água em ~35 ml/kg e soma consumo diário', () => {
    expect(calculateDailyWaterGoalMl(user, sampleRecord)).toBe(2800);
    expect(calculateDailyWaterGoalMl(user, null)).toBe(2625); // 75kg * 35

    const todayKey = getLocalDateKey();
    const nowIso = new Date().toISOString();
    const yesterdayIso = new Date(Date.now() - 48 * 3600 * 1000).toISOString();

    const logs: HabitLogEntry[] = [
      { id: 'w1', userId: user.id, type: 'water_ml', value: 250, timestamp: nowIso },
      { id: 'w2', userId: user.id, type: 'water_ml', value: 450, timestamp: nowIso },
      { id: 'w3', userId: user.id, type: 'water_ml', value: 500, timestamp: yesterdayIso }
    ];

    const summary = summarizeDailyWater(logs, 2800, todayKey);
    expect(summary.totalMl).toBe(700);
    expect(summary.remainingMl).toBe(2100);
    expect(summary.progressPct).toBe(25);
    expect(summary.entries).toHaveLength(2);
  });

  it('converte medidas corporais entre cm e polegadas (ft) e calcula snapshots', () => {
    expect(formatCircumference(80, 'cm')).toBe('80.0 cm');
    const inVal = convertCircumferenceFromCm(80, 'ft');
    expect(inVal).toBeCloseTo(31.5, 1);
    expect(convertCircumferenceToCm(inVal, 'ft')).toBeCloseTo(80, 0);

    const logs: HabitLogEntry[] = [
      {
        id: 'm2',
        userId: user.id,
        type: 'waist_cm',
        value: 81.5,
        timestamp: '2026-12-05T10:00:00.000Z'
      },
      {
        id: 'm1',
        userId: user.id,
        type: 'waist_cm',
        value: 83.0,
        timestamp: '2026-12-01T10:00:00.000Z'
      }
    ];
    const snaps = getBodyMeasurementSnapshots(logs);
    const waist = snaps.find((s) => s.type === 'waist_cm');
    expect(waist?.latest?.value).toBe(81.5);
    expect(waist?.deltaCm).toBe(-1.5);
  });

  it('calcula progresso do cronômetro de jejum intermitente', () => {
    const startMs = Date.UTC(2026, 11, 5, 0, 0, 0);
    const nowMs = startMs + 8 * 3600 * 1000; // 8h elapsed
    const progress = computeFastingProgress(
      {
        id: 'f1',
        userId: user.id,
        planId: '16:8',
        targetHours: 16,
        startTime: new Date(startMs).toISOString(),
        status: 'active'
      },
      nowMs
    );

    expect(progress.progressPct).toBe(50);
    expect(progress.isGoalReached).toBe(false);
    expect(progress.formattedElapsed).toBe('08:00:00');
    expect(progress.formattedRemaining).toBe('08:00:00');
    expect(formatDurationHms(3661 * 1000)).toBe('01:01:01');
  });

  it('calcula meta de calorias pela TMB + fator de atividade e agrupa por refeição', () => {
    const goal = calculateDailyCalorieGoal(user, sampleRecord);
    expect(goal.factor).toBe(1.55);
    expect(goal.tdeeKcal).toBe(Math.round(sampleRecord.metrics.bmrKcal.value * 1.55));

    const nowIso = new Date().toISOString();
    const logs: HabitLogEntry[] = [
      { id: 'c1', userId: user.id, type: 'calories_kcal', value: 350, mealType: 'breakfast', timestamp: nowIso },
      { id: 'c2', userId: user.id, type: 'calories_kcal', value: 700, mealType: 'lunch', timestamp: nowIso }
    ];
    const summary = summarizeDailyCalories(logs, goal.tdeeKcal, getLocalDateKey());
    expect(summary.totalKcal).toBe(1050);
    expect(summary.byMeal.breakfast).toBe(350);
    expect(summary.byMeal.lunch).toBe(700);
    expect(summary.remainingKcal).toBe(goal.tdeeKcal - 1050);
  });

  it('persiste hábitos, sessões de jejum e módulos ativos por userId no localStorage', () => {
    StorageService.saveHabitLog({
      id: 'h-persist',
      userId: user.id,
      type: 'hip_cm',
      value: 96,
      timestamp: new Date().toISOString()
    });
    expect(StorageService.getHabitLogs(user.id)).toHaveLength(1);
    StorageService.deleteHabitLog('h-persist');
    expect(StorageService.getHabitLogs(user.id)).toHaveLength(0);

    const started = StorageService.startFastingSession(user.id, '18:6', 18);
    expect(started.status).toBe('active');
    expect(StorageService.getActiveFastingSession(user.id)?.id).toBe(started.id);
    const stopped = StorageService.stopFastingSession(user.id);
    expect(stopped?.status).toBe('completed');
    expect(StorageService.getActiveFastingSession(user.id)).toBeNull();

    expect(StorageService.getEnabledHabitModules(user.id)).toEqual([
      'water',
      'measurements',
      'fasting',
      'calories'
    ]);
    StorageService.setEnabledHabitModules(user.id, ['water', 'fasting']);
    expect(StorageService.getEnabledHabitModules(user.id)).toEqual(['water', 'fasting']);
  });
});
