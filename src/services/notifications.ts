import { Capacitor } from '@capacitor/core';
import { LocalNotifications, LocalNotificationSchema } from '@capacitor/local-notifications';
import { ReminderPreferences } from '../types';

export const WEIGHIN_NOTIFICATION_ID = 1001;
export const HYDRATION_NOTIFICATION_BASE_ID = 2000;
const MAX_HYDRATION_SLOTS = 24;

export const parseTimeHHMM = (value: string): { hour: number; minute: number } | null => {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const hour = Number.parseInt(match[1], 10);
  const minute = Number.parseInt(match[2], 10);
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;
  return { hour, minute };
};

export const buildHydrationSlots = (
  startHHMM: string,
  endHHMM: string,
  intervalHours: number
): Array<{ hour: number; minute: number }> => {
  const start = parseTimeHHMM(startHHMM);
  const end = parseTimeHHMM(endHHMM);
  if (!start || !end) return [];

  const stepMinutes = Math.max(1, Math.round(intervalHours)) * 60;
  const startTotal = start.hour * 60 + start.minute;
  const endTotal = end.hour * 60 + end.minute;
  if (endTotal < startTotal) return [];

  const slots: Array<{ hour: number; minute: number }> = [];
  for (let t = startTotal; t <= endTotal && slots.length < MAX_HYDRATION_SLOTS; t += stepMinutes) {
    slots.push({
      hour: Math.floor(t / 60),
      minute: t % 60
    });
  }
  return slots;
};

export const buildReminderNotifications = (
  reminders: ReminderPreferences
): LocalNotificationSchema[] => {
  const notifications: LocalNotificationSchema[] = [];

  if (reminders.weighInEnabled) {
    const time = parseTimeHHMM(reminders.weighInTime);
    if (time) {
      notifications.push({
        id: WEIGHIN_NOTIFICATION_ID,
        title: 'Hora de se pesar',
        body: 'Suba na balança em jejum para manter sua consistência diária.',
        isExactNotification: false,
        schedule: {
          on: { hour: time.hour, minute: time.minute },
          repeats: true,
          allowWhileIdle: true
        }
      });
    }
  }

  if (reminders.hydrationEnabled) {
    const slots = buildHydrationSlots(
      reminders.hydrationStartTime,
      reminders.hydrationEndTime,
      reminders.hydrationIntervalHours
    );
    slots.forEach((slot, index) => {
      notifications.push({
        id: HYDRATION_NOTIFICATION_BASE_ID + index,
        title: 'Lembrete de hidratação',
        body: 'Beba um copo de água e registre no SmartScale.',
        isExactNotification: false,
        schedule: {
          on: { hour: slot.hour, minute: slot.minute },
          repeats: true,
          allowWhileIdle: true
        }
      });
    });
  }

  return notifications;
};

const getManagedNotificationIds = (): Array<{ id: number }> => {
  const ids: Array<{ id: number }> = [{ id: WEIGHIN_NOTIFICATION_ID }];
  for (let i = 0; i < MAX_HYDRATION_SLOTS; i++) {
    ids.push({ id: HYDRATION_NOTIFICATION_BASE_ID + i });
  }
  return ids;
};

export const syncReminderNotifications = async (
  reminders: ReminderPreferences
): Promise<{ scheduledCount: number; granted: boolean }> => {
  if (!Capacitor.isNativePlatform()) {
    return { scheduledCount: 0, granted: false };
  }

  try {
    let permission = await LocalNotifications.checkPermissions();
    if (permission.display !== 'granted') {
      permission = await LocalNotifications.requestPermissions();
    }

    if (permission.display !== 'granted') {
      return { scheduledCount: 0, granted: false };
    }

    await LocalNotifications.cancel({ notifications: getManagedNotificationIds() });

    const notifications = buildReminderNotifications(reminders);
    if (notifications.length > 0) {
      await LocalNotifications.schedule({ notifications });
    }

    return { scheduledCount: notifications.length, granted: true };
  } catch (err) {
    console.warn('Falha ao sincronizar lembretes nativos:', err);
    return { scheduledCount: 0, granted: false };
  }
};
