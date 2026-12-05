import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { HabitsSection } from '../HabitsSection';
import { QuickActionSheet } from '../QuickActionSheet';
import { HabitQuickLogModal } from '../HabitQuickLogModal';
import { calculateMetrics } from '../../services/bioimpedance';
import { FastingSession, HabitLogEntry, MeasurementRecord, UserProfile } from '../../types';

const user: UserProfile = {
  id: 'u-ui-habits',
  name: 'Gabriel',
  gender: 'male',
  heightCm: 186,
  birthDate: '1995-05-10',
  activityLevel: 'moderate',
  targetWeightKg: 75,
  createdAt: '2026-01-01T00:00:00.000Z'
};

const latestRecord: MeasurementRecord = {
  id: 'rec-ui',
  userId: user.id,
  timestamp: new Date().toISOString(),
  isStabilized: true,
  metrics: calculateMetrics(80, 500, user)
};

const noop = () => {};

describe('HabitsSection & QuickActionSheet (APE-973)', () => {
  it('renderiza os 4 módulos de hábitos (Água, Medidas, Jejum e Calorias)', () => {
    const nowIso = new Date().toISOString();
    const habitLogs: HabitLogEntry[] = [
      { id: 'w1', userId: user.id, type: 'water_ml', value: 450, timestamp: nowIso },
      { id: 'm1', userId: user.id, type: 'waist_cm', value: 82, timestamp: nowIso },
      { id: 'c1', userId: user.id, type: 'calories_kcal', value: 400, mealType: 'breakfast', timestamp: nowIso }
    ];
    const fastingSessions: FastingSession[] = [
      {
        id: 'f1',
        userId: user.id,
        planId: '16:8',
        targetHours: 16,
        startTime: new Date(Date.now() - 3600 * 1000).toISOString(),
        status: 'active'
      }
    ];

    const html = renderToStaticMarkup(
      <HabitsSection
        user={user}
        latestRecord={latestRecord}
        habitLogs={habitLogs}
        fastingSessions={fastingSessions}
        enabledModules={['water', 'measurements', 'fasting', 'calories']}
        heightUnit="cm"
        onToggleModule={noop}
        onQuickAddWater={noop}
        onOpenHabitModal={noop}
        onDeleteHabitLog={noop}
        onStartFasting={noop}
        onStopFasting={noop}
      />
    );

    expect(html).toContain('data-testid="habit-card-water"');
    expect(html).toContain('Beber Água');
    expect(html).toContain('+250ml');
    expect(html).toContain('+450ml');
    expect(html).toContain('water-drop-clip');

    expect(html).toContain('data-testid="habit-card-measurements"');
    expect(html).toContain('Medidas Corporais');
    expect(html).toContain('82.0 cm');

    expect(html).toContain('data-testid="habit-card-fasting"');
    expect(html).toContain('Jejum Intermitente');
    expect(html).toContain('Finalizar Jejum');

    expect(html).toContain('data-testid="habit-card-calories"');
    expect(html).toContain('Calorias');
    expect(html).toContain('Café');
    expect(html).toContain('Almoço');
    expect(html).toContain('Jantar');
    expect(html).toContain('Lanche');
  });

  it('oculta módulos desabilitados na Home', () => {
    const html = renderToStaticMarkup(
      <HabitsSection
        user={user}
        latestRecord={latestRecord}
        habitLogs={[]}
        fastingSessions={[]}
        enabledModules={['water']}
        heightUnit="cm"
        onToggleModule={noop}
        onQuickAddWater={noop}
        onOpenHabitModal={noop}
        onDeleteHabitLog={noop}
        onStartFasting={noop}
        onStopFasting={noop}
      />
    );

    expect(html).toContain('data-testid="habit-card-water"');
    expect(html).not.toContain('data-testid="habit-card-measurements"');
    expect(html).not.toContain('data-testid="habit-card-fasting"');
    expect(html).not.toContain('data-testid="habit-card-calories"');
  });

  it('QuickActionSheet e HabitQuickLogModal exibem os 4 hábitos incluindo Jejum e Medidas', () => {
    const sheetHtml = renderToStaticMarkup(
      <QuickActionSheet
        isOpen={true}
        onClose={noop}
        onWeighNow={noop}
        onManualWeight={noop}
        onLogHabit={noop}
        onOpenFasting={noop}
      />
    );
    expect(sheetHtml).toContain('Registrar água');
    expect(sheetHtml).toContain('Cintura &amp; Medidas');
    expect(sheetHtml).toContain('Jejum');
    expect(sheetHtml).toContain('Calorias');

    const modalHtml = renderToStaticMarkup(
      <HabitQuickLogModal
        habitType="fasting"
        userId={user.id}
        onClose={noop}
        onSaveHabit={noop}
        onStartFasting={noop}
      />
    );
    expect(modalHtml).toContain('Jejum Intermitente');
    expect(modalHtml).toContain('16:8');
  });
});
