import { describe, it, expect } from 'vitest';
import {
  buildGoogleCalendarUrl,
  buildPetReminderIcs,
  buildPetReminderRRule,
  slugifyPetName
} from '../calendarExport';
import { PetProfile } from '../../types';

const samplePet: PetProfile = {
  id: 'pet-luna',
  name: 'Luna, a Gata',
  species: 'cat',
  targetWeightKg: 4.2,
  reminder: {
    enabled: true,
    frequency: 'biweekly',
    dayOfWeek: 6,
    time: '09:00',
    note: 'Pesar antes da ração; checar vermífugo'
  },
  createdAt: '2026-12-01T10:00:00.000Z'
};

describe('calendarExport service', () => {
  it('gera RRULE correta para cada tipo de recorrência', () => {
    expect(
      buildPetReminderRRule({ enabled: true, frequency: 'weekly', dayOfWeek: 1, time: '08:00' })
    ).toBe('FREQ=WEEKLY;BYDAY=MO');

    expect(
      buildPetReminderRRule({ enabled: true, frequency: 'biweekly', dayOfWeek: 6, time: '09:00' })
    ).toBe('FREQ=WEEKLY;INTERVAL=2;BYDAY=SA');

    expect(
      buildPetReminderRRule({ enabled: true, frequency: 'monthly', dayOfMonth: 15, time: '10:00' })
    ).toBe('FREQ=MONTHLY;BYMONTHDAY=15');

    expect(
      buildPetReminderRRule({ enabled: true, frequency: 'custom', intervalDays: 10, time: '09:00' })
    ).toBe('FREQ=DAILY;INTERVAL=10');
  });

  it('gera arquivo .ics válido (RFC 5545) com RRULE, VALARM e escape de caracteres', () => {
    const ref = new Date(2026, 11, 16, 8, 0, 0);
    const ics = buildPetReminderIcs(samplePet, ref);

    expect(ics).toContain('BEGIN:VCALENDAR\r\n');
    expect(ics).toContain('VERSION:2.0\r\n');
    expect(ics).toContain('BEGIN:VEVENT\r\n');
    expect(ics).toContain('UID:smartscale-pet-pet-luna@scale.apenasgabs.dev\r\n');
    expect(ics).toContain('RRULE:FREQ=WEEKLY;INTERVAL=2;BYDAY=SA\r\n');
    expect(ics).toContain('SUMMARY:Pesar Luna\\, a Gata (SmartScale)\r\n');
    expect(ics).toContain('Pesar antes da ração\\; checar vermífugo');
    expect(ics).toContain('BEGIN:VALARM\r\n');
    expect(ics).toContain('TRIGGER:-PT15M\r\n');
    expect(ics).toContain('END:VCALENDAR\r\n');
  });

  it('gera URL válida do Google Calendar com recorrência', () => {
    const ref = new Date(2026, 11, 16, 8, 0, 0);
    const url = buildGoogleCalendarUrl(samplePet, ref);

    expect(url).toContain('https://calendar.google.com/calendar/render?');
    expect(url).toContain('action=TEMPLATE');
    expect(url).toContain('recur=RRULE%3AFREQ%3DWEEKLY%3BINTERVAL%3D2%3BBYDAY%3DSA');
    expect(url).toContain('Pesar+Luna');
  });

  it('sanitiza nome do pet para nome de arquivo .ics', () => {
    expect(slugifyPetName('Paçoca & Mel!')).toBe('pacoca-mel');
    expect(slugifyPetName('   ')).toBe('pet');
  });
});
