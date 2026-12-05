import React, { useState } from 'react';
import { MeasurementRecord, UserProfile, WeightUnit } from '../types';
import { calculateAge, calculateMetrics } from '../services/bioimpedance';
import { convertWeightFromKg, convertWeightToKg, formatWeight } from '../services/units';
import { Scale, X } from 'lucide-react';

interface ManualWeightModalProps {
  isOpen: boolean;
  user: UserProfile;
  defaultWeightKg?: number;
  weightUnit?: WeightUnit;
  onClose: () => void;
  onSaveRecord: (record: MeasurementRecord) => void;
}

const toLocalDatetimeInput = (date: Date): string => {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
};

export const ManualWeightModal: React.FC<ManualWeightModalProps> = ({
  isOpen,
  user,
  defaultWeightKg,
  weightUnit = 'kg',
  onClose,
  onSaveRecord
}) => {
  const [weightInput, setWeightInput] = useState(() => {
    const baseKg = defaultWeightKg ?? 72.0;
    return convertWeightFromKg(baseKg, weightUnit).toFixed(1);
  });
  const [impedanceInput, setImpedanceInput] = useState('');
  const [dateTimeInput, setDateTimeInput] = useState(() => toLocalDatetimeInput(new Date()));
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedWeight = Number(weightInput.replace(',', '.'));
    const weightKg = Number(convertWeightToKg(parsedWeight, weightUnit).toFixed(1));
    if (!Number.isFinite(parsedWeight) || weightKg < 10 || weightKg > 350) {
      setError(
        `Informe um peso válido entre ${formatWeight(10, weightUnit, { decimals: 0 })} e ${formatWeight(350, weightUnit, { decimals: 0 })}.`
      );
      return;
    }

    const parsedImpedance = impedanceInput.trim()
      ? Number(impedanceInput.replace(',', '.'))
      : undefined;
    if (
      parsedImpedance !== undefined &&
      (!Number.isFinite(parsedImpedance) || parsedImpedance < 100 || parsedImpedance > 1500)
    ) {
      setError('Impedância opcional deve estar entre 100 e 1500 Ω.');
      return;
    }

    const measurementDate = dateTimeInput ? new Date(dateTimeInput) : new Date();
    const validDate = Number.isNaN(measurementDate.getTime()) ? new Date() : measurementDate;
    const calculated = calculateMetrics(weightKg, parsedImpedance, user, validDate);

    const record: MeasurementRecord = {
      id: `manual-${Date.now()}`,
      userId: user.id,
      timestamp: validDate.toISOString(),
      metrics: calculated,
      isStabilized: true,
      notes: notes.trim() || undefined,
      profileSnapshot: {
        age: calculateAge(user.birthDate, validDate),
        heightCm: user.heightCm,
        gender: user.gender,
        targetWeightKg: user.targetWeightKg
      }
    };

    setError(null);
    onSaveRecord(record);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Registro manual de peso"
      data-testid="manual-weight-modal"
      className="fixed inset-0 z-50 bg-slate-950/80 flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-t-3xl sm:rounded-3xl p-5 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-brand-500/15 border border-brand-500/30 text-brand-400">
              <Scale className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">Registro Manual de Peso</h2>
              <p className="text-xs text-slate-400">
                Calcula as 22 métricas com o perfil de {user.name}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar registro manual"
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

        <div className="space-y-3">
          <div>
            <label htmlFor="manual-weight-kg" className="block text-xs font-semibold text-slate-300 mb-1">
              Peso ({weightUnit}) *
            </label>
            <input
              id="manual-weight-kg"
              type="number"
              step="0.1"
              min={convertWeightFromKg(10, weightUnit).toFixed(0)}
              max={convertWeightFromKg(350, weightUnit).toFixed(0)}
              required
              value={weightInput}
              onChange={(e) => setWeightInput(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white font-mono text-base focus:outline-none focus:border-brand-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="manual-impedance" className="block text-xs font-semibold text-slate-300 mb-1">
                Impedância (Ω, opcional)
              </label>
              <input
                id="manual-impedance"
                type="number"
                step="1"
                min="100"
                max="1500"
                placeholder="Ex: 500"
                value={impedanceInput}
                onChange={(e) => setImpedanceInput(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white font-mono text-sm focus:outline-none focus:border-brand-500"
              />
            </div>

            <div>
              <label htmlFor="manual-datetime" className="block text-xs font-semibold text-slate-300 mb-1">
                Data e hora
              </label>
              <input
                id="manual-datetime"
                type="datetime-local"
                value={dateTimeInput}
                onChange={(e) => setDateTimeInput(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white text-xs focus:outline-none focus:border-brand-500"
              />
            </div>
          </div>

          <div>
            <label htmlFor="manual-notes" className="block text-xs font-semibold text-slate-300 mb-1">
              Observação (opcional)
            </label>
            <input
              id="manual-notes"
              type="text"
              placeholder="Ex: Em jejum, pós-treino..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white text-sm focus:outline-none focus:border-brand-500"
            />
          </div>
        </div>

        <div className="flex items-center gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold transition-colors"
          >
            Cancelar
          </button>
          <button
            type="submit"
            className="flex-1 py-2.5 rounded-xl bg-brand-500 hover:bg-brand-600 text-slate-950 text-xs font-extrabold transition-colors"
          >
            Salvar medição
          </button>
        </div>
      </form>
    </div>
  );
};
