import React, { useEffect, useState } from 'react';
import {
  PetProfile,
  PetReminderFrequency,
  PetSpecies,
  WeightUnit
} from '../types';
import {
  DEFAULT_PET_REMINDER,
  getDefaultPetEmoji,
  getNextReminderDate,
  getReminderFrequencyLabel,
  PET_SPECIES_LABELS,
  WEEKDAY_LABELS
} from '../services/petStorage';
import {
  buildGoogleCalendarUrl,
  downloadPetReminderIcs
} from '../services/calendarExport';
import { convertWeightFromKg, convertWeightToKg } from '../services/units';
import {
  Bell,
  Calendar,
  Download,
  ExternalLink,
  PawPrint,
  Trash2,
  X
} from 'lucide-react';

interface PetProfileModalProps {
  isOpen: boolean;
  pet?: PetProfile | null;
  weightUnit?: WeightUnit;
  onClose: () => void;
  onSave: (pet: PetProfile) => void;
  onDelete?: (petId: string) => void;
}

const PET_EMOJI_OPTIONS = ['🐶', '🐕', '🐩', '🐱', '🐈', '🐰', '🐦', '🐾'];

export const PetProfileModal: React.FC<PetProfileModalProps> = ({
  isOpen,
  pet,
  weightUnit = 'kg',
  onClose,
  onSave,
  onDelete
}) => {
  const [name, setName] = useState('');
  const [species, setSpecies] = useState<PetSpecies>('dog');
  const [breed, setBreed] = useState('');
  const [targetWeightInput, setTargetWeightInput] = useState('');
  const [avatarEmoji, setAvatarEmoji] = useState('🐶');
  const [notes, setNotes] = useState('');

  const [reminderEnabled, setReminderEnabled] = useState(false);
  const [frequency, setFrequency] = useState<PetReminderFrequency>('monthly');
  const [intervalDays, setIntervalDays] = useState('14');
  const [dayOfWeek, setDayOfWeek] = useState(6);
  const [dayOfMonth, setDayOfMonth] = useState(1);
  const [time, setTime] = useState('09:00');
  const [reminderNote, setReminderNote] = useState('');

  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    setConfirmDelete(false);
    if (pet) {
      setName(pet.name);
      setSpecies(pet.species);
      setBreed(pet.breed ?? '');
      setTargetWeightInput(
        pet.targetWeightKg !== undefined
          ? convertWeightFromKg(pet.targetWeightKg, weightUnit).toFixed(2)
          : ''
      );
      setAvatarEmoji(pet.avatarEmoji || getDefaultPetEmoji(pet.species));
      setNotes(pet.notes ?? '');

      const rem = pet.reminder ?? DEFAULT_PET_REMINDER;
      setReminderEnabled(Boolean(rem.enabled));
      setFrequency(rem.frequency);
      setIntervalDays(String(rem.intervalDays ?? 14));
      setDayOfWeek(rem.dayOfWeek ?? 6);
      setDayOfMonth(rem.dayOfMonth ?? 1);
      setTime(rem.time || '09:00');
      setReminderNote(rem.note ?? '');
    } else {
      setName('');
      setSpecies('dog');
      setBreed('');
      setTargetWeightInput('');
      setAvatarEmoji('🐶');
      setNotes('');

      setReminderEnabled(true);
      setFrequency('monthly');
      setIntervalDays('14');
      setDayOfWeek(6);
      setDayOfMonth(1);
      setTime('09:00');
      setReminderNote('');
    }
  }, [isOpen, pet, weightUnit]);

  if (!isOpen) return null;

  const buildDraftPet = (): PetProfile => {
    const parsedTarget = targetWeightInput.trim()
      ? Number(targetWeightInput.replace(',', '.'))
      : undefined;
    const targetWeightKg =
      parsedTarget !== undefined && Number.isFinite(parsedTarget) && parsedTarget > 0
        ? Number(convertWeightToKg(parsedTarget, weightUnit).toFixed(2))
        : undefined;

    const parsedInterval = Number.parseInt(intervalDays, 10);

    return {
      id: pet?.id ?? `pet-${Date.now()}`,
      name: name.trim() || 'Meu Pet',
      species,
      breed: breed.trim() || undefined,
      targetWeightKg,
      avatarEmoji,
      notes: notes.trim() || undefined,
      reminder: {
        enabled: reminderEnabled,
        frequency,
        intervalDays:
          Number.isFinite(parsedInterval) && parsedInterval >= 1
            ? Math.min(365, parsedInterval)
            : 14,
        dayOfWeek,
        dayOfMonth,
        time: time || '09:00',
        note: reminderNote.trim() || undefined
      },
      createdAt: pet?.createdAt ?? new Date().toISOString()
    };
  };

  const draftPet = buildDraftPet();
  const nextReminder = getNextReminderDate(draftPet.reminder);
  const googleCalendarUrl = buildGoogleCalendarUrl(draftPet);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Informe o nome do pet.');
      return;
    }

    if (targetWeightInput.trim()) {
      const parsed = Number(targetWeightInput.replace(',', '.'));
      const convertedKg = convertWeightToKg(parsed, weightUnit);
      if (!Number.isFinite(parsed) || !Number.isFinite(convertedKg) || convertedKg <= 0 || convertedKg > 150) {
        setError('Informe uma meta de peso válida (até 150 kg) ou deixe em branco.');
        return;
      }
    }

    setError(null);
    onSave(draftPet);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={pet ? `Editar pet ${pet.name}` : 'Cadastrar novo pet'}
      data-testid="pet-profile-modal"
      className="fixed inset-0 z-50 bg-scrim/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-lg max-h-[90dvh] flex flex-col overflow-hidden bg-surface border border-border rounded-3xl shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          data-testid="pet-profile-modal-header"
          className="shrink-0 flex items-center justify-between gap-2 px-5 pt-4 pb-3 border-b border-border"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 rounded-xl bg-warning-tint border border-warning/30 text-warning shrink-0">
              <PawPrint className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-text-primary truncate">
                {pet ? `Editar ${pet.name}` : 'Cadastrar Pet'}
              </h2>
              <p className="text-xs text-text-muted truncate">
                Perfil independente de peso e lembretes na agenda
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar cadastro de pet"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-bg-app border border-border text-text-muted hover:text-text-primary transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
          <div className="flex-1 min-h-0 overflow-y-auto px-5 py-4 space-y-4">
            {error && (
              <p className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-600 dark:text-rose-400">
                {error}
              </p>
            )}

            {/* Dados Básicos */}
            <div className="space-y-3">
              <div>
                <label
                  htmlFor="pet-name-input"
                  className="block text-xs font-semibold text-text-secondary mb-1"
                >
                  Nome do Pet *
                </label>
                <input
                  id="pet-name-input"
                  type="text"
                  required
                  placeholder="Ex: Thor, Luna, Pipoca..."
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-bg-app border border-border text-text-primary placeholder:text-text-muted text-sm focus:outline-none focus:border-brand transition-colors"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <span className="block text-xs font-semibold text-text-secondary mb-1">
                    Espécie
                  </span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['dog', 'cat', 'other'] as PetSpecies[]).map((sp) => (
                      <button
                        key={sp}
                        type="button"
                        aria-pressed={species === sp}
                        onClick={() => {
                          setSpecies(sp);
                          if (!pet) setAvatarEmoji(getDefaultPetEmoji(sp));
                        }}
                        className={`min-h-[44px] py-2 px-2 rounded-xl text-xs font-semibold border transition-colors ${
                          species === sp
                            ? 'bg-brand border-brand text-on-brand'
                            : 'bg-bg-app border-border text-text-secondary hover:border-text-muted'
                        }`}
                      >
                        {PET_SPECIES_LABELS[sp]}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="pet-target-weight"
                    className="block text-xs font-semibold text-text-secondary mb-1"
                  >
                    Peso ideal ({weightUnit}, opcional)
                  </label>
                  <input
                    id="pet-target-weight"
                    type="number"
                    step="0.01"
                    min="0.01"
                    max={Math.ceil(convertWeightFromKg(150, weightUnit))}
                    placeholder="Ex: 8.50"
                    value={targetWeightInput}
                    onChange={(e) => setTargetWeightInput(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-bg-app border border-border text-text-primary placeholder:text-text-muted font-mono text-sm focus:outline-none focus:border-brand transition-colors"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="pet-breed-input"
                    className="block text-xs font-semibold text-text-secondary mb-1"
                  >
                    Raça (opcional)
                  </label>
                  <input
                    id="pet-breed-input"
                    type="text"
                    placeholder="Ex: SRD, Shih-tzu, Siamês..."
                    value={breed}
                    onChange={(e) => setBreed(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-bg-app border border-border text-text-primary placeholder:text-text-muted text-sm focus:outline-none focus:border-brand transition-colors"
                  />
                </div>

                <div>
                  <span className="block text-xs font-semibold text-text-secondary mb-1">
                    Ícone
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {PET_EMOJI_OPTIONS.map((emoji) => (
                      <button
                        key={emoji}
                        type="button"
                        aria-label={`Selecionar ícone ${emoji}`}
                        aria-pressed={avatarEmoji === emoji}
                        onClick={() => setAvatarEmoji(emoji)}
                        className={`min-w-[44px] min-h-[44px] w-11 h-11 rounded-xl text-base flex items-center justify-center border transition-colors ${
                          avatarEmoji === emoji
                            ? 'bg-brand-tint border-brand'
                            : 'bg-bg-app border-border hover:border-text-muted'
                        }`}
                      >
                        {emoji}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <label
                  htmlFor="pet-notes-input"
                  className="block text-xs font-semibold text-text-secondary mb-1"
                >
                  Observações (opcional)
                </label>
                <input
                  id="pet-notes-input"
                  type="text"
                  placeholder="Ex: Dieta controlada, controle de vermífugo..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-bg-app border border-border text-text-primary placeholder:text-text-muted text-sm focus:outline-none focus:border-brand transition-colors"
                />
              </div>
            </div>

            {/* Lembretes e Agenda */}
            <div className="p-3.5 rounded-2xl bg-bg-app border border-border space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Bell className="w-4 h-4 text-brand shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-text-primary">
                      Lembrete de Pesagem & Agenda
                    </p>
                    <p className="text-[11px] text-text-muted">
                      Agende na sua agenda ou receba notificação no app
                    </p>
                  </div>
                </div>
                <label className="min-w-[44px] min-h-[44px] inline-flex items-center justify-end cursor-pointer shrink-0">
                  <input
                    type="checkbox"
                    aria-label="Ativar lembrete de pesagem"
                    data-testid="pet-reminder-toggle"
                    checked={reminderEnabled}
                    onChange={(e) => setReminderEnabled(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-10 h-5 bg-border rounded-full peer peer-checked:bg-brand relative transition-colors after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:w-4 after:h-4 after:rounded-full after:bg-surface after:transition-transform peer-checked:after:translate-x-5" />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label
                    htmlFor="pet-reminder-frequency"
                    className="block text-[11px] font-semibold text-text-secondary mb-1"
                  >
                    Frequência
                  </label>
                  <select
                    id="pet-reminder-frequency"
                    value={frequency}
                    onChange={(e) => setFrequency(e.target.value as PetReminderFrequency)}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-surface border border-border text-xs text-text-primary focus:outline-none focus:border-brand transition-colors"
                  >
                    <option value="weekly">Semanal</option>
                    <option value="biweekly">A cada 15 dias</option>
                    <option value="monthly">Mensal</option>
                    <option value="custom">Personalizado (dias)</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="pet-reminder-time"
                    className="block text-[11px] font-semibold text-text-secondary mb-1"
                  >
                    Horário
                  </label>
                  <input
                    id="pet-reminder-time"
                    type="time"
                    value={time}
                    onChange={(e) => setTime(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-surface border border-border text-xs text-text-primary font-mono focus:outline-none focus:border-brand transition-colors [color-scheme:light] dark:[color-scheme:dark]"
                  />
                </div>

                {(frequency === 'weekly' || frequency === 'biweekly') && (
                  <div>
                    <label
                      htmlFor="pet-reminder-weekday"
                      className="block text-[11px] font-semibold text-text-secondary mb-1"
                    >
                      Dia da semana
                    </label>
                    <select
                      id="pet-reminder-weekday"
                      value={dayOfWeek}
                      onChange={(e) => setDayOfWeek(Number(e.target.value))}
                      className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-surface border border-border text-xs text-text-primary focus:outline-none focus:border-brand transition-colors"
                    >
                      {WEEKDAY_LABELS.map((label, idx) => (
                        <option key={label} value={idx}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {frequency === 'monthly' && (
                  <div>
                    <label
                      htmlFor="pet-reminder-monthday"
                      className="block text-[11px] font-semibold text-text-secondary mb-1"
                    >
                      Dia do mês (1 a 28)
                    </label>
                    <select
                      id="pet-reminder-monthday"
                      value={dayOfMonth}
                      onChange={(e) => setDayOfMonth(Number(e.target.value))}
                      className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-surface border border-border text-xs text-text-primary font-mono focus:outline-none focus:border-brand transition-colors"
                    >
                      {Array.from({ length: 28 }, (_, i) => i + 1).map((day) => (
                        <option key={day} value={day}>
                          Dia {day}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {frequency === 'custom' && (
                  <div>
                    <label
                      htmlFor="pet-reminder-interval"
                      className="block text-[11px] font-semibold text-text-secondary mb-1"
                    >
                      A cada quantos dias?
                    </label>
                    <input
                      id="pet-reminder-interval"
                      type="number"
                      min={1}
                      max={365}
                      value={intervalDays}
                      onChange={(e) => setIntervalDays(e.target.value)}
                      className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-surface border border-border text-xs text-text-primary font-mono focus:outline-none focus:border-brand transition-colors"
                    />
                  </div>
                )}

                <div>
                  <label
                    htmlFor="pet-reminder-note"
                    className="block text-[11px] font-semibold text-text-secondary mb-1"
                  >
                    Nota do lembrete (opcional)
                  </label>
                  <input
                    id="pet-reminder-note"
                    type="text"
                    placeholder="Ex: Antes da ração / vermífugo"
                    value={reminderNote}
                    onChange={(e) => setReminderNote(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-surface border border-border text-xs text-text-primary placeholder:text-text-muted focus:outline-none focus:border-brand transition-colors"
                  />
                </div>
              </div>

              <div className="pt-1 space-y-2">
                <p className="text-[11px] text-text-muted flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-brand shrink-0" />
                  <span>
                    {getReminderFrequencyLabel(draftPet.reminder)} às {draftPet.reminder.time} • Próximo:{' '}
                    <strong className="text-text-primary">
                      {nextReminder.toLocaleDateString('pt-BR', {
                        weekday: 'short',
                        day: '2-digit',
                        month: '2-digit'
                      })}
                    </strong>
                  </span>
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    data-testid="pet-export-ics-btn"
                    onClick={() => downloadPetReminderIcs(draftPet)}
                    className="min-h-[44px] inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-surface hover:bg-border/30 border border-border text-xs font-semibold text-text-primary transition-colors"
                  >
                    <Download className="w-3.5 h-3.5 text-brand" />
                    Baixar .ics (Agenda)
                  </button>

                  <a
                    href={googleCalendarUrl}
                    target="_blank"
                    rel="noreferrer"
                    data-testid="pet-google-calendar-link"
                    className="min-h-[44px] inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-brand-tint hover:opacity-90 border border-brand/40 text-xs font-semibold text-brand transition-opacity"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    Google Calendar
                  </a>
                </div>
              </div>
            </div>
          </div>

          {/* Ações finais */}
          <div
            data-testid="pet-profile-modal-footer"
            className="shrink-0 flex flex-wrap items-center justify-between gap-2 px-5 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] border-t border-border bg-surface"
          >
            {pet && onDelete ? (
              confirmDelete ? (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      onDelete(pet.id);
                      onClose();
                    }}
                    className="min-h-[44px] px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold transition-colors"
                  >
                    Confirmar exclusão
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="min-h-[44px] px-3 py-2 rounded-xl bg-bg-app border border-border text-xs text-text-secondary hover:text-text-primary transition-colors"
                  >
                    Cancelar
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="min-h-[44px] inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Excluir
                </button>
              )
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2 ml-auto">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-bg-app border border-border hover:bg-border/40 text-text-primary text-xs font-bold transition-colors"
              >
                Cancelar
              </button>
              <button
                type="submit"
                data-testid="pet-save-btn"
                className="min-h-[44px] px-5 py-2 rounded-xl bg-brand hover:opacity-90 text-on-brand text-xs font-extrabold transition-opacity"
              >
                {pet ? 'Salvar alterações' : 'Salvar Pet'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
