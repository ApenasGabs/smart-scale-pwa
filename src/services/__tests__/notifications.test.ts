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
  buildReminderNotifications,
  syncReminderNotifications,
  WEIGHIN_NOTIFICATION_ID,
  HYDRATION_NOTIFICATION_BASE_ID
} from '../notifications';
import { ReminderPreferences } from '../../types';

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
});
