import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { HabitsSection } from '../habits/HabitsSection';
import { QuickActionSheet } from '../QuickActionSheet';
import { HabitQuickLogModal } from '../HabitQuickLogModal';
import { calculateMetrics } from '../../services/bioimpedance';
import { HabitLogEntry, MeasurementRecord, UserProfile } from '../../types';

const user: UserProfile = {
  id: 'u-test',
  name: 'Gabriel',
  gender: 'male',
  heightCm: 180,
  birthDate: '1995-05-10',
  activityLevel: 'moderate',
  targetWeightKg: 75,
  createdAt: '2026-01-01T00:00:00.000Z'
};

const now = new Date();
const latestRecord: MeasurementRecord = {
  id: 'rec-1',
  userId: user.id,
  timestamp: now.toISOString(),
  isStabilized: true,
  metrics: calculateMetrics(80, 500, user, now)
};

const todayIso = now.toISOString();
const habitLogs: HabitLogEntry[] = [
  { id: 'w1', userId: user.id, type: 'water_ml', value: 450, timestamp: todayIso },
  { id: 'm1', userId: user.id, type: 'waist_cm', value: 82, timestamp: todayIso },
  { id: 'c1', userId: user.id, type: 'calories_kcal', value: 350, meal: 'breakfast', timestamp: todayIso }
];

const noop = () => {};

describe('HabitsSection, QuickActionSheet e HabitQuickLogModal', () => {
  it('renderiza os 4 módulos de hábitos no Dashboard quando habilitados', () => {
    const html = renderToStaticMarkup(
      <HabitsSection
        user={user}
        latestRecord={latestRecord}
        habitLogs={habitLogs}
        fastingSession={null}
        heightUnit="cm"
        onToggleModule={noop}
        onQuickAddWater={noop}
        onOpenCustomWater={noop}
        onOpenLogCircumference={noop}
        onStartFasting={noop}
        onStopFasting={noop}
        onOpenMealLog={noop}
        onDeleteHabitLog={noop}
      />
    );

    expect(html).toContain('Beber Água');
    expect(html).toContain('2800 ml');
    expect(html).toContain('Medidas Corporais');
    expect(html).toContain('82.0 cm');
    expect(html).toContain('Jejum Intermitente');
    expect(html).toContain('16:8');
    expect(html).toContain('Registro de Calorias');
    expect(html).toContain('+Café');
  });

  it('oculta módulos desabilitados nas preferências do Dashboard', () => {
    const html = renderToStaticMarkup(
      <HabitsSection
        user={user}
        latestRecord={latestRecord}
        habitLogs={habitLogs}
        fastingSession={null}
        habitPreferences={{
          enabledModules: {
            water: true,
            measurements: false,
            fasting: false,
            calories: true
          }
        }}
        heightUnit="cm"
        onToggleModule={noop}
        onQuickAddWater={noop}
        onOpenCustomWater={noop}
        onOpenLogCircumference={noop}
        onStartFasting={noop}
        onStopFasting={noop}
        onOpenMealLog={noop}
        onDeleteHabitLog={noop}
      />
    );

    expect(html).toContain('habit-card-water');
    expect(html).not.toContain('habit-card-measurements');
    expect(html).not.toContain('habit-card-fasting');
    expect(html).toContain('habit-card-calories');
  });

  it('QuickActionSheet (+) exibe atalhos para água, medidas, jejum e calorias', () => {
    const html = renderToStaticMarkup(
      <QuickActionSheet
        isOpen={true}
        onClose={noop}
        onWeighNow={noop}
        onManualWeight={noop}
        onLogHabit={noop}
        onOpenFasting={noop}
      />
    );

    expect(html).toContain('action-log-water');
    expect(html).toContain('action-log-waist');
    expect(html).toContain('action-log-fasting');
    expect(html).toContain('action-log-calories');
  });

  it('HabitQuickLogModal renderiza modos de circunferências e jejum', () => {
    const measHtml = renderToStaticMarkup(
      <HabitQuickLogModal
        habitType="waist_cm"
        userId={user.id}
        heightUnit="ft"
        onClose={noop}
        onSaveHabit={noop}
      />
    );
    expect(measHtml).toContain('Registrar Medida Corporal');
    expect(measHtml).toContain('Quadril');
    expect(measHtml).toContain('Valor (in)');

    const fastingHtml = renderToStaticMarkup(
      <HabitQuickLogModal
        habitType="fasting"
        userId={user.id}
        onClose={noop}
        onSaveHabit={noop}
      />
    );
    expect(fastingHtml).toContain('Jejum Intermitente');
    expect(fastingHtml).toContain('16:8');
    expect(fastingHtml).toContain('Iniciar jejum');
  });
});
