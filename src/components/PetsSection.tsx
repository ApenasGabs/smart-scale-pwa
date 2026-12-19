import React, { useState } from 'react';
import { PetProfile, PetWeightRecord, WeightUnit } from '../types';
import {
  getDefaultPetEmoji,
  getNextReminderDate,
  getPetWeightDelta,
  getReminderFrequencyLabel,
  PET_SPECIES_LABELS
} from '../services/petStorage';
import {
  buildGoogleCalendarUrl,
  downloadPetReminderIcs
} from '../services/calendarExport';
import { formatWeight } from '../services/units';
import {
  Bell,
  Calendar,
  ChevronDown,
  ChevronUp,
  Download,
  ExternalLink,
  PawPrint,
  Pencil,
  Plus,
  Scale,
  Trash2,
  TrendingDown,
  TrendingUp
} from 'lucide-react';

interface PetsSectionProps {
  pets: PetProfile[];
  petMeasurements: PetWeightRecord[];
  privacyMode: boolean;
  weightUnit: WeightUnit;
  onAddPet: () => void;
  onEditPet: (pet: PetProfile) => void;
  onWeighPet: (petId?: string) => void;
  onDeletePetMeasurement: (recordId: string) => void;
}

const PetMiniSparkline: React.FC<{ records: PetWeightRecord[] }> = ({ records }) => {
  const ordered = [...records].slice(0, 12).reverse();
  if (ordered.length < 2) return null;

  const weights = ordered.map((r) => r.petWeightKg);
  const min = Math.min(...weights);
  const max = Math.max(...weights);
  const span = max - min || 1;

  const width = 260;
  const height = 64;
  const padX = 8;
  const padY = 8;

  const points = ordered
    .map((r, i) => {
      const x = padX + (i / (ordered.length - 1)) * (width - padX * 2);
      const y = height - padY - ((r.petWeightKg - min) / span) * (height - padY * 2);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <div className="w-full overflow-hidden rounded-xl bg-slate-100/80 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 p-2">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-16"
        role="img"
        aria-label="Evolução de peso do pet"
      >
        <polyline
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="text-amber-500 dark:text-amber-400"
          points={points}
        />
      </svg>
    </div>
  );
};

export const PetsSection: React.FC<PetsSectionProps> = ({
  pets,
  petMeasurements,
  privacyMode,
  weightUnit,
  onAddPet,
  onEditPet,
  onWeighPet,
  onDeletePetMeasurement
}) => {
  const [expandedPetId, setExpandedPetId] = useState<string | null>(null);

  return (
    <section
      data-testid="pets-section"
      aria-label="Peso dos Pets"
      className="p-4 sm:p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl space-y-4 shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-500 dark:text-amber-400">
            <PawPrint className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
              Meus Pets
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Pesagem por tara (você + pet, depois só você) e lembretes na agenda
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            data-testid="pets-add-btn"
            onClick={onAddPet}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-800 dark:text-slate-200 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" /> Novo Pet
          </button>

          {pets.length > 0 && (
            <button
              type="button"
              data-testid="pets-weigh-btn"
              onClick={() => onWeighPet(pets[0].id)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold transition-colors"
            >
              <Scale className="w-3.5 h-3.5" /> Pesar Pet
            </button>
          )}
        </div>
      </div>

      {pets.length === 0 ? (
        <div
          data-testid="pets-empty-state"
          className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-dashed border-slate-300 dark:border-slate-700 text-center space-y-3"
        >
          <p className="text-xs text-slate-600 dark:text-slate-400 max-w-md mx-auto">
            Acompanhe o peso do seu cão ou gato usando a sua própria balança. Basta subir segurando
            o pet e depois subir sozinho — o app calcula a diferença e ainda gera lembretes para a
            sua agenda.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={onAddPet}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 text-xs font-bold text-slate-800 dark:text-slate-200"
            >
              <Plus className="w-3.5 h-3.5" /> Cadastrar Pet
            </button>
            <button
              type="button"
              onClick={() => onWeighPet()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold"
            >
              <Scale className="w-3.5 h-3.5" /> Pesar agora
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {pets.map((pet) => {
            const records = petMeasurements.filter((r) => r.petId === pet.id);
            const latest = records[0] ?? null;
            const delta = getPetWeightDelta(records);
            const isExpanded = expandedPetId === pet.id;
            const nextDate = pet.reminder?.enabled
              ? getNextReminderDate(pet.reminder)
              : null;

            return (
              <div
                key={pet.id}
                data-testid={`pet-card-${pet.id}`}
                className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 flex flex-col justify-between gap-3"
              >
                <div className="space-y-2.5">
                  {/* Cabeçalho do Pet */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-10 h-10 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-xl shrink-0">
                        {pet.avatarEmoji || getDefaultPetEmoji(pet.species)}
                      </div>
                      <div className="min-w-0">
                        <h4 className="text-sm font-extrabold text-slate-900 dark:text-white truncate">
                          {pet.name}
                        </h4>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {PET_SPECIES_LABELS[pet.species]}
                          {pet.breed ? ` • ${pet.breed}` : ''}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onEditPet(pet)}
                      aria-label={`Editar ${pet.name}`}
                      className="p-1.5 rounded-xl bg-slate-200/70 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 shrink-0"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Peso Atual + Variação */}
                  <div className="flex items-baseline justify-between gap-2">
                    <div>
                      <p className="text-2xl font-black font-mono text-slate-900 dark:text-white">
                        {latest
                          ? formatWeight(latest.petWeightKg, weightUnit, {
                              decimals: 2,
                              privacyMode
                            })
                          : `--.-- ${weightUnit}`}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {latest
                          ? `Última: ${new Date(latest.timestamp).toLocaleDateString('pt-BR')}`
                          : 'Nenhuma pesagem registrada'}
                      </p>
                    </div>

                    {delta !== null && !privacyMode && (
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-mono font-bold border ${
                          delta > 0
                            ? 'bg-amber-500/10 border-amber-500/30 text-amber-600 dark:text-amber-300'
                            : delta < 0
                              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-600 dark:text-emerald-300'
                              : 'bg-slate-200 dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {delta > 0 ? (
                          <TrendingUp className="w-3 h-3" />
                        ) : delta < 0 ? (
                          <TrendingDown className="w-3 h-3" />
                        ) : null}
                        {formatWeight(delta, weightUnit, { decimals: 2, signed: true })}
                      </span>
                    )}
                  </div>

                  {pet.targetWeightKg !== undefined && (
                    <p className="text-[11px] text-slate-600 dark:text-slate-400">
                      Meta:{' '}
                      <strong className="font-mono text-slate-800 dark:text-slate-200">
                        {formatWeight(pet.targetWeightKg, weightUnit, {
                          decimals: 2,
                          privacyMode
                        })}
                      </strong>
                    </p>
                  )}

                  {/* Lembrete e atalhos de agenda */}
                  <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2">
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="inline-flex items-center gap-1 font-semibold text-slate-700 dark:text-slate-300">
                        <Bell
                          className={`w-3.5 h-3.5 ${
                            nextDate ? 'text-brand-500' : 'text-slate-400'
                          }`}
                        />
                        {nextDate
                          ? `Próx: ${nextDate.toLocaleDateString('pt-BR', {
                              day: '2-digit',
                              month: '2-digit'
                            })} às ${pet.reminder.time}`
                          : 'Lembrete desativado'}
                      </span>
                      <button
                        type="button"
                        onClick={() => onEditPet(pet)}
                        className="text-brand-600 dark:text-brand-400 hover:underline font-semibold"
                      >
                        Configurar
                      </button>
                    </div>

                    {pet.reminder?.enabled && (
                      <p className="text-[10px] text-slate-500 dark:text-slate-400">
                        {getReminderFrequencyLabel(pet.reminder)}
                      </p>
                    )}

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => downloadPetReminderIcs(pet)}
                        title="Baixar evento recorrente (.ics) para sua agenda"
                        className="flex-1 inline-flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-200"
                      >
                        <Download className="w-3 h-3 text-brand-500" /> .ics
                      </button>
                      <a
                        href={buildGoogleCalendarUrl(pet)}
                        target="_blank"
                        rel="noreferrer"
                        title="Adicionar lembrete recorrente no Google Calendar"
                        className="flex-1 inline-flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg bg-brand-500/10 hover:bg-brand-500/20 border border-brand-500/30 text-[11px] font-semibold text-brand-700 dark:text-brand-300"
                      >
                        <Calendar className="w-3 h-3" /> Agenda
                        <ExternalLink className="w-2.5 h-2.5" />
                      </a>
                    </div>
                  </div>
                </div>

                {/* Botões do card */}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onWeighPet(pet.id)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-xs font-bold text-amber-700 dark:text-amber-300 transition-colors"
                  >
                    <Scale className="w-3.5 h-3.5" /> Pesar
                  </button>

                  <button
                    type="button"
                    onClick={() => setExpandedPetId(isExpanded ? null : pet.id)}
                    className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl bg-slate-200/80 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200"
                  >
                    Histórico ({records.length})
                    {isExpanded ? (
                      <ChevronUp className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>

                {/* Histórico Expansível */}
                {isExpanded && (
                  <div
                    data-testid={`pet-history-${pet.id}`}
                    className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2.5"
                  >
                    {!privacyMode && <PetMiniSparkline records={records} />}

                    {records.length === 0 ? (
                      <p className="text-[11px] text-slate-500 text-center py-2">
                        Nenhuma pesagem registrada ainda.
                      </p>
                    ) : (
                      <ul className="space-y-1.5 max-h-52 overflow-y-auto pr-0.5">
                        {records.map((rec, idx) => {
                          const prevRec = records[idx + 1];
                          const rowDelta = prevRec
                            ? Number((rec.petWeightKg - prevRec.petWeightKg).toFixed(2))
                            : null;
                          return (
                          <li
                            key={rec.id}
                            className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 text-xs"
                          >
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <p className="font-mono font-bold text-slate-900 dark:text-white">
                                  {formatWeight(rec.petWeightKg, weightUnit, {
                                    decimals: 2,
                                    privacyMode
                                  })}
                                </p>
                                {rowDelta !== null && !privacyMode && (
                                  <span
                                    className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono font-semibold ${
                                      rowDelta > 0
                                        ? 'bg-amber-500/10 text-amber-600 dark:text-amber-300'
                                        : rowDelta < 0
                                          ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-300'
                                          : 'bg-slate-200 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                                    }`}
                                  >
                                    {formatWeight(rowDelta, weightUnit, {
                                      decimals: 2,
                                      signed: true
                                    })}
                                  </span>
                                )}
                              </div>
                              <p className="text-[10px] text-slate-500 dark:text-slate-400">
                                {new Date(rec.timestamp).toLocaleString('pt-BR', {
                                  day: '2-digit',
                                  month: '2-digit',
                                  hour: '2-digit',
                                  minute: '2-digit'
                                })}
                                {!privacyMode && (
                                  <>
                                    {' '}
                                    • Tara:{' '}
                                    {formatWeight(rec.combinedWeightKg, weightUnit, {
                                      decimals: 1
                                    })}{' '}
                                    −{' '}
                                    {formatWeight(rec.ownerWeightKg, weightUnit, {
                                      decimals: 1
                                    })}
                                  </>
                                )}
                              </p>
                              {rec.notes && (
                                <p className="text-[10px] text-slate-600 dark:text-slate-300 truncate">
                                  {rec.notes}
                                </p>
                              )}
                            </div>

                            <button
                              type="button"
                              onClick={() => onDeletePetMeasurement(rec.id)}
                              aria-label="Excluir pesagem do pet"
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 shrink-0"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
