import React, { useMemo, useState } from 'react';
import { PetProfile, PetWeightRecord, WeightUnit } from '../types';
import { calculatePetTareWeight } from '../services/petStorage';
import {
  convertWeightFromKg,
  convertWeightToKg,
  formatWeight,
  formatWeightValue
} from '../services/units';
import { ChevronLeft } from 'lucide-react';

export interface PetWeighViewProps {
  pet: PetProfile;
  previousRecord: PetWeightRecord | null;
  defaultOwnerWeightKg?: number;
  weightUnit: WeightUnit;
  onBack: () => void;
  onSavePetWeight: (
    record: PetWeightRecord,
    options: { alsoSaveOwnerWeight: boolean }
  ) => void;
}

const parseDecimal = (raw: string): number | null => {
  const normalized = raw.trim().replace(',', '.');
  if (!normalized) return null;
  const num = Number(normalized);
  return Number.isFinite(num) ? num : null;
};

export const PetWeighView: React.FC<PetWeighViewProps> = ({
  pet,
  previousRecord,
  defaultOwnerWeightKg,
  weightUnit,
  onBack,
  onSavePetWeight
}) => {
  const [combinedInput, setCombinedInput] = useState('');
  const [ownerInput, setOwnerInput] = useState(() =>
    defaultOwnerWeightKg
      ? convertWeightFromKg(defaultOwnerWeightKg, weightUnit).toFixed(1).replace('.', ',')
      : ''
  );

  const calculation = useMemo(() => {
    const combinedRaw = parseDecimal(combinedInput);
    const ownerRaw = parseDecimal(ownerInput);
    if (combinedRaw === null || ownerRaw === null) {
      return { valid: false, petWeightKg: 0, combinedKg: 0, ownerKg: 0, error: null };
    }
    const combinedKg = convertWeightToKg(combinedRaw, weightUnit);
    const ownerKg = convertWeightToKg(ownerRaw, weightUnit);
    const res = calculatePetTareWeight(combinedKg, ownerKg);
    return {
      valid: res.valid,
      petWeightKg: res.petWeightKg,
      combinedKg: Number(combinedKg.toFixed(1)),
      ownerKg: Number(ownerKg.toFixed(1)),
      error: res.error ?? null
    };
  }, [combinedInput, ownerInput, weightUnit]);

  const formattedPetWeight = calculation.valid
    ? formatWeightValue(calculation.petWeightKg, weightUnit, 1).replace('.', ',')
    : '--,-';

  const deltaKg =
    calculation.valid && previousRecord
      ? Number((calculation.petWeightKg - previousRecord.petWeightKg).toFixed(1))
      : null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!calculation.valid) return;

    const record: PetWeightRecord = {
      id: `pet-rec-${Date.now()}`,
      petId: pet.id,
      timestamp: new Date().toISOString(),
      petWeightKg: calculation.petWeightKg,
      combinedWeightKg: calculation.combinedKg,
      ownerWeightKg: calculation.ownerKg,
      source: 'manual'
    };
    onSavePetWeight(record, { alsoSaveOwnerWeight: false });
  };

  return (
    <form
      onSubmit={handleSave}
      data-testid="pet-weigh-view"
      className="min-h-[calc(100vh-2rem)] flex flex-col justify-between py-2 animate-fade-in"
    >
      <div className="space-y-5">
        {/* Header */}
        <div className="space-y-2">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              aria-label="Voltar para Pets"
              data-testid="pet-weigh-back"
              className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl bg-surface border border-border flex items-center justify-center text-text-primary hover:bg-bg-app transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
            >
              <ChevronLeft className="w-5 h-5" strokeWidth={2} />
            </button>
            <h1 className="text-2xl font-bold text-text-primary tracking-tight">
              Pesar {pet.name}
            </h1>
          </div>

          <p className="text-sm font-medium text-text-secondary leading-relaxed">
            Pegue o {pet.name} no colo, suba na balança e anote o peso. Depois
            suba sozinha e o app calcula a diferença.
          </p>
        </div>

        {/* Campo 1 */}
        <div className="space-y-2">
          <label
            htmlFor="pet-weigh-combined"
            className="block text-sm font-semibold text-text-secondary"
          >
            1. Peso com o pet no colo
          </label>
          <div className="min-h-[64px] px-4 rounded-xl bg-surface border border-border flex items-center justify-between gap-2 focus-within:ring-2 focus-within:ring-brand">
            <input
              id="pet-weigh-combined"
              type="text"
              inputMode="decimal"
              placeholder="0,0"
              value={combinedInput}
              onChange={(e) => setCombinedInput(e.target.value)}
              data-testid="pet-weigh-combined-input"
              className="w-full bg-transparent text-[28px] font-bold text-text-primary placeholder:text-text-muted focus:outline-none tabular-nums"
            />
            <span className="text-base font-medium text-text-muted shrink-0">
              {weightUnit}
            </span>
          </div>
        </div>

        {/* Campo 2 */}
        <div className="space-y-2">
          <label
            htmlFor="pet-weigh-owner"
            className="block text-sm font-semibold text-text-secondary"
          >
            2. Seu peso sozinha
          </label>
          <div className="min-h-[64px] px-4 rounded-xl bg-surface border border-border flex items-center justify-between gap-2 focus-within:ring-2 focus-within:ring-brand">
            <input
              id="pet-weigh-owner"
              type="text"
              inputMode="decimal"
              placeholder="0,0"
              value={ownerInput}
              onChange={(e) => setOwnerInput(e.target.value)}
              data-testid="pet-weigh-owner-input"
              className="w-full bg-transparent text-[28px] font-bold text-text-primary placeholder:text-text-muted focus:outline-none tabular-nums"
            />
            <span className="text-base font-medium text-text-muted shrink-0">
              {weightUnit}
            </span>
          </div>
        </div>

        {/* Card de resultado */}
        <section
          aria-live="polite"
          data-testid="pet-weigh-result-card"
          className="p-4 rounded-xl bg-surface border border-border flex items-end justify-between gap-4"
        >
          <div className="space-y-1">
            <p className="text-sm font-medium text-text-muted">
              Peso do {pet.name}
            </p>
            <div className="flex items-baseline gap-1.5">
              <span
                data-testid="pet-weigh-calculated-value"
                className="font-display text-[56px] leading-none font-extrabold text-text-primary tabular-nums"
              >
                {formattedPetWeight}
              </span>
              <span className="font-display text-2xl font-bold text-text-secondary">
                {weightUnit}
              </span>
            </div>
          </div>

          {deltaKg !== null && (
            <div className="text-right pb-1 shrink-0">
              <p
                className={`text-xl font-bold tabular-nums ${
                  deltaKg <= 0 ? 'text-success' : 'text-warning'
                }`}
              >
                {formatWeight(deltaKg, weightUnit, {
                  decimals: 1,
                  signed: true
                }).replace('.', ',')}
              </p>
              <p className="text-xs font-medium text-text-muted">
                desde a última
              </p>
            </div>
          )}
        </section>

        {calculation.error && (
          <p role="alert" className="text-xs font-medium text-warning">
            {calculation.error}
          </p>
        )}
      </div>

      {/* Salvar peso do pet */}
      <div className="pt-6 pb-2">
        <button
          type="submit"
          disabled={!calculation.valid}
          data-testid="pet-weigh-save-button"
          className="w-full min-h-[52px] rounded-xl bg-brand text-on-brand text-base font-semibold hover:opacity-95 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
        >
          Salvar peso do {pet.name}
        </button>
      </div>
    </form>
  );
};
