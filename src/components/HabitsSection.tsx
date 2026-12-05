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
  BODY_MEASUREMENT_FIELDS,
  FASTING_PLANS,
  HABIT_MODULE_LABELS,
  MEAL_OPTIONS,
  calculateDailyCalorieGoal,
  calculateDailyWaterGoalMl,
  computeFastingProgress,
  formatCircumference,
  formatDurationHms,
  getBodyMeasurementSnapshots,
  getLocalDateKey,
  summarizeDailyCalories,
  summarizeDailyWater
} from '../services/habits';
import {
  Check,
  Clock,
  Droplets,
  Flame,
  History,
  Play,
  Plus,
  Ruler,
  SlidersHorizontal,
  Square,
  Trash2
} from 'lucide-react';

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

const WaterDropSvg: React.FC<{ progressPct: number }> = ({ progressPct }) => {
  const clamped = Math.max(0, Math.min(100, progressPct));
  const fillHeight = (clamped / 100) * 68;
  const fillY = 74 - fillHeight;

  return (
    <svg
      viewBox="0 0 64 80"
      className="w-14 h-16 shrink-0"
      aria-label={`Progresso de água: ${clamped}%`}
    >
      <defs>
        <clipPath id="water-drop-clip">
          <path d="M32 6 C32 6 10 33 10 50 C10 63.255 19.85 74 32 74 C44.15 74 54 63.255 54 50 C54 33 32 6 32 6 Z" />
        </clipPath>
        <linearGradient id="water-fill-grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#38bdf8" />
          <stop offset="100%" stopColor="#0284c7" />
        </linearGradient>
      </defs>

      <path
        d="M32 6 C32 6 10 33 10 50 C10 63.255 19.85 74 32 74 C44.15 74 54 63.255 54 50 C54 33 32 6 32 6 Z"
        className="fill-slate-800/80 stroke-sky-500/40"
        strokeWidth="2.5"
      />

      <g clipPath="url(#water-drop-clip)">
        <rect
          x="8"
          y={fillY}
          width="48"
          height={fillHeight + 4}
          fill="url(#water-fill-grad)"
          className="transition-all duration-500 ease-out"
        />
        {clamped > 4 && clamped < 100 && (
          <path
            d={`M8 ${fillY} Q 20 ${fillY - 3} 32 ${fillY} T 56 ${fillY} L 56 ${fillY + 5} L 8 ${fillY + 5} Z`}
            fill="#7dd3fc"
            fillOpacity="0.45"
            className="transition-all duration-500 ease-out"
          />
        )}
      </g>

      <text
        x="32"
        y="52"
        textAnchor="middle"
        className="fill-white font-mono font-extrabold text-[11px]"
      >
        {clamped}%
      </text>
    </svg>
  );
};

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
  onDeleteHabitLog,
  onStartFasting,
  onStopFasting
}) => {
  const [showConfig, setShowConfig] = useState(false);
  const [showWaterHistory, setShowWaterHistory] = useState(false);
  const [showMeasureHistory, setShowMeasureHistory] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<FastingPlanId>('16:8');
  const [customHours, setCustomHours] = useState('16');
  const [nowMs, setNowMs] = useState(() => Date.now());

  const activeFast = fastingSessions.find((s) => s.status === 'active') ?? null;
  const completedFasts = fastingSessions.filter((s) => s.status === 'completed').slice(0, 3);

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
  const recentMeasurements = habitLogs
    .filter((entry) => BODY_MEASUREMENT_FIELDS.some((f) => f.type === entry.type))
    .slice(0, 5);

  const calorieGoal = calculateDailyCalorieGoal(user, latestRecord);
  const caloriesSummary = summarizeDailyCalories(habitLogs, calorieGoal.tdeeKcal, todayKey);

  const isEnabled = (id: HabitModuleId) => enabledModules.includes(id);

  const handleStartFastingClick = () => {
    const planObj = FASTING_PLANS.find((p) => p.id === selectedPlan);
    const hours =
      selectedPlan === 'custom'
        ? Math.max(1, Math.min(72, Number(customHours) || 16))
        : planObj?.fastHours ?? 16;
    onStartFasting(selectedPlan, hours);
  };

  return (
    <section
      aria-label="Hábitos diários"
      data-testid="habits-section"
      className="space-y-3"
    >
      <div className="flex items-center justify-between px-1">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white">
          Hábitos Diários
        </h3>
        <button
          type="button"
          onClick={() => setShowConfig((prev) => !prev)}
          data-testid="toggle-habits-config"
          aria-expanded={showConfig}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-300 transition-colors"
        >
          <SlidersHorizontal className="w-3.5 h-3.5 text-brand-400" />
          Configurar
        </button>
      </div>

      {showConfig && (
        <div
          data-testid="habits-module-toggles"
          className="p-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-2"
        >
          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mr-1">
            Módulos na Home:
          </span>
          {ALL_HABIT_MODULES.map((mod) => {
            const active = isEnabled(mod);
            return (
              <button
                key={mod}
                type="button"
                onClick={() => onToggleModule(mod)}
                data-testid={`habit-toggle-${mod}`}
                aria-pressed={active}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-semibold border transition-colors ${
                  active
                    ? 'bg-brand-500/15 border-brand-500/40 text-brand-700 dark:text-brand-300'
                    : 'bg-slate-100 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400'
                }`}
              >
                {active && <Check className="w-3 h-3" />}
                {HABIT_MODULE_LABELS[mod]}
              </button>
            );
          })}
        </div>
      )}

      {enabledModules.length === 0 && (
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 text-center">
          Nenhum módulo de hábito ativo na Home. Toque em <strong>Configurar</strong> para habilitar.
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {/* 1. Beber Água */}
        {isEnabled('water') && (
          <article
            data-testid="habit-card-water"
            className="p-4 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <WaterDropSvg progressPct={waterSummary.progressPct} />
                <div>
                  <div className="flex items-center gap-1.5">
                    <Droplets className="w-4 h-4 text-sky-400" />
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                      Beber Água
                    </h4>
                  </div>
                  <p className="text-lg font-black font-mono text-sky-600 dark:text-sky-300 mt-0.5">
                    {waterSummary.totalMl} <span className="text-xs font-semibold text-slate-400">/ {waterSummary.goalMl} ml</span>
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {waterSummary.remainingMl > 0
                      ? `Faltam ${waterSummary.remainingMl} ml (35 ml/kg)`
                      : 'Meta diária atingida!'}
                  </p>
                </div>
              </div>

              {waterSummary.entries.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowWaterHistory((prev) => !prev)}
                  className="p-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-300 hover:text-white"
                  title="Histórico de hoje"
                  aria-label="Histórico de água de hoje"
                >
                  <History className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onQuickAddWater(250)}
                data-testid="water-add-250"
                className="flex-1 py-2 px-2.5 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/30 text-sky-700 dark:text-sky-300 text-xs font-bold transition-colors"
              >
                +250ml
              </button>
              <button
                type="button"
                onClick={() => onQuickAddWater(450)}
                data-testid="water-add-450"
                className="flex-1 py-2 px-2.5 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/30 text-sky-700 dark:text-sky-300 text-xs font-bold transition-colors"
              >
                +450ml
              </button>
              <button
                type="button"
                onClick={() => onOpenHabitModal('water_ml')}
                data-testid="water-add-custom"
                aria-label="Adicionar quantidade customizada de água"
                className="py-2 px-3 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold inline-flex items-center gap-1 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>

            {showWaterHistory && waterSummary.entries.length > 0 && (
              <ul className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-1.5 max-h-28 overflow-y-auto">
                {waterSummary.entries.map((entry) => (
                  <li
                    key={entry.id}
                    className="flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-300"
                  >
                    <span>
                      {new Date(entry.timestamp).toLocaleTimeString('pt-BR', {
                        hour: '2-digit',
                        minute: '2-digit'
                      })}{' '}
                      — <strong className="font-mono">{entry.value} ml</strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => onDeleteHabitLog(entry.id)}
                      aria-label="Remover registro de água"
                      className="p-1 text-slate-400 hover:text-rose-400"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </article>
        )}

        {/* 2. Medidas Corporais */}
        {isEnabled('measurements') && (
          <article
            data-testid="habit-card-measurements"
            className="p-4 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Ruler className="w-4 h-4 text-brand-400" />
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                  Medidas Corporais
                </h4>
              </div>
              <div className="flex items-center gap-1.5">
                {recentMeasurements.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowMeasureHistory((prev) => !prev)}
                    className="p-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-300"
                    title="Mini histórico"
                    aria-label="Mini histórico de medidas"
                  >
                    <History className="w-3.5 h-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onOpenHabitModal('waist_cm')}
                  data-testid="measurements-add-btn"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-brand-500/15 hover:bg-brand-500/25 border border-brand-500/30 text-brand-700 dark:text-brand-300 text-xs font-bold transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" /> Registrar
                </button>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              {measurementSnapshots.map((snap) => (
                <div
                  key={snap.type}
                  className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-800"
                >
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                    {snap.label}
                  </p>
                  <p className="text-xs font-bold font-mono text-slate-900 dark:text-white mt-0.5">
                    {snap.latest ? formatCircumference(snap.latest.value, heightUnit) : '--'}
                  </p>
                </div>
              ))}
            </div>

            {showMeasureHistory && recentMeasurements.length > 0 && (
              <ul className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-1.5 max-h-28 overflow-y-auto">
                {recentMeasurements.map((entry) => {
                  const label =
                    BODY_MEASUREMENT_FIELDS.find((f) => f.type === entry.type)?.label ?? entry.type;
                  return (
                    <li
                      key={entry.id}
                      className="flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-300"
                    >
                      <span>
                        {new Date(entry.timestamp).toLocaleDateString('pt-BR', {
                          day: '2-digit',
                          month: '2-digit'
                        })}{' '}
                        • {label}: <strong className="font-mono">{formatCircumference(entry.value, heightUnit)}</strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => onDeleteHabitLog(entry.id)}
                        aria-label="Remover medida"
                        className="p-1 text-slate-400 hover:text-rose-400"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </article>
        )}

        {/* 3. Jejum Intermitente */}
        {isEnabled('fasting') && (
          <article
            data-testid="habit-card-fasting"
            className="p-4 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-violet-400" />
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                  Jejum Intermitente
                </h4>
              </div>
              {activeFast && (
                <span className="px-2 py-0.5 rounded-full bg-violet-500/15 border border-violet-500/30 text-[10px] font-bold text-violet-300">
                  {activeFast.planId} ({activeFast.targetHours}h)
                </span>
              )}
            </div>

            {activeFast ? (
              (() => {
                const progress = computeFastingProgress(activeFast, nowMs);
                return (
                  <div className="space-y-2.5">
                    <div className="flex items-baseline justify-between">
                      <div>
                        <p className="text-[11px] text-slate-400">Tempo decorrido</p>
                        <p
                          data-testid="fasting-elapsed"
                          className="text-2xl font-black font-mono text-violet-600 dark:text-violet-300"
                        >
                          {progress.formattedElapsed}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-[11px] text-slate-400">
                          {progress.isGoalReached ? 'Status' : 'Restante'}
                        </p>
                        <p className="text-xs font-bold font-mono text-slate-700 dark:text-slate-200">
                          {progress.isGoalReached ? 'Meta atingida!' : progress.formattedRemaining}
                        </p>
                      </div>
                    </div>

                    <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                      <div
                        style={{ width: `${progress.progressPct}%` }}
                        className="h-full bg-violet-500 transition-all duration-500"
                      />
                    </div>

                    <button
                      type="button"
                      onClick={onStopFasting}
                      data-testid="fasting-stop-btn"
                      className="w-full py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-600 dark:text-rose-300 text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <Square className="w-3.5 h-3.5" /> Finalizar Jejum
                    </button>
                  </div>
                );
              })()
            ) : (
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  {FASTING_PLANS.map((plan) => (
                    <button
                      key={plan.id}
                      type="button"
                      onClick={() => setSelectedPlan(plan.id)}
                      data-testid={`fasting-plan-${plan.id}`}
                      className={`px-2.5 py-1 rounded-xl text-xs font-semibold border transition-colors ${
                        selectedPlan === plan.id
                          ? 'bg-violet-500/20 border-violet-500/40 text-violet-700 dark:text-violet-300'
                          : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {plan.label}
                    </button>
                  ))}
                  {selectedPlan === 'custom' && (
                    <input
                      type="number"
                      min={1}
                      max={72}
                      value={customHours}
                      onChange={(e) => setCustomHours(e.target.value)}
                      aria-label="Horas de jejum customizado"
                      className="w-16 px-2 py-1 rounded-xl bg-slate-950 border border-slate-700 text-xs font-mono text-white"
                    />
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleStartFastingClick}
                  data-testid="fasting-start-btn"
                  className="w-full py-2 rounded-xl bg-violet-500 hover:bg-violet-600 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Play className="w-3.5 h-3.5" /> Iniciar Jejum
                </button>
              </div>
            )}

            {completedFasts.length > 0 && (
              <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-1">
                <p className="text-[10px] font-semibold text-slate-400 uppercase">Últimos jejuns</p>
                {completedFasts.map((session) => {
                  const prog = computeFastingProgress(session);
                  return (
                    <p key={session.id} className="text-[11px] text-slate-500 dark:text-slate-300 flex justify-between">
                      <span>
                        {new Date(session.startTime).toLocaleDateString('pt-BR', {
                          day: '2-digit',
                          month: '2-digit'
                        })}{' '}
                        ({session.planId})
                      </span>
                      <span className="font-mono">{formatDurationHms(prog.elapsedMs)}</span>
                    </p>
                  );
                })}
              </div>
            )}
          </article>
        )}

        {/* 4. Registro de Calorias */}
        {isEnabled('calories') && (
          <article
            data-testid="habit-card-calories"
            className="p-4 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-1.5">
                  <Flame className="w-4 h-4 text-amber-400" />
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                    Calorias
                  </h4>
                </div>
                <p className="text-lg font-black font-mono text-amber-600 dark:text-amber-300 mt-0.5">
                  {caloriesSummary.totalKcal}{' '}
                  <span className="text-xs font-semibold text-slate-400">/ {caloriesSummary.goalKcal} kcal</span>
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Restam {caloriesSummary.remainingKcal} kcal (TMB {calorieGoal.bmrKcal} × {calorieGoal.factor})
                </p>
              </div>

              <span className="px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-[11px] font-bold font-mono text-amber-700 dark:text-amber-300">
                {caloriesSummary.progressPct}%
              </span>
            </div>

            <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
              <div
                style={{ width: `${caloriesSummary.progressPct}%` }}
                className="h-full bg-amber-500 transition-all duration-500"
              />
            </div>

            <div className="grid grid-cols-4 gap-1.5">
              {MEAL_OPTIONS.map((meal) => (
                <button
                  key={meal.id}
                  type="button"
                  onClick={() => onOpenHabitModal('calories_kcal', meal.id)}
                  data-testid={`calories-meal-${meal.id}`}
                  className="py-1.5 px-1 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-center transition-colors"
                >
                  <span className="block text-[11px] font-bold text-amber-700 dark:text-amber-300">
                    {meal.label}
                  </span>
                  <span className="block text-[10px] font-mono text-slate-500 dark:text-slate-400">
                    {caloriesSummary.byMeal[meal.id]}
                  </span>
                </button>
              ))}
            </div>

            {caloriesSummary.entries.length > 0 && (
              <ul className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-1 max-h-24 overflow-y-auto">
                {caloriesSummary.entries.slice(0, 4).map((entry) => {
                  const mealLabel =
                    MEAL_OPTIONS.find((m) => m.id === entry.mealType)?.label ?? 'Refeição';
                  return (
                    <li
                      key={entry.id}
                      className="flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-300"
                    >
                      <span>
                        {mealLabel} — <strong className="font-mono">{entry.value} kcal</strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => onDeleteHabitLog(entry.id)}
                        aria-label="Remover registro de calorias"
                        className="p-1 text-slate-400 hover:text-rose-400"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </article>
        )}
      </div>
    </section>
  );
};
