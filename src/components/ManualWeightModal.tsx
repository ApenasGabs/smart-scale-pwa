import React, { useMemo, useState } from 'react';
import { MeasurementRecord, UserProfile, WeightUnit } from '../types';
import { calculateAge, calculateMetrics } from '../services/bioimpedance';
import { convertWeightFromKg, convertWeightToKg, formatWeight } from '../services/units';
import { ChevronLeft } from 'lucide-react';

interface ManualWeightModalProps {
  isOpen: boolean;
  user: UserProfile;
  defaultWeightKg?: number;
  weightUnit?: WeightUnit;
  onClose: () => void;
  onSaveRecord: (record: MeasurementRecord) => void;
}

const toLocalDateInput = (date: Date): string => {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

const toLocalTimeInput = (date: Date): string => {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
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
  const [dateInput, setDateInput] = useState(() => toLocalDateInput(new Date()));
  const [timeInput, setTimeInput] = useState(() => toLocalTimeInput(new Date()));
  const [bodyFatInput, setBodyFatInput] = useState('');
  const [error, setError] = useState<string | null>(null);

  const parsedWeightInfo = useMemo(() => {
    const parsedWeight = Number(weightInput.trim().replace(',', '.'));
    const weightKg = Number(convertWeightToKg(parsedWeight, weightUnit).toFixed(1));
    const isValid =
      weightInput.trim().length > 0 &&
      Number.isFinite(parsedWeight) &&
      weightKg >= 10 &&
      weightKg <= 350;
    return { parsedWeight, weightKg, isValid };
  }, [weightInput, weightUnit]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!parsedWeightInfo.isValid) {
      setError(
        `Informe um peso válido entre ${formatWeight(10, weightUnit, { decimals: 0 })} e ${formatWeight(350, weightUnit, { decimals: 0 })}.`
      );
      return;
    }

    const parsedBodyFat = bodyFatInput.trim()
      ? Number(bodyFatInput.trim().replace(',', '.'))
      : undefined;
    if (
      parsedBodyFat !== undefined &&
      (!Number.isFinite(parsedBodyFat) || parsedBodyFat < 3 || parsedBodyFat > 70)
    ) {
      setError('Gordura corporal opcional deve estar entre 3% e 70%.');
      return;
    }

    const combinedDateTime = `${dateInput}T${timeInput || '09:00'}`;
    const measurementDate = dateInput ? new Date(combinedDateTime) : new Date();
    const validDate = Number.isNaN(measurementDate.getTime()) ? new Date() : measurementDate;
    const calculated = calculateMetrics(
      parsedWeightInfo.weightKg,
      undefined,
      user,
      validDate
    );

    if (parsedBodyFat !== undefined) {
      calculated.bodyFatPercentage = {
        ...calculated.bodyFatPercentage,
        value: Number(parsedBodyFat.toFixed(1))
      };
    }

    const record: MeasurementRecord = {
      id: `manual-${Date.now()}`,
      userId: user.id,
      timestamp: validDate.toISOString(),
      metrics: calculated,
      isStabilized: true,
      notes: 'Registro manual',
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
      aria-label="Registro Manual de Peso"
      data-testid="manual-weight-modal"
      className="fixed inset-0 z-50 bg-bg-app overflow-y-auto"
    >
      <form
        onSubmit={handleSubmit}
        className="max-w-md mx-auto min-h-screen px-4 py-4 flex flex-col justify-between"
      >
        <div className="space-y-5">
          {/* Header */}
          <div className="space-y-2">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onClose}
                aria-label="Fechar registro manual"
                data-testid="manual-weight-back"
                className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl bg-surface border border-border flex items-center justify-center text-text-primary hover:bg-bg-app transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
              >
                <ChevronLeft className="w-5 h-5" strokeWidth={2} />
              </button>
              <h1 className="text-2xl font-bold text-text-primary tracking-tight">
                Registro manual
              </h1>
            </div>
            <p className="text-sm font-medium text-text-muted">
              Use quando a balança não estiver por perto
            </p>
          </div>

          {error && (
            <p
              role="alert"
              className="p-3 rounded-xl bg-warning-tint border border-border text-sm font-medium text-text-primary"
            >
              {error}
            </p>
          )}

          {/* 4 campos */}
          <div className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="manual-weight-kg"
                className="block text-sm font-semibold text-text-secondary"
              >
                Peso
              </label>
              <div className="min-h-[52px] px-4 rounded-lg bg-surface border border-border flex items-center justify-between gap-2 focus-within:ring-2 focus-within:ring-brand">
                <input
                  id="manual-weight-kg"
                  type="text"
                  inputMode="decimal"
                  required
                  value={weightInput}
                  onChange={(e) => setWeightInput(e.target.value)}
                  data-testid="manual-weight-input"
                  className="w-full bg-transparent text-base font-semibold text-text-primary focus:outline-none tabular-nums"
                />
                <span className="text-base font-semibold text-text-muted shrink-0">
                  {weightUnit}
                </span>
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="manual-date"
                className="block text-sm font-semibold text-text-secondary"
              >
                Data
              </label>
              <input
                id="manual-date"
                type="date"
                value={dateInput}
                onChange={(e) => setDateInput(e.target.value)}
                data-testid="manual-date-input"
                className="w-full min-h-[52px] px-4 rounded-lg bg-surface border border-border text-base font-medium text-text-primary focus:outline-none focus:ring-2 focus:ring-brand"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="manual-time"
                className="block text-sm font-semibold text-text-secondary"
              >
                Hora
              </label>
              <input
                id="manual-time"
                type="time"
                value={timeInput}
                onChange={(e) => setTimeInput(e.target.value)}
                data-testid="manual-time-input"
                className="w-full min-h-[52px] px-4 rounded-lg bg-surface border border-border text-base font-medium text-text-primary focus:outline-none focus:ring-2 focus:ring-brand"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="manual-body-fat"
                className="block text-sm font-semibold text-text-secondary"
              >
                Gordura corporal (opcional)
              </label>
              <input
                id="manual-body-fat"
                type="text"
                inputMode="decimal"
                placeholder="Deixe em branco se não souber"
                value={bodyFatInput}
                onChange={(e) => setBodyFatInput(e.target.value)}
                data-testid="manual-body-fat-input"
                className="w-full min-h-[52px] px-4 rounded-lg bg-surface border border-border text-base font-medium text-text-primary placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-brand"
              />
            </div>

            <p className="text-xs font-medium text-text-muted leading-relaxed pt-1">
              Registros manuais ficam marcados como &quot;Manual&quot; no histórico e
              não têm as outras 21 métricas.
            </p>
          </div>
        </div>

        {/* Botão Salvar peso */}
        <div className="pt-6 pb-2">
          <button
            type="submit"
            disabled={!parsedWeightInfo.isValid}
            data-testid="manual-weight-save"
            className="w-full min-h-[52px] rounded-xl bg-brand text-on-brand text-base font-semibold hover:opacity-95 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
          >
            Salvar peso
          </button>
        </div>
      </form>
    </div>
  );
};
