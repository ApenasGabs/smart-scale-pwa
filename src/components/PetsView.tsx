import React from 'react';
import { PetProfile, PetWeightRecord, WeightUnit } from '../types';
import { PET_SPECIES_LABELS } from '../services/petStorage';
import { formatWeight } from '../services/units';
import { ChevronLeft, PawPrint } from 'lucide-react';

export interface PetsViewProps {
  pets: PetProfile[];
  petMeasurements: PetWeightRecord[];
  privacyMode: boolean;
  weightUnit: WeightUnit;
  onBack: () => void;
  onAddPet: () => void;
  onEditPet: (pet: PetProfile) => void;
  onWeighPet: (petId: string) => void;
}

const get30DayPetDelta = (records: PetWeightRecord[]): number | null => {
  if (records.length < 2) return null;
  const latest = records[0];
  const latestTime = new Date(latest.timestamp).getTime();
  const cutoff = latestTime - 30 * 24 * 60 * 60 * 1000;
  const candidates = records.slice(1).filter((r) => new Date(r.timestamp).getTime() >= cutoff);
  const reference = candidates.length > 0 ? candidates[candidates.length - 1] : records[1];
  return Number((latest.petWeightKg - reference.petWeightKg).toFixed(1));
};

export const PetsView: React.FC<PetsViewProps> = ({
  pets,
  petMeasurements,
  privacyMode,
  weightUnit,
  onBack,
  onAddPet,
  onEditPet,
  onWeighPet
}) => {
  return (
    <div data-testid="pets-view" className="space-y-6 animate-fade-in">
      {/* Cabeçalho */}
      <div className="space-y-2">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            aria-label="Voltar para Perfil"
            data-testid="pets-back-button"
            className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl bg-surface border border-border flex items-center justify-center text-text-primary hover:bg-bg-app transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
          >
            <ChevronLeft className="w-5 h-5" strokeWidth={2} />
          </button>
          <h1 className="text-2xl font-bold text-text-primary tracking-tight">
            Pets
          </h1>
        </div>
        <p className="text-sm font-medium text-text-muted">
          Pesagem de cães e gatos no colo
        </p>
      </div>

      {/* Lista de pets */}
      {pets.length === 0 ? (
        <div
          data-testid="pets-view-empty"
          className="p-6 rounded-xl bg-surface border border-border text-center space-y-2"
        >
          <p className="text-base font-semibold text-text-primary">
            Nenhum pet cadastrado ainda
          </p>
          <p className="text-sm text-text-secondary">
            Cadastre seu cão ou gato para acompanhar o peso usando a sua balança.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {pets.map((pet) => {
            const records = petMeasurements.filter((r) => r.petId === pet.id);
            const latest = records[0] ?? null;
            const delta30d = get30DayPetDelta(records);
            const speciesLabel = PET_SPECIES_LABELS[pet.species] ?? 'Pet';
            const weightLabel = latest
              ? formatWeight(latest.petWeightKg, weightUnit, {
                  decimals: 1,
                  privacyMode
                }).replace('.', ',')
              : 'Sem pesagem';

            return (
              <article
                key={pet.id}
                data-testid={`pets-view-card-${pet.id}`}
                className="p-4 rounded-xl bg-surface border border-border space-y-4"
              >
                <div className="flex items-start gap-3.5">
                  <div
                    aria-hidden="true"
                    className="w-14 h-14 rounded-full bg-brand-tint text-brand flex items-center justify-center shrink-0"
                  >
                    <PawPrint className="w-6 h-6" strokeWidth={2} />
                  </div>

                  <div className="min-w-0 flex-1 space-y-1">
                    <h2 className="text-xl font-bold text-text-primary truncate">
                      {pet.name}
                    </h2>
                    <p className="text-sm font-medium text-text-muted">
                      {speciesLabel} · {weightLabel}
                    </p>
                    {delta30d !== null && !privacyMode && (
                      <p
                        className={`text-sm font-semibold ${
                          delta30d <= 0 ? 'text-success' : 'text-warning'
                        }`}
                      >
                        {formatWeight(delta30d, weightUnit, {
                          decimals: 1,
                          signed: true
                        }).replace('.', ',')}{' '}
                        em 30 dias
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onWeighPet(pet.id)}
                    data-testid={`pets-view-weigh-${pet.id}`}
                    className="flex-1 min-h-[44px] px-3 rounded-xl bg-brand text-on-brand text-sm font-semibold hover:opacity-95 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                  >
                    Pesar {pet.name}
                  </button>
                  <button
                    type="button"
                    onClick={() => onEditPet(pet)}
                    data-testid={`pets-view-reminder-${pet.id}`}
                    className="flex-1 min-h-[44px] px-3 rounded-xl bg-surface border border-border text-text-primary text-sm font-semibold hover:bg-bg-app transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                  >
                    Lembrete de {pet.name}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Adicionar pet */}
      <button
        type="button"
        onClick={onAddPet}
        data-testid="pets-view-add-button"
        className="w-full min-h-[52px] rounded-xl border border-brand bg-transparent text-brand text-base font-semibold hover:bg-brand-tint/40 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
      >
        Adicionar pet
      </button>
    </div>
  );
};
