import React, { useState } from 'react';
import {
  CircumferenceType,
  FastingPlanId,
  FastingSession,
  HabitLogEntry,
  HabitModuleId,
  HabitPreferences,
  HeightUnit,
  MealType,
  MeasurementRecord,
  UserProfile
} from '../../types';
import { DEFAULT_HABIT_PREFERENCES, HABIT_MODULE_META } from '../../services/habits';
import { WaterHabitCard } from './WaterHabitCard';
import { BodyMeasurementsCard } from './BodyMeasurementsCard';
import { FastingHabitCard } from './FastingHabitCard';
import { CaloriesHabitCard } from './CaloriesHabitCard';
import { Check, SlidersHorizontal, Sparkles } from 'lucide-react';

interface HabitsSectionProps {
  user: UserProfile;
  latestRecord?: MeasurementRecord | null;
  habitLogs: HabitLogEntry[];
  fastingSession: FastingSession | null;
  habitPreferences?: HabitPreferences;
  heightUnit: HeightUnit;
  onToggleModule: (moduleId: HabitModuleId) => void;
  onQuickAddWater: (amountMl: number) => void;
  onOpenCustomWater: () => void;
  onOpenLogCircumference: (type?: CircumferenceType) => void;
  onStartFasting: (planId: FastingPlanId, targetHours: number) => void;
  onStopFasting: () => void;
  onOpenMealLog: (meal: MealType) => void;
  onDeleteHabitLog: (id: string) => void;
}

const MODULE_ORDER: HabitModuleId[] = ['water', 'measurements', 'fasting', 'calories'];

export const HabitsSection: React.FC<HabitsSectionProps> = ({
  user,
  latestRecord,
  habitLogs,
  fastingSession,
  habitPreferences,
  heightUnit,
  onToggleModule,
  onQuickAddWater,
  onOpenCustomWater,
  onOpenLogCircumference,
  onStartFasting,
  onStopFasting,
  onOpenMealLog,
  onDeleteHabitLog
}) => {
  const [showConfig, setShowConfig] = useState(false);
  const enabledModules = habitPreferences?.enabledModules ?? DEFAULT_HABIT_PREFERENCES.enabledModules;
  const todayStr = new Date().toISOString().slice(0, 10);
  const currentWeightKg = latestRecord?.metrics.weightKg ?? user.targetWeightKg;
  const enabledCount = MODULE_ORDER.filter((id) => enabledModules[id]).length;

  return (
    <section aria-label="Hábitos Diários" data-testid="habits-section" className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
          <Sparkles className="w-4 h-4 text-brand-400" /> Hábitos Diários
        </h2>
        <button
          type="button"
          onClick={() => setShowConfig((prev) => !prev)}
          data-testid="habits-config-toggle"
          aria-expanded={showConfig}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 transition-colors"
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
          Configurar ({enabledCount}/4)
        </button>
      </div>

      {showConfig && (
        <div
          data-testid="habits-config-panel"
          className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-2"
        >
          <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
            Escolha quais módulos de hábitos aparecem no Dashboard:
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {MODULE_ORDER.map((moduleId) => {
              const meta = HABIT_MODULE_META[moduleId];
              const enabled = Boolean(enabledModules[moduleId]);
              return (
                <button
                  key={moduleId}
                  type="button"
                  role="switch"
                  aria-checked={enabled}
                  data-testid={`habit-toggle-${moduleId}`}
                  onClick={() => onToggleModule(moduleId)}
                  className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 text-left transition-colors ${
                    enabled
                      ? 'bg-brand-500/10 border-brand-500/40 text-slate-900 dark:text-white'
                      : 'bg-slate-50 dark:bg-slate-950/60 border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400'
                  }`}
                >
                  <div className="min-w-0">
                    <span className="block text-xs font-bold truncate">{meta.label}</span>
                    <span className="block text-[10px] text-slate-500 dark:text-slate-400 truncate">
                      {meta.description}
                    </span>
                  </div>
                  <span
                    className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 border ${
                      enabled
                        ? 'bg-brand-500 border-brand-500 text-slate-950'
                        : 'bg-transparent border-slate-400 dark:border-slate-600'
                    }`}
                  >
                    {enabled && <Check className="w-3.5 h-3.5" />}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {enabledCount === 0 ? (
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 text-center">
          Nenhum módulo de hábito ativo no Dashboard. Toque em <strong>Configurar</strong> para habilitar.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {enabledModules.water && (
            <WaterHabitCard
              userId={user.id}
              weightKg={currentWeightKg}
              habitLogs={habitLogs}
              dateStr={todayStr}
              onQuickAddWater={onQuickAddWater}
              onOpenCustomWater={onOpenCustomWater}
              onDeleteLog={onDeleteHabitLog}
            />
          )}
          {enabledModules.measurements && (
            <BodyMeasurementsCard
              habitLogs={habitLogs}
              heightUnit={heightUnit}
              onOpenLogCircumference={onOpenLogCircumference}
              onDeleteLog={onDeleteHabitLog}
            />
          )}
          {enabledModules.fasting && (
            <FastingHabitCard
              session={fastingSession}
              habitLogs={habitLogs}
              onStartFasting={onStartFasting}
              onStopFasting={onStopFasting}
            />
          )}
          {enabledModules.calories && (
            <CaloriesHabitCard
              user={user}
              latestRecord={latestRecord}
              habitLogs={habitLogs}
              dateStr={todayStr}
              onOpenMealLog={onOpenMealLog}
              onDeleteLog={onDeleteHabitLog}
            />
          )}
        </div>
      )}
    </section>
  );
};
