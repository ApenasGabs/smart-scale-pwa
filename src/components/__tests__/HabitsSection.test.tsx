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
    expect(html).toContain('text-brand dark:text-text-primary');
    expect(html).toContain('Água');
    expect(html).toContain('+250 ml');

    expect(html).toContain('data-testid="habit-card-measurements"');
    expect(html).toContain('Medidas');
    expect(html).toContain('82.0 cm');

    expect(html).toContain('data-testid="habit-card-fasting"');
    expect(html).toContain('Jejum');
    expect(html).toContain('Finalizar');

    expect(html).toContain('data-testid="habit-card-calories"');
    expect(html).toContain('Calorias');
    expect(html).toContain('Registrar');
    expect(html).toContain('divide-y divide-border');

    // Ordem exata do FigCraft v2: Água -> Calorias -> Jejum -> Medidas
    const waterIdx = html.indexOf('habit-card-water');
    const caloriesIdx = html.indexOf('habit-card-calories');
    const fastingIdx = html.indexOf('habit-card-fasting');
    const measurementsIdx = html.indexOf('habit-card-measurements');
    expect(waterIdx).toBeLessThan(caloriesIdx);
    expect(caloriesIdx).toBeLessThan(fastingIdx);
    expect(fastingIdx).toBeLessThan(measurementsIdx);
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
        onManualWeight={noop}
        onWeighPet={noop}
        onImportOkok={noop}
      />
    );
    expect(sheetHtml).toContain('Outras formas de registrar');
    expect(sheetHtml).toContain('Digitar peso');
    expect(sheetHtml).toContain('Pesar um pet');
    expect(sheetHtml).toContain('Importar planilha OKOK');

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

  it('HabitQuickLogModal usa tokens semânticos Light/Dark sem #0F172A ou bg-slate-900 nos 4 modos', () => {
    const modes = ['water_ml', 'calories_kcal', 'fasting', 'waist_cm'] as const;
    for (const mode of modes) {
      const html = renderToStaticMarkup(
        <HabitQuickLogModal
          habitType={mode}
          userId={user.id}
          onClose={noop}
          onSaveHabit={noop}
          onStartFasting={noop}
        />
      );
      expect(html).not.toMatch(/#0f172a/i);
      expect(html).not.toContain('bg-slate-900');
      expect(html).not.toContain('bg-slate-950');
      expect(html).not.toContain('bg-slate-800');
      expect(html).toContain('bg-surface glass-surface');
      expect(html).toContain('bg-scrim/50 dark:bg-scrim/65');
      expect(html).not.toContain('backdrop-blur-sm');
      expect(html).toContain('text-text-primary');
      expect(html).toContain('max-h-[90dvh]');
      expect(html).toContain('min-h-[44px]');
      expect(html).toContain('leading-snug');
      expect(html).not.toContain('text-base font-bold text-text-primary truncate');
      expect(html).toContain('Água');
      expect(html).toContain('Calorias');
      expect(html).toContain('Jejum');
      expect(html).toContain('Medidas');
    }
  });
});
