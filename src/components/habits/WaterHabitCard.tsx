import React, { useState } from 'react';
import { HabitLogEntry } from '../../types';
import { calculateDailyWaterGoalMl, summarizeWaterForDate } from '../../services/habits';
import { ChevronDown, ChevronUp, Droplets, Plus, Trash2 } from 'lucide-react';

interface WaterHabitCardProps {
  userId: string;
  weightKg?: number | null;
  habitLogs: HabitLogEntry[];
  dateStr: string;
  onQuickAddWater: (amountMl: number) => void;
  onOpenCustomWater: () => void;
  onDeleteLog: (id: string) => void;
}

export const WaterHabitCard: React.FC<WaterHabitCardProps> = ({
  weightKg,
  habitLogs,
  dateStr,
  onQuickAddWater,
  onOpenCustomWater,
  onDeleteLog
}) => {
  const [showHistory, setShowHistory] = useState(false);
  const goalMl = calculateDailyWaterGoalMl(weightKg);
  const summary = summarizeWaterForDate(habitLogs, dateStr, goalMl);

  // Altura preenchida dentro do viewBox 0..100 da gota
  const fillTopY = 100 - summary.progressPct;

  return (
    <article
      data-testid="habit-card-water"
      className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-3"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          {/* Gota SVG animada */}
          <div className="relative w-12 h-14 shrink-0 flex items-center justify-center">
            <svg
              viewBox="0 0 80 100"
              className="w-full h-full"
              aria-label={`Progresso de água: ${summary.progressPct}%`}
            >
              <defs>
                <clipPath id="water-droplet-clip">
                  <path d="M40 4 C40 4 10 42 10 64 C10 82 23.4 95 40 95 C56.6 95 70 82 70 64 C70 42 40 4 40 4 Z" />
                </clipPath>
                <linearGradient id="water-droplet-fill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#38bdf8" />
                  <stop offset="100%" stopColor="#0284c7" />
                </linearGradient>
              </defs>
              {/* Fundo da gota */}
              <path
                d="M40 4 C40 4 10 42 10 64 C10 82 23.4 95 40 95 C56.6 95 70 82 70 64 C70 42 40 4 40 4 Z"
                className="fill-sky-500/10 stroke-sky-500/40"
                strokeWidth="3"
              />
              {/* Nível animado */}
              <g clipPath="url(#water-droplet-clip)">
                <rect
                  x="0"
                  y={fillTopY}
                  width="80"
                  height={summary.progressPct}
                  fill="url(#water-droplet-fill)"
                  className="transition-all duration-500 ease-out"
                />
              </g>
              <text
                x="40"
                y="67"
                textAnchor="middle"
                className="fill-slate-900 dark:fill-white font-mono font-extrabold text-[15px]"
              >
                {summary.progressPct}%
              </text>
            </svg>
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <Droplets className="w-4 h-4 text-sky-400 shrink-0" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                Beber Água
              </h3>
            </div>
            <p className="text-lg font-extrabold font-mono text-sky-600 dark:text-sky-300 leading-tight mt-0.5">
              {summary.totalMl} <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">/ {goalMl} ml</span>
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Meta ~35 ml/kg
            </p>
          </div>
        </div>
      </div>

      {/* Atalhos rápidos */}
      <div className="grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={() => onQuickAddWater(250)}
          data-testid="water-add-250"
          className="py-2 px-2.5 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/30 text-sky-700 dark:text-sky-300 text-xs font-bold transition-colors"
        >
          +250 ml
        </button>
        <button
          type="button"
          onClick={() => onQuickAddWater(450)}
          data-testid="water-add-450"
          className="py-2 px-2.5 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/30 text-sky-700 dark:text-sky-300 text-xs font-bold transition-colors"
        >
          +450 ml
        </button>
        <button
          type="button"
          onClick={onOpenCustomWater}
          data-testid="water-add-custom"
          className="py-2 px-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold inline-flex items-center justify-center gap-1 transition-colors"
        >
          <Plus className="w-3.5 h-3.5" /> Custom
        </button>
      </div>

      {/* Histórico diário */}
      {summary.entries.length > 0 && (
        <div className="pt-1 border-t border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setShowHistory((prev) => !prev)}
            className="w-full flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 py-1"
          >
            <span>Histórico de hoje ({summary.entries.length})</span>
            {showHistory ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
          {showHistory && (
            <ul className="mt-1.5 space-y-1 max-h-32 overflow-y-auto">
              {summary.entries.map((entry) => (
                <li
                  key={entry.id}
                  className="flex items-center justify-between text-xs px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800"
                >
                  <span className="font-mono font-semibold text-sky-600 dark:text-sky-300">
                    +{entry.value} ml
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
                      aria-label="Remover registro de água"
                      className="p-1 text-slate-400 hover:text-rose-400"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </article>
  );
};
