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
      className="fixed inset-0 z-50 bg-slate-950/80 flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-lg max-h-[90vh] overflow-y-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-t-3xl sm:rounded-3xl p-5 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-500 dark:text-amber-400">
              <PawPrint className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                {pet ? `Editar ${pet.name}` : 'Novo Pet'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Perfil independente de peso e lembretes na agenda
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar cadastro de pet"
            className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {error && (
          <p className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-500 dark:text-rose-300">
            {error}
          </p>
        )}

        {/* Dados Básicos */}
        <div className="space-y-3">
          <div>
            <label
              htmlFor="pet-name-input"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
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
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-sm focus:outline-none focus:border-brand-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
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
                    className={`py-2 px-2 rounded-xl text-xs font-semibold border transition-colors ${
                      species === sp
                        ? 'bg-brand-500/15 border-brand-500/50 text-brand-700 dark:text-brand-300'
                        : 'bg-slate-50 dark:bg-slate-950 border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-400'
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
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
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
                className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white font-mono text-sm focus:outline-none focus:border-brand-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="pet-breed-input"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
              >
                Raça (opcional)
              </label>
              <input
                id="pet-breed-input"
                type="text"
                placeholder="Ex: SRD, Shih-tzu, Siamês..."
                value={breed}
                onChange={(e) => setBreed(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-sm focus:outline-none focus:border-brand-500"
              />
            </div>

            <div>
              <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Ícone
              </span>
              <div className="flex flex-wrap gap-1">
                {PET_EMOJI_OPTIONS.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    aria-label={`Selecionar ícone ${emoji}`}
                    aria-pressed={avatarEmoji === emoji}
                    onClick={() => setAvatarEmoji(emoji)}
                    className={`w-8 h-8 rounded-lg text-base flex items-center justify-center border transition-colors ${
                      avatarEmoji === emoji
                        ? 'bg-brand-500/20 border-brand-500'
                        : 'bg-slate-100 dark:bg-slate-800 border-transparent hover:border-slate-600'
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
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
            >
              Observações (opcional)
            </label>
            <input
              id="pet-notes-input"
              type="text"
              placeholder="Ex: Dieta controlada, controle de vermífugo..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-sm focus:outline-none focus:border-brand-500"
            />
          </div>
        </div>

        {/* Lembretes e Agenda */}
        <div className="p-3.5 rounded-2xl bg-slate-100/80 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Bell className="w-4 h-4 text-brand-500 dark:text-brand-400" />
              <div>
                <p className="text-xs font-bold text-slate-900 dark:text-white">
                  Lembrete de Pesagem & Agenda
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Agende na sua agenda ou receba notificação no app
                </p>
              </div>
            </div>
            <label className="inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                aria-label="Ativar lembrete de pesagem"
                data-testid="pet-reminder-toggle"
                checked={reminderEnabled}
                onChange={(e) => setReminderEnabled(e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-10 h-5 bg-slate-300 dark:bg-slate-700 rounded-full peer peer-checked:bg-brand-500 relative transition-colors after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:w-4 after:h-4 after:rounded-full after:bg-white after:transition-transform peer-checked:after:translate-x-5" />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label
                htmlFor="pet-reminder-frequency"
                className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1"
              >
                Frequência
              </label>
              <select
                id="pet-reminder-frequency"
                value={frequency}
                onChange={(e) => setFrequency(e.target.value as PetReminderFrequency)}
                className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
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
                className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1"
              >
                Horário
              </label>
              <input
                id="pet-reminder-time"
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs text-slate-900 dark:text-white font-mono"
              />
            </div>

            {(frequency === 'weekly' || frequency === 'biweekly') && (
              <div>
                <label
                  htmlFor="pet-reminder-weekday"
                  className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1"
                >
                  Dia da semana
                </label>
                <select
                  id="pet-reminder-weekday"
                  value={dayOfWeek}
                  onChange={(e) => setDayOfWeek(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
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
                  className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1"
                >
                  Dia do mês (1 a 28)
                </label>
                <select
                  id="pet-reminder-monthday"
                  value={dayOfMonth}
                  onChange={(e) => setDayOfMonth(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs text-slate-900 dark:text-white font-mono"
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
                  className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1"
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
                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs text-slate-900 dark:text-white font-mono"
                />
              </div>
            )}

            <div>
              <label
                htmlFor="pet-reminder-note"
                className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1"
              >
                Nota do lembrete (opcional)
              </label>
              <input
                id="pet-reminder-note"
                type="text"
                placeholder="Ex: Antes da ração / vermífugo"
                value={reminderNote}
                onChange={(e) => setReminderNote(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
              />
            </div>
          </div>

          <div className="pt-1 space-y-2">
            <p className="text-[11px] text-slate-600 dark:text-slate-400 flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-brand-500 shrink-0" />
              <span>
                {getReminderFrequencyLabel(draftPet.reminder)} às {draftPet.reminder.time} • Próximo:{' '}
                <strong className="text-slate-800 dark:text-slate-200">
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
                className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 transition-colors"
              >
                <Download className="w-3.5 h-3.5 text-brand-500" />
                Baixar .ics (Agenda)
              </button>

              <a
                href={googleCalendarUrl}
                target="_blank"
                rel="noreferrer"
                data-testid="pet-google-calendar-link"
                className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-brand-500/15 hover:bg-brand-500/25 border border-brand-500/40 text-xs font-semibold text-brand-700 dark:text-brand-300 transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Google Calendar
              </a>
            </div>
          </div>
        </div>

        {/* Ações finais */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          {pet && onDelete ? (
            confirmDelete ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    onDelete(pet.id);
                    onClose();
                  }}
                  className="px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold"
                >
                  Confirmar exclusão
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="px-2.5 py-2 rounded-xl bg-slate-200 dark:bg-slate-800 text-xs text-slate-700 dark:text-slate-300"
                >
                  Cancelar
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-semibold text-rose-500 hover:bg-rose-500/10"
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
              className="px-4 py-2.5 rounded-xl bg-slate-200 hover:bg-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              data-testid="pet-save-btn"
              className="px-5 py-2.5 rounded-xl bg-brand-500 hover:bg-brand-600 text-slate-950 text-xs font-extrabold transition-colors"
            >
              {pet ? 'Salvar alterações' : 'Cadastrar Pet'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
