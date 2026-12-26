import React, { useEffect, useState } from 'react';
import {
  FastingPlanId,
  FastingSession,
  HabitLogEntry,
  HabitLogType,
  HabitModuleId,
  HeightUnit,
  MealType,
  MeasurementRecord,
  UserProfile
} from '../types';
import {
  ALL_HABIT_MODULES,
  FASTING_PLANS,
  HABIT_MODULE_LABELS,
  calculateDailyCalorieGoal,
  calculateDailyWaterGoalMl,
  formatCircumference,
  formatDurationHms,
  getBodyMeasurementSnapshots,
  getLocalDateKey,
  summarizeDailyCalories,
  summarizeDailyWater
} from '../services/habits';
import { Check, Clock, Droplets, Flame, Ruler } from 'lucide-react';

interface HabitsSectionProps {
  user: UserProfile;
  latestRecord: MeasurementRecord | null;
  habitLogs: HabitLogEntry[];
  fastingSessions: FastingSession[];
  enabledModules: HabitModuleId[];
  heightUnit: HeightUnit;
  onToggleModule: (moduleId: HabitModuleId) => void;
  onQuickAddWater: (amountMl: number) => void;
  onOpenHabitModal: (type: HabitLogType, mealType?: MealType) => void;
  onDeleteHabitLog: (id: string) => void;
  onStartFasting: (planId: FastingPlanId, targetHours: number) => void;
  onStopFasting: () => void;
}

