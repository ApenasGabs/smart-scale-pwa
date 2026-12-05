import React, { useEffect, useState } from 'react';
import { HabitLogEntry, HabitLogType } from '../types';
import { Droplets, Flame, Ruler, X } from 'lucide-react';

interface HabitQuickLogModalProps {
  habitType: HabitLogType | null;
  userId: string;
  onClose: () => void;
  onSaveHabit: (entry: HabitLogEntry) => void;
}

const HABIT_CONFIG: Record<
  HabitLogType,
  { title: string; unit: string; defaultValue: string; step: string; min: number; max: number }
> = {
  water_ml: {
    title: 'Registrar Água',
    unit: 'ml',
    defaultValue: '250',
    step: '50',
    min: 50,
    max: 5000
  },
  waist_cm: {
    title: 'Registrar Cintura',
    unit: 'cm',
    defaultValue: '80',
    step: '0.5',
    min: 40,
    max: 220
  },
  calories_kcal: {
    title: 'Registrar Calorias',
    unit: 'kcal',
    defaultValue: '500',
    step: '10',
    min: 10,
    max: 10000
  }
};

export const HabitQuickLogModal: React.FC<HabitQuickLogModalProps> = ({
  habitType,
  userId,
  onClose,
  onSaveHabit
}) => {
  const [valueInput, setValueInput] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (habitType) {
      setValueInput(HABIT_CONFIG[habitType].defaultValue);
      setError(null);
    }
  }, [habitType]);

  if (!habitType) return null;

  const cfg = HABIT_CONFIG[habitType];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number(valueInput.replace(',', '.'));
    if (!Number.isFinite(parsed) || parsed < cfg.min || parsed > cfg.max) {
      setError(`Informe um valor entre ${cfg.min} e ${cfg.max} ${cfg.unit}.`);
      return;
    }

    onSaveHabit({
      id: `habit-${Date.now()}`,
      userId,
      type: habitType,
      value: parsed,
      timestamp: new Date().toISOString()
    });
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={cfg.title}
      data-testid="habit-quick-log-modal"
      className="fixed inset-0 z-50 bg-slate-950/80 flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm bg-slate-900 border border-slate-800 rounded-t-3xl sm:rounded-3xl p-5 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            {habitType === 'water_ml' && <Droplets className="w-5 h-5 text-sky-400" />}
            {habitType === 'waist_cm' && <Ruler className="w-5 h-5 text-brand-400" />}
            {habitType === 'calories_kcal' && <Flame className="w-5 h-5 text-amber-400" />}
            <h2 className="text-base font-bold text-white">{cfg.title}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {error && (
          <p className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">
            {error}
          </p>
        )}

        <div>
          <label htmlFor="habit-value-input" className="block text-xs font-semibold text-slate-300 mb-1">
            Valor ({cfg.unit})
          </label>
          <input
            id="habit-value-input"
            type="number"
            step={cfg.step}
            min={cfg.min}
            max={cfg.max}
            required
            value={valueInput}
            onChange={(e) => setValueInput(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white font-mono text-base focus:outline-none focus:border-brand-500"
          />
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold"
          >
            Cancelar
          </button>
          <button
            type="submit"
            className="flex-1 py-2.5 rounded-xl bg-brand-500 hover:bg-brand-600 text-slate-950 text-xs font-extrabold"
          >
            Salvar
          </button>
        </div>
      </form>
    </div>
  );
};
