import {
  PetProfile,
  PetReminderConfig,
  PetReminderFrequency,
  PetSpecies,
  PetWeightRecord
} from '../types';

const PET_STORAGE_KEYS = {
  PETS: 'smart_scale_pets',
  PET_MEASUREMENTS: 'smart_scale_pet_measurements'
};

const MAX_PET_MEASUREMENTS = 2000;
const MIN_PET_WEIGHT_KG = 0.05;
const MAX_PET_WEIGHT_KG = 150;

export const DEFAULT_PET_REMINDER: PetReminderConfig = {
  enabled: false,
  frequency: 'monthly',
  intervalDays: 14,
  dayOfWeek: 6, // Sábado
  dayOfMonth: 1,
  time: '09:00',
  note: ''
};

export const PET_SPECIES_LABELS: Record<PetSpecies, string> = {
  dog: 'Cão',
  cat: 'Gato',
  other: 'Outro'
};

export const WEEKDAY_LABELS = [
  'Domingo',
  'Segunda',
  'Terça',
  'Quarta',
  'Quinta',
  'Sexta',
  'Sábado'
] as const;

export const getDefaultPetEmoji = (species: PetSpecies): string => {
  switch (species) {
    case 'dog':
      return '🐶';
    case 'cat':
      return '🐱';
    default:
      return '🐾';
  }
};

export interface PetTareCalculation {
  valid: boolean;
  petWeightKg: number;
  error?: string;
}

export const calculatePetTareWeight = (
  combinedWeightKg: number,
  ownerWeightKg: number
): PetTareCalculation => {
  if (!Number.isFinite(combinedWeightKg) || combinedWeightKg <= 0) {
    return {
      valid: false,
      petWeightKg: 0,
      error: 'Informe um peso válido para você segurando o pet.'
    };
  }

  if (!Number.isFinite(ownerWeightKg) || ownerWeightKg <= 0) {
    return {
      valid: false,
      petWeightKg: 0,
      error: 'Informe um peso válido para você sozinho na balança.'
    };
  }

  const diff = Number((combinedWeightKg - ownerWeightKg).toFixed(2));
  if (diff <= 0) {
    return {
      valid: false,
      petWeightKg: 0,
      error:
        'O peso segurando o pet precisa ser maior que o seu peso sozinho. Repita uma das etapas.'
    };
  }

  if (diff < MIN_PET_WEIGHT_KG) {
    return {
      valid: false,
      petWeightKg: diff,
      error: `A diferença calculada (${diff.toFixed(2)} kg) é muito baixa. Verifique as medições.`
    };
  }

  if (diff > MAX_PET_WEIGHT_KG) {
    return {
      valid: false,
      petWeightKg: diff,
      error: `O peso calculado (${diff.toFixed(2)} kg) excede o limite suportado de ${MAX_PET_WEIGHT_KG} kg.`
    };
  }

  return {
    valid: true,
    petWeightKg: diff
  };
};

const parseTimeHHMM = (value: string): { hour: number; minute: number } => {
  const match = /^(\d{1,2}):(\d{2})$/.exec((value || '').trim());
  if (!match) return { hour: 9, minute: 0 };
  const hour = Math.min(23, Math.max(0, Number.parseInt(match[1], 10)));
  const minute = Math.min(59, Math.max(0, Number.parseInt(match[2], 10)));
  return { hour, minute };
};

export const normalizePetReminder = (
  raw?: Partial<PetReminderConfig>
): PetReminderConfig => {
  const freq: PetReminderFrequency =
    raw?.frequency === 'weekly' ||
    raw?.frequency === 'biweekly' ||
    raw?.frequency === 'monthly' ||
    raw?.frequency === 'custom'
      ? raw.frequency
      : DEFAULT_PET_REMINDER.frequency;

  const intervalDays =
    typeof raw?.intervalDays === 'number' && Number.isFinite(raw.intervalDays)
      ? Math.min(365, Math.max(1, Math.round(raw.intervalDays)))
      : DEFAULT_PET_REMINDER.intervalDays;

  const dayOfWeek =
    typeof raw?.dayOfWeek === 'number' && Number.isFinite(raw.dayOfWeek)
      ? Math.min(6, Math.max(0, Math.round(raw.dayOfWeek)))
      : DEFAULT_PET_REMINDER.dayOfWeek;

  const dayOfMonth =
    typeof raw?.dayOfMonth === 'number' && Number.isFinite(raw.dayOfMonth)
      ? Math.min(28, Math.max(1, Math.round(raw.dayOfMonth)))
      : DEFAULT_PET_REMINDER.dayOfMonth;

  const time =
    typeof raw?.time === 'string' && /^\d{1,2}:\d{2}$/.test(raw.time.trim())
      ? raw.time.trim().padStart(5, '0')
      : DEFAULT_PET_REMINDER.time;

  return {
    enabled: Boolean(raw?.enabled),
    frequency: freq,
    intervalDays,
    dayOfWeek,
    dayOfMonth,
    time,
    note: typeof raw?.note === 'string' ? raw.note.trim() : ''
  };
};