export const HabitsSection: React.FC<HabitsSectionProps> = ({
  user,
  latestRecord,
  habitLogs,
  fastingSessions,
  enabledModules,
  heightUnit,
  onToggleModule,
  onQuickAddWater,
  onOpenHabitModal,
  onStartFasting,
  onStopFasting
}) => {
  const [showConfig, setShowConfig] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const activeFast = fastingSessions.find((s) => s.status === 'active') ?? null;

  useEffect(() => {
    if (!activeFast) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [activeFast]);

  const todayKey = getLocalDateKey();
  const waterGoalMl = calculateDailyWaterGoalMl(user, latestRecord);
  const waterSummary = summarizeDailyWater(habitLogs, waterGoalMl, todayKey);
  const measurementSnapshots = getBodyMeasurementSnapshots(habitLogs);
  const waistSnapshot = measurementSnapshots.find((s) => s.type === 'waist_cm');

  const calorieGoal = calculateDailyCalorieGoal(user, latestRecord);
  const caloriesSummary = summarizeDailyCalories(habitLogs, calorieGoal.tdeeKcal, todayKey);

  const isEnabled = (id: HabitModuleId) => enabledModules.includes(id);

  const handleStartDefaultFast = () => {
    const defaultPlan = FASTING_PLANS.find((p) => p.id === '16:8');
    onStartFasting('16:8', defaultPlan?.fastHours ?? 16);
  };

  const activeFastElapsedSec = activeFast
    ? Math.max(0, Math.floor((nowMs - new Date(activeFast.startTime).getTime()) / 1000))
    : 0;

  const caloriePct =
    caloriesSummary.goalKcal > 0
      ? Math.min(100, Math.round((caloriesSummary.totalKcal / caloriesSummary.goalKcal) * 100))
      : 0;

  const mealSummaryText = (() => {
    const labels: string[] = [];
    if (caloriesSummary.byMeal.breakfast > 0) labels.push('café');
    if (caloriesSummary.byMeal.lunch > 0) labels.push('almoço');
    if (caloriesSummary.byMeal.dinner > 0) labels.push('jantar');
    if (caloriesSummary.byMeal.snack > 0) labels.push('lanche');
    return labels.length > 0 ? ` · ${labels.join(' e ')}` : '';
  })();

  return (
    <section
      aria-label="Hábitos diários"
      data-testid="habits-section"
      className="space-y-3"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-2xl font-bold text-text-primary">Hoje</h2>
        <button
          type="button"
          onClick={() => setShowConfig((prev) => !prev)}
          data-testid="toggle-habits-config"
          aria-expanded={showConfig}
          className="min-h-[44px] px-2 inline-flex items-center text-sm font-semibold text-brand dark:text-text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand rounded-xl"
        >
          Escolher hábitos
        </button>
      </div>

      {showConfig && (
        <div
          data-testid="habits-module-toggles"
          className="p-3 rounded-[14px] bg-surface glass-surface border border-border flex flex-wrap items-center gap-2"
        >
          {ALL_HABIT_MODULES.map((mod) => {
            const active = isEnabled(mod);
            return (
              <button
                key={mod}
                type="button"
                onClick={() => onToggleModule(mod)}
                data-testid={`habit-toggle-${mod}`}
                aria-pressed={active}
                className={`min-h-[44px] inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition-colors ${
                  active
                    ? 'bg-brand-tint border-brand text-brand dark:text-text-primary'
                    : 'bg-bg-app border-border text-text-secondary'
                }`}
              >
                {active && <Check className="w-4 h-4" strokeWidth={2} />}
                {HABIT_MODULE_LABELS[mod]}
              </button>
            );
          })}
        </div>
      )}

      {enabledModules.length === 0 ? (
        <div className="p-4 rounded-[14px] bg-surface glass-surface border border-border text-sm text-text-secondary text-center">
          Nenhum hábito ativo. Toque em <strong>Escolher hábitos</strong> para habilitar.
        </div>
      ) : (
        <div className="divide-y divide-border">
          {isEnabled('water') && (
            <div
              data-testid="habit-card-water"
              className="py-3.5 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <div className="w-10 h-10 rounded-xl bg-brand-tint text-brand flex items-center justify-center shrink-0">
                  <Droplets className="w-5 h-5" strokeWidth={2} />
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="text-base font-semibold text-text-primary">Água</p>
                  <p className="text-sm font-medium text-text-secondary truncate">
                    {waterSummary.totalMl.toLocaleString('pt-BR')} de{' '}
                    {waterSummary.goalMl.toLocaleString('pt-BR')} ml
                  </p>
                  <div className="h-1.5 w-full max-w-[220px] rounded-full bg-border overflow-hidden">
                    <div
                      className="h-full rounded-full bg-brand transition-all duration-300"
                      style={{ width: `${Math.min(100, waterSummary.progressPct)}%` }}
                    />
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onQuickAddWater(250)}
                data-testid="water-add-250"
                aria-label="Adicionar 250 ml de água"
                className="min-w-[84px] min-h-[44px] px-3 rounded-[14px] bg-brand-tint text-text-primary text-sm font-semibold shrink-0 hover:opacity-90 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
              >
                +250 ml
              </button>
            </div>
          )}

          {isEnabled('calories') && (
            <div
              data-testid="habit-card-calories"
              className="py-3.5 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <div className="w-10 h-10 rounded-xl bg-brand-tint text-brand flex items-center justify-center shrink-0">
                  <Flame className="w-5 h-5" strokeWidth={2} />
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="text-base font-semibold text-text-primary">Calorias</p>
                  <p className="text-sm font-medium text-text-secondary truncate">
                    {caloriesSummary.totalKcal.toLocaleString('pt-BR')} de{' '}
                    {caloriesSummary.goalKcal.toLocaleString('pt-BR')} kcal{mealSummaryText}
                  </p>
                  <div className="h-1.5 w-full max-w-[220px] rounded-full bg-border overflow-hidden">
                    <div
                      className="h-full rounded-full bg-warning transition-all duration-300"
                      style={{ width: `${caloriePct}%` }}
                    />
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onOpenHabitModal('calories_kcal', 'lunch')}
                data-testid="calories-log-btn"
                aria-label="Registrar calorias"
                className="min-w-[84px] min-h-[44px] px-3 rounded-[14px] bg-surface border border-border text-text-primary text-sm font-semibold shrink-0 hover:bg-bg-app transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
              >
                Registrar
              </button>
            </div>
          )}

          {isEnabled('fasting') && (
            <div
              data-testid="habit-card-fasting"
              className="py-3.5 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <div className="w-10 h-10 rounded-xl bg-brand-tint text-brand flex items-center justify-center shrink-0">
                  <Clock className="w-5 h-5" strokeWidth={2} />
                </div>
                <div className="min-w-0 flex-1 space-y-0.5">
                  <p className="text-base font-semibold text-text-primary">Jejum</p>
                  <p className="text-sm font-medium text-text-secondary truncate">
                    {activeFast
                      ? `Plano ${activeFast.planId} · ${formatDurationHms(activeFastElapsedSec)}`
                      : 'Plano 16:8 · não iniciado'}
                  </p>
                </div>
              </div>

              {activeFast ? (
                <button
                  type="button"
                  onClick={onStopFasting}
                  data-testid="fasting-stop-btn"
                  aria-label="Finalizar jejum"
                  className="min-w-[84px] min-h-[44px] px-3 rounded-[14px] bg-brand-tint text-text-primary text-sm font-semibold shrink-0 hover:opacity-90 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                >
                  Finalizar
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleStartDefaultFast}
                  data-testid="fasting-start-btn"
                  aria-label="Iniciar jejum"
                  className="min-w-[84px] min-h-[44px] px-3 rounded-[14px] bg-surface border border-border text-text-primary text-sm font-semibold shrink-0 hover:bg-bg-app transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                >
                  Iniciar
                </button>
              )}
            </div>
          )}

          {isEnabled('measurements') && (
            <div
              data-testid="habit-card-measurements"
              className="py-3.5 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <div className="w-10 h-10 rounded-xl bg-brand-tint text-brand flex items-center justify-center shrink-0">
                  <Ruler className="w-5 h-5" strokeWidth={2} />
                </div>
                <div className="min-w-0 flex-1 space-y-0.5">
                  <p className="text-base font-semibold text-text-primary">Medidas</p>
                  <p className="text-sm font-medium text-text-secondary leading-snug">
                    {waistSnapshot?.latest
                      ? `Cintura ${formatCircumference(waistSnapshot.latest.value, heightUnit)}`
                      : 'Registrar circunferências'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onOpenHabitModal('waist_cm')}
                data-testid="measurements-log-btn"
                aria-label="Registrar medidas corporais"
                className="min-w-[84px] min-h-[44px] px-3 rounded-[14px] bg-surface border border-border text-text-primary text-sm font-semibold shrink-0 hover:bg-bg-app transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
              >
                Registrar
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
