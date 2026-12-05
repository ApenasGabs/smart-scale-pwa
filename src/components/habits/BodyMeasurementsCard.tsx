import React, { useState } from 'react';
import { CircumferenceType, HabitLogEntry, HeightUnit } from '../../types';
import {
  CIRCUMFERENCE_META,
  CIRCUMFERENCE_TYPES,
  formatCircumference,
  getLatestCircumferences,
  isCircumferenceType
} from '../../services/habits';
import { ChevronDown, ChevronUp, Plus, Ruler, Trash2 } from 'lucide-react';

interface BodyMeasurementsCardProps {
  habitLogs: HabitLogEntry[];
  heightUnit: HeightUnit;
  onOpenLogCircumference: (type?: CircumferenceType) => void;
  onDeleteLog: (id: string) => void;
}

export const BodyMeasurementsCard: React.FC<BodyMeasurementsCardProps> = ({
  habitLogs,
  heightUnit,
  onOpenLogCircumference,
  onDeleteLog
}) => {
  const [showHistory, setShowHistory] = useState(false);
  const latestByType = getLatestCircumferences(habitLogs);
  const recentEntries = habitLogs.filter((e) => isCircumferenceType(e.type)).slice(0, 6);

  return (
    <article
      data-testid="habit-card-measurements"
      className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-3"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="p-2 rounded-xl bg-brand-500/15 text-brand-500 border border-brand-500/30">
            <Ruler className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Medidas Corporais
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Circunferências ({heightUnit === 'ft' ? 'pol' : 'cm'})
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onOpenLogCircumference('waist_cm')}
          data-testid="measurements-add-btn"
          className="px-2.5 py-1.5 rounded-xl bg-brand-500/15 hover:bg-brand-500/25 border border-brand-500/30 text-brand-600 dark:text-brand-300 text-xs font-bold inline-flex items-center gap-1 transition-colors"
        >
          <Plus className="w-3.5 h-3.5" /> Registrar
        </button>
      </div>

      {/* Grid das 5 circunferências */}
      <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
        {CIRCUMFERENCE_TYPES.map((type) => {
          const latest = latestByType[type];
          const meta = CIRCUMFERENCE_META[type];
          return (
            <button
              key={type}
              type="button"
              onClick={() => onOpenLogCircumference(type)}
              className="p-2 rounded-xl bg-slate-50 hover:bg-slate-100 dark:bg-slate-950/60 dark:hover:bg-slate-800/80 border border-slate-200 dark:border-slate-800 text-left transition-colors"
            >
              <span className="block text-[10px] font-semibold text-slate-500 dark:text-slate-400 truncate">
                {meta.shortLabel}
              </span>
              <span className="block text-xs font-extrabold font-mono text-slate-900 dark:text-white mt-0.5">
                {latest ? formatCircumference(latest.value, heightUnit) : '--'}
              </span>
            </button>
          );
        })}
      </div>

      {/* Mini histórico */}
      {recentEntries.length > 0 && (
        <div className="pt-1 border-t border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setShowHistory((prev) => !prev)}
            className="w-full flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 py-1"
          >
            <span>Últimos registros ({recentEntries.length})</span>
            {showHistory ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
          {showHistory && (
            <ul className="mt-1.5 space-y-1 max-h-32 overflow-y-auto">
              {recentEntries.map((entry) => {
                const label = isCircumferenceType(entry.type)
                  ? CIRCUMFERENCE_META[entry.type].label
                  : entry.type;
                return (
                  <li
                    key={entry.id}
                    className="flex items-center justify-between text-xs px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800"
                  >
                    <span className="font-semibold text-slate-700 dark:text-slate-200">
                      {label}:{' '}
                      <span className="font-mono text-brand-600 dark:text-brand-300">
                        {formatCircumference(entry.value, heightUnit)}
                      </span>
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] text-slate-500">
                        {new Date(entry.timestamp).toLocaleDateString('pt-BR', {
                          day: '2-digit',
                          month: '2-digit'
                        })}
                      </span>
                      <button
                        type="button"
                        onClick={() => onDeleteLog(entry.id)}
                        aria-label="Remover medida"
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
