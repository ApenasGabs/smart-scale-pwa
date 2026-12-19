import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const notifMocks = vi.hoisted(() => ({
  isNative: false,
  checkPermissions: vi.fn().mockResolvedValue({ display: 'granted' }),
  requestPermissions: vi.fn().mockResolvedValue({ display: 'granted' }),
  cancel: vi.fn().mockResolvedValue(undefined),
  schedule: vi.fn().mockResolvedValue({ notifications: [] })
}));

vi.mock('@capacitor/core', () => ({
  Capacitor: {
    isNativePlatform: () => notifMocks.isNative
  }
}));

vi.mock('@capacitor/local-notifications', () => ({
  LocalNotifications: {
    checkPermissions: notifMocks.checkPermissions,
    requestPermissions: notifMocks.requestPermissions,
    cancel: notifMocks.cancel,
    schedule: notifMocks.schedule
  }
}));

import {
  buildHydrationSlots,
  buildPetReminderNotifications,
  buildReminderNotifications,
  syncReminderNotifications,
  WEIGHIN_NOTIFICATION_ID,
  HYDRATION_NOTIFICATION_BASE_ID,
  PET_NOTIFICATION_BASE_ID
} from '../notifications';
import { PetProfile, ReminderPreferences } from '../../types';

const SAMPLE_REMINDERS: ReminderPreferences = {
  weighInEnabled: true,
  weighInTime: '07:30',
  hydrationEnabled: true,
  hydrationIntervalHours: 3,
  hydrationStartTime: '09:00',
  hydrationEndTime: '18:00'
};

describe('notifications service (Capacitor LocalNotifications)', () => {
  beforeEach(() => {
    notifMocks.isNative = false;
    notifMocks.checkPermissions.mockClear();
    notifMocks.requestPermissions.mockClear();
    notifMocks.cancel.mockClear();
    notifMocks.schedule.mockClear();
  });

  afterEach(() => {
    notifMocks.isNative = false;
  });

  it('calcula slots de hidratação corretamente dentro da janela configurada', () => {
    const slots = buildHydrationSlots('09:00', '18:00', 3);
    expect(slots).toEqual([
      { hour: 9, minute: 0 },
      { hour: 12, minute: 0 },
      { hour: 15, minute: 0 },
      { hour: 18, minute: 0 }
    ]);
  });

  it('monta notificações de pesagem e hidratação conforme preferências', () => {
    const items = buildReminderNotifications(SAMPLE_REMINDERS);
    expect(items).toHaveLength(5);
    expect(items[0].id).toBe(WEIGHIN_NOTIFICATION_ID);
    expect(items[0].schedule?.on).toEqual({ hour: 7, minute: 30 });
    expect(items[1].id).toBe(HYDRATION_NOTIFICATION_BASE_ID);
    expect(items[4].schedule?.on).toEqual({ hour: 18, minute: 0 });
  });

  it('não agenda notificações nativas no PWA Web', async () => {
    const result = await syncReminderNotifications(SAMPLE_REMINDERS);
    expect(result).toEqual({ scheduledCount: 0, granted: false });
    expect(notifMocks.schedule).not.toHaveBeenCalled();
  });

  it('cancela anteriores e agenda lembretes no Android nativo', async () => {
    notifMocks.isNative = true;
    const result = await syncReminderNotifications(SAMPLE_REMINDERS);

    expect(result).toEqual({ scheduledCount: 5, granted: true });
    expect(notifMocks.cancel).toHaveBeenCalledTimes(1);
    expect(notifMocks.schedule).toHaveBeenCalledWith({
      notifications: expect.arrayContaining([
        expect.objectContaining({ id: WEIGHIN_NOTIFICATION_ID }),
        expect.objectContaining({ id: HYDRATION_NOTIFICATION_BASE_ID })
      ])
    });
  });

  it('monta e agenda lembretes de pets sem colidir com IDs existentes', async () => {
    const pets: PetProfile[] = [
      {
        id: 'p1',
        name: 'Thor',
        species: 'dog',
        reminder: {
          enabled: true,
          frequency: 'weekly',
          dayOfWeek: 6,
          time: '09:00',
          note: 'Antes da ração'
        },
        createdAt: '2026-12-01T00:00:00.000Z'
      },
      {
        id: 'p2',
        name: 'Mia',
        species: 'cat',
        reminder: {
          enabled: false,
          frequency: 'monthly',
          dayOfMonth: 5,
          time: '10:00'
        },
        createdAt: '2026-12-01T00:00:00.000Z'
      }
    ];

    const petNotifs = buildPetReminderNotifications(pets);
    expect(petNotifs).toHaveLength(1);
    expect(petNotifs[0].id).toBe(PET_NOTIFICATION_BASE_ID);
    expect(petNotifs[0].title).toBe('Hora de pesar Thor');
    expect(petNotifs[0].schedule?.on).toEqual({ weekday: 7, hour: 9, minute: 0 });

    notifMocks.isNative = true;
    const result = await syncReminderNotifications(SAMPLE_REMINDERS, pets);
    expect(result).toEqual({ scheduledCount: 6, granted: true });
  });
});
