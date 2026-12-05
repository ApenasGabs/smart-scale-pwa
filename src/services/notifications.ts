import { Capacitor } from '@capacitor/core';
import { LocalNotifications, type LocalNotificationSchema } from '@capacitor/local-notifications';
import { ReminderPreferences } from '../types';

const WEIGH_IN_NOTIFICATION_ID = 100;
const HYDRATION_NOTIFICATION_BASE_ID = 200;
const MAX_HYDRATION_SLOTS = 24;

const ALL_MANAGED_IDS = [
  WEIGH_IN_NOTIFICATION_ID,
  ...Array.from({ length: MAX_HYDRATION_SLOTS }, (_, index) => HYDRATION_NOTIFICATION_BASE_ID + index)
];

const parseTimeParts = (hhmm: string): { hour: number; minute: number } | null => {
  const match = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (!Number.isInteger(hour) || !Number.isInteger(minute) || hour < 0 || hour > 23 || minute < 0 || minute > 59) {
    return null;
  }
  return { hour, minute };
};

export const buildHydrationScheduleTimes = (
  startTime: string,
  endTime: string,
  intervalHours: number
): Array<{ hour: number; minute: number }> => {
  const start = parseTimeParts(startTime) ?? { hour: 8, minute: 0 };
  const end = parseTimeParts(endTime) ?? { hour: 21, minute: 0 };
  const safeInterval = Math.max(1, Math.min(12, Math.floor(intervalHours) || 2));

  const startMinutes = start.hour * 60 + start.minute;
  const endMinutes = end.hour * 60 + end.minute;
  if (endMinutes < startMinutes) {
    return [start];
  }

  const slots: Array<{ hour: number; minute: number }> = [];
  for (let mins = startMinutes; mins <= endMinutes && slots.length < MAX_HYDRATION_SLOTS; mins += safeInterval * 60) {
    slots.push({
      hour: Math.floor(mins / 60),
      minute: mins % 60
    });
  }
  return slots;
};

export class NativeNotificationsService {
  public static isNative(): boolean {
    try {
      return Capacitor.isNativePlatform();
    } catch {
      return false;
    }
  }

  public static async syncReminders(
    reminders: ReminderPreferences
  ): Promise<{ scheduled: number; skipped?: string }> {
    if (!NativeNotificationsService.isNative()) {
      return { scheduled: 0, skipped: 'web' };
    }

    try {
      await LocalNotifications.cancel({
        notifications: ALL_MANAGED_IDS.map((id) => ({ id }))
      });

      if (!reminders.weighInEnabled && !reminders.hydrationEnabled) {
        return { scheduled: 0 };
      }

      const permStatus = await LocalNotifications.checkPermissions();
      if (permStatus.display !== 'granted') {
        const requested = await LocalNotifications.requestPermissions();
        if (requested.display !== 'granted') {
          return { scheduled: 0, skipped: 'permission-denied' };
        }
      }

      const notifications: LocalNotificationSchema[] = [];

      if (reminders.weighInEnabled) {
        const time = parseTimeParts(reminders.weighInTime) ?? { hour: 7, minute: 30 };
        notifications.push({
          id: WEIGH_IN_NOTIFICATION_ID,
          title: 'Hora da pesagem diária',
          body: 'Suba na sua balança SmartScale para registrar seu peso e composição corporal.',
          schedule: {
            on: { hour: time.hour, minute: time.minute },
            allowWhileIdle: true
          }
        });
      }

      if (reminders.hydrationEnabled) {
        const slots = buildHydrationScheduleTimes(
          reminders.hydrationStartTime,
          reminders.hydrationEndTime,
          reminders.hydrationIntervalHours
        );
        slots.forEach((slot, index) => {
          notifications.push({
            id: HYDRATION_NOTIFICATION_BASE_ID + index,
            title: 'Hora de beber água',
            body: 'Registre seu consumo de água no SmartScale e mantenha sua meta em dia.',
            schedule: {
              on: { hour: slot.hour, minute: slot.minute },
              allowWhileIdle: true
            }
          });
        });
      }

      if (notifications.length > 0) {
        await LocalNotifications.schedule({ notifications });
      }

      return { scheduled: notifications.length };
    } catch {
      return { scheduled: 0, skipped: 'error' };
    }
  }
}