export const getNextReminderDate = (
  reminder: PetReminderConfig,
  referenceDate: Date = new Date()
): Date => {
  const normalized = normalizePetReminder(reminder);
  const { hour, minute } = parseTimeHHMM(normalized.time);

  const candidate = new Date(referenceDate.getTime());
  candidate.setSeconds(0, 0);
  candidate.setHours(hour, minute, 0, 0);

  if (normalized.frequency === 'weekly' || normalized.frequency === 'biweekly') {
    const targetDay = normalized.dayOfWeek ?? 6;
    const currentDay = candidate.getDay();
    let daysAhead = (targetDay - currentDay + 7) % 7;
    if (daysAhead === 0 && candidate.getTime() <= referenceDate.getTime()) {
      daysAhead = normalized.frequency === 'biweekly' ? 14 : 7;
    }
    candidate.setDate(candidate.getDate() + daysAhead);
    return candidate;
  }

  if (normalized.frequency === 'monthly') {
    const targetDayOfMonth = normalized.dayOfMonth ?? 1;
    candidate.setDate(targetDayOfMonth);
    if (candidate.getTime() <= referenceDate.getTime()) {
      candidate.setMonth(candidate.getMonth() + 1, targetDayOfMonth);
    }
    return candidate;
  }

  // custom interval in days
  if (candidate.getTime() <= referenceDate.getTime()) {
    candidate.setDate(candidate.getDate() + 1);
  }
  return candidate;
};

export const getReminderFrequencyLabel = (reminder: PetReminderConfig): string => {
  const normalized = normalizePetReminder(reminder);
  switch (normalized.frequency) {
    case 'weekly':
      return `Toda semana (${WEEKDAY_LABELS[normalized.dayOfWeek ?? 6]})`;
    case 'biweekly':
      return `A cada 15 dias (${WEEKDAY_LABELS[normalized.dayOfWeek ?? 6]})`;
    case 'monthly':
      return `Todo mês (dia ${normalized.dayOfMonth ?? 1})`;
    case 'custom': {
      const days = normalized.intervalDays ?? 14;
      return days === 1 ? 'Todos os dias' : `A cada ${days} dias`;
    }
  }
};

export const getPetWeightDelta = (records: PetWeightRecord[]): number | null => {
  if (records.length < 2) return null;
  return Number((records[0].petWeightKg - records[1].petWeightKg).toFixed(2));
};

const normalizePetProfile = (raw: unknown): PetProfile | null => {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Partial<PetProfile>;
  if (!obj.id || !obj.name) return null;

  const species: PetSpecies =
    obj.species === 'dog' || obj.species === 'cat' || obj.species === 'other'
      ? obj.species
      : 'dog';

  return {
    id: String(obj.id),
    name: String(obj.name).trim(),
    species,
    breed: obj.breed ? String(obj.breed).trim() : undefined,
    birthDate: obj.birthDate ? String(obj.birthDate) : undefined,
    targetWeightKg:
      typeof obj.targetWeightKg === 'number' &&
      Number.isFinite(obj.targetWeightKg) &&
      obj.targetWeightKg > 0
        ? Number(obj.targetWeightKg.toFixed(2))
        : undefined,
    avatarEmoji: obj.avatarEmoji || getDefaultPetEmoji(species),
    notes: obj.notes ? String(obj.notes).trim() : undefined,
    reminder: normalizePetReminder(obj.reminder),
    createdAt: obj.createdAt || new Date().toISOString()
  };
};

export const PetStorageService = {
  getPets(): PetProfile[] {
    try {
      const raw = localStorage.getItem(PET_STORAGE_KEYS.PETS);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed
        .map(normalizePetProfile)
        .filter((item): item is PetProfile => item !== null);
    } catch {
      return [];
    }
  },

  savePet(pet: PetProfile): PetProfile[] {
    const normalized = normalizePetProfile(pet);
    if (!normalized) return this.getPets();

    const pets = this.getPets();
    const index = pets.findIndex((p) => p.id === normalized.id);
    if (index >= 0) {
      pets[index] = normalized;
    } else {
      pets.push(normalized);
    }
    localStorage.setItem(PET_STORAGE_KEYS.PETS, JSON.stringify(pets));
    return pets;
  },

  deletePet(petId: string): PetProfile[] {
    const remainingPets = this.getPets().filter((p) => p.id !== petId);
    localStorage.setItem(PET_STORAGE_KEYS.PETS, JSON.stringify(remainingPets));

    const remainingMeasurements = this.getPetMeasurements().filter(
      (m) => m.petId !== petId
    );
    localStorage.setItem(
      PET_STORAGE_KEYS.PET_MEASUREMENTS,
      JSON.stringify(remainingMeasurements)
    );
    return remainingPets;
  },

  getPetMeasurements(petId?: string): PetWeightRecord[] {
    try {
      const raw = localStorage.getItem(PET_STORAGE_KEYS.PET_MEASUREMENTS);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      const valid = parsed.filter(
        (item): item is PetWeightRecord =>
          Boolean(
            item &&
              typeof item === 'object' &&
              typeof item.id === 'string' &&
              typeof item.petId === 'string' &&
              typeof item.petWeightKg === 'number' &&
              Number.isFinite(item.petWeightKg)
          )
      );
      const filtered = petId ? valid.filter((r) => r.petId === petId) : valid;
      return filtered.sort(
        (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
      );
    } catch {
      return [];
    }
  },

  savePetMeasurement(record: PetWeightRecord): PetWeightRecord[] {
    const all = this.getPetMeasurements();
    const next = [record, ...all.filter((r) => r.id !== record.id)].slice(
      0,
      MAX_PET_MEASUREMENTS
    );
    localStorage.setItem(PET_STORAGE_KEYS.PET_MEASUREMENTS, JSON.stringify(next));
    return next.filter((r) => r.petId === record.petId);
  },

  deletePetMeasurement(recordId: string): void {
    const remaining = this.getPetMeasurements().filter((r) => r.id !== recordId);
    localStorage.setItem(
      PET_STORAGE_KEYS.PET_MEASUREMENTS,
      JSON.stringify(remaining)
    );
  },

  getLatestPetMeasurement(petId: string): PetWeightRecord | null {
    return this.getPetMeasurements(petId)[0] ?? null;
  }
};
