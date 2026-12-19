import { PetProfile, PetReminderConfig } from '../types';
import { getNextReminderDate, normalizePetReminder } from './petStorage';

const ICS_WEEKDAYS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'] as const;

const pad2 = (n: number): string => String(n).padStart(2, '0');

const formatIcsLocalDateTime = (date: Date): string => {
  return (
    `${date.getFullYear()}${pad2(date.getMonth() + 1)}${pad2(date.getDate())}` +
    `T${pad2(date.getHours())}${pad2(date.getMinutes())}${pad2(date.getSeconds())}`
  );
};

const formatIcsUtcTimestamp = (date: Date): string => {
  return (
    `${date.getUTCFullYear()}${pad2(date.getUTCMonth() + 1)}${pad2(date.getUTCDate())}` +
    `T${pad2(date.getUTCHours())}${pad2(date.getUTCMinutes())}${pad2(date.getUTCSeconds())}Z`
  );
};

const escapeIcsText = (value: string): string => {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
};

export const buildPetReminderRRule = (reminder: PetReminderConfig): string => {
  const normalized = normalizePetReminder(reminder);
  switch (normalized.frequency) {
    case 'weekly': {
      const dayCode = ICS_WEEKDAYS[normalized.dayOfWeek ?? 6];
      return `FREQ=WEEKLY;BYDAY=${dayCode}`;
    }
    case 'biweekly': {
      const dayCode = ICS_WEEKDAYS[normalized.dayOfWeek ?? 6];
      return `FREQ=WEEKLY;INTERVAL=2;BYDAY=${dayCode}`;
    }
    case 'monthly': {
      const dayOfMonth = normalized.dayOfMonth ?? 1;
      return `FREQ=MONTHLY;BYMONTHDAY=${dayOfMonth}`;
    }
    case 'custom':
    default: {
      const interval = Math.max(1, normalized.intervalDays ?? 14);
      return `FREQ=DAILY;INTERVAL=${interval}`;
    }
  }
};

export const buildPetReminderEventText = (
  pet: PetProfile
): { summary: string; description: string } => {
  const summary = `Pesar ${pet.name} (SmartScale)`;
  const lines = [
    `Lembrete recorrente do SmartScale para acompanhar o peso de ${pet.name}.`,
    'Passo 1: Suba na balança segurando o pet.',
    'Passo 2: Coloque o pet no chão e suba sozinho para calcular o peso por tara.'
  ];
  if (pet.targetWeightKg) {
    lines.push(`Meta de peso configurada: ${pet.targetWeightKg.toFixed(2)} kg.`);
  }
  if (pet.reminder.note) {
    lines.push(`Observação: ${pet.reminder.note}`);
  }
  return {
    summary,
    description: lines.join('\n')
  };
};

export const buildPetReminderIcs = (
  pet: PetProfile,
  referenceDate: Date = new Date()
): string => {
  const startDate = getNextReminderDate(pet.reminder, referenceDate);
  const endDate = new Date(startDate.getTime() + 15 * 60 * 1000);
  const rrule = buildPetReminderRRule(pet.reminder);
  const { summary, description } = buildPetReminderEventText(pet);
  const uid = `smartscale-pet-${pet.id}@scale.apenasgabs.dev`;

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//SmartScale PWA//Pet Weigh-In Reminder//PT-BR',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${formatIcsUtcTimestamp(referenceDate)}`,
    `DTSTART:${formatIcsLocalDateTime(startDate)}`,
    `DTEND:${formatIcsLocalDateTime(endDate)}`,
    `RRULE:${rrule}`,
    `SUMMARY:${escapeIcsText(summary)}`,
    `DESCRIPTION:${escapeIcsText(description)}`,
    'BEGIN:VALARM',
    'TRIGGER:-PT15M',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeIcsText(summary)}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR'
  ];

  return `${lines.join('\r\n')}\r\n`;
};

export const buildGoogleCalendarUrl = (
  pet: PetProfile,
  referenceDate: Date = new Date()
): string => {
  const startDate = getNextReminderDate(pet.reminder, referenceDate);
  const endDate = new Date(startDate.getTime() + 15 * 60 * 1000);
  const rrule = buildPetReminderRRule(pet.reminder);
  const { summary, description } = buildPetReminderEventText(pet);

  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: summary,
    details: description,
    dates: `${formatIcsLocalDateTime(startDate)}/${formatIcsLocalDateTime(endDate)}`,
    recur: `RRULE:${rrule}`
  });

  return `https://calendar.google.com/calendar/render?${params.toString()}`;
};

export const slugifyPetName = (name: string): string => {
  const slug = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug || 'pet';
};

export const downloadPetReminderIcs = (
  pet: PetProfile,
  referenceDate: Date = new Date()
): void => {
  const icsContent = buildPetReminderIcs(pet, referenceDate);
  const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `lembrete-pesagem-${slugifyPetName(pet.name)}.ics`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
};
