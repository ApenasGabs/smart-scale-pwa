import { describe, it, expect, vi, afterEach } from 'vitest';
import { Capacitor } from '@capacitor/core';

const localNotificationsMock = vi.hoisted(() => ({
  cancel: vi.fn().mockResolvedValue(undefined),
  checkPermissions: vi.fn().mockResolvedValue({ display: 'granted' }),
  requestPermissions: vi.fn().mockResolvedValue({ display: 'granted' }),
  schedule: vi.fn().mockResolvedValue({ notifications: [] })
}));

vi.mock('@capacitor/local-notifications', () => ({
  LocalNotifications: localNotificationsMock
}));

import {
  buildHydrationScheduleTimes,
  NativeNotificationsService
} from '../notifications';
import { ReminderPreferences } from '../../types';

const sampleReminders: ReminderPreferences = {
  weighInEnabled: true,
  weighInTime: '07:30',
  hydrationEnabled: true,
  hydrationIntervalHours: 3,
  hydrationStartTime: '08:00',
  hydrationEndTime: '17:00'
};

describe('NativeNotificationsService', () => {
  afterEach(() => {
    vi.clearAllMocks();
    vi.restoreAllMocks();
  });

  it('calcula corretamente os horários do lembrete de hidratação', () => {
    const slots = buildHydrationScheduleTimes('08:00', '17:00', 3);
    expect(slots).toEqual([
      { hour: 8, minute: 0 },
      { hour: 11, minute: 0 },
      { hour: 14, minute: 0 },
      { hour: 17, minute: 0 }
    ]);
  });

  it('não agenda notificações quando executado na web (não nativo)', async () => {
    vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(false);

    const result = await NativeNotificationsService.syncReminders(sampleReminders);

    expect(result).toEqual({ scheduled: 0, skipped: 'web' });
    expect(localNotificationsMock.schedule).not.toHaveBeenCalled();
  });

  it('agenda lembretes de pesagem e hidratação no Android nativo', async () => {
    vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(true);

    const result = await NativeNotificationsService.syncReminders(sampleReminders);

    // 1 lembrete de pesagem + 4 lembretes de hidratação (08, 11, 14, 17)
    expect(result).toEqual({ scheduled: 5 });
    expect(localNotificationsMock.cancel).toHaveBeenCalledTimes(1);
    expect(localNotificationsMock.schedule).toHaveBeenCalledTimes(1);
    const scheduledList = localNotificationsMock.schedule.mock.calls[0][0].notifications;
    expect(scheduledList).toHaveLength(5);
    expect(scheduledList[0].schedule?.on).toEqual({ hour: 7, minute: 30 });
  });
});
