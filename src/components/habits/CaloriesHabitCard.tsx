import React, { useState } from 'react';
import { HabitLogEntry, MealType, MeasurementRecord, UserProfile } from '../../types';
import {
  calculateDailyCalorieGoal,
  MEAL_META,
  summarizeCaloriesForDate
} from '../../services/habits';
import { ChevronDown, ChevronUp, Flame, Trash2 } from 'lucide-react';

interface CaloriesHabitCardProps {
  user: UserProfile;
  latestRecord?: MeasurementRecord | null;
  habitLogs: HabitLogEntry[];
  dateStr: string;
  onOpenMealLog: (meal: MealType) => void;
  onDeleteLog: (id: string) => void;
}

const MEAL_ORDER: MealType[] = ['breakfast', 'lunch', 'dinner', 'snack'];

export const CaloriesHabitCard: React.FC<CaloriesHabitCardProps> = ({
  user,
  latestRecord,
  habitLogs,
  dateStr,
  onOpenMealLog,
  onDeleteLog
}) => {
  const [showHistory, setShowHistory] = useState(false);
  const goalKcal = calculateDailyCalorieGoal(user, latestRecord);
  const summary = summarizeCaloriesForDate(habitLogs, dateStr, goalKcal);

  return (
    <article
      data-testid="habit-card-calories"
      className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-3"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="p-2 rounded-xl bg-amber-500/15 text-amber-400 border border-amber-500/30">
            <Flame className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Registro de Calorias
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Meta TMB + atividade ({goalKcal} kcal)
            </p>
          </div>
        </div>
        <div className="text-right">
          <span className="text-base font-extrabold font-mono text-amber-500 dark:text-amber-300">
            {summary.totalKcal}
          </span>
          <span className="block text-[10px] text-slate-500 dark:text-slate-400">
            Restam {summary.remainingKcal} kcal
          </span>
        </div>
      </div>

      {/* Barra de progresso */}
      <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
        <div
          className={`h-full transition-all duration-500 ${
            summary.totalKcal > goalKcal ? 'bg-rose-500' : 'bg-amber-500'
          }`}
          style={{ width: `${summary.progressPct}%` }}
        />
      </div>

      {/* Atalhos rápidos por refeição */}
      <div className="grid grid-cols-4 gap-1.5">
        {MEAL_ORDER.map((mealId) => {
          const meta = MEAL_META[mealId];
          const mealKcal = summary.byMeal[mealId];
          return (
            <button
              key={mealId}
              type="button"
              onClick={() => onOpenMealLog(mealId)}
              data-testid={`calories-meal-${mealId}`}
              className="p-2 rounded-xl bg-slate-50 hover:bg-amber-500/10 dark:bg-slate-950/60 dark:hover:bg-amber-500/15 border border-slate-200 dark:border-slate-800 hover:border-amber-500/40 text-center transition-colors"
            >
              <span className="block text-[11px] font-bold text-slate-800 dark:text-slate-200">
                +{meta.label}
              </span>
              <span className="block text-[10px] font-mono text-amber-600 dark:text-amber-300 mt-0.5">
                {mealKcal > 0 ? `${mealKcal} kcal` : `${meta.defaultKcal}`}
              </span>
            </button>
          );
        })}
      </div>

      {/* Histórico do dia */}
      {summary.entries.length > 0 && (
        <div className="pt-1 border-t border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setShowHistory((prev) => !prev)}
            className="w-full flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 py-1"
          >
            <span>Refeições de hoje ({summary.entries.length})</span>
            {showHistory ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
          {showHistory && (
            <ul className="mt-1.5 space-y-1 max-h-32 overflow-y-auto">
              {summary.entries.map((entry) => {
                const mealLabel = entry.meal ? MEAL_META[entry.meal]?.label : 'Refeição';
                return (
                  <li
                    key={entry.id}
                    className="flex items-center justify-between text-xs px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800"
                  >
                    <span className="font-semibold text-slate-700 dark:text-slate-200">
                      {mealLabel}:{' '}
                      <span className="font-mono text-amber-600 dark:text-amber-300">
                        {entry.value} kcal
                      </span>
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] text-slate-500">
                        {new Date(entry.timestamp).toLocaleTimeString('pt-BR', {
                          hour: '2-digit',
                          minute: '2-digit'
                        })}
                      </span>
                      <button
                        type="button"
                        onClick={() => onDeleteLog(entry.id)}
                        aria-label="Remover registro de calorias"
                        className="p-1 text-slate-400 hover:text-rose-400"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </article>
  );
};
