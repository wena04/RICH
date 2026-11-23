import * as Notifications from 'expo-notifications';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import { getDb } from '@/src/db/db';
import { getMeta } from '@/src/db/repo/meta';
import { REMINDER_KEY, type ReminderTime, formatReminderTime, parseReminderTime, reminderSyncAction } from '@/src/features/reminder/time';

/** Local notifications only; the web preview can't schedule them. */
export const remindersSupported = Platform.OS === 'ios' || Platform.OS === 'android';

const CHANNEL = 'daily-reminder';
/** Marks RICH's reminder (and the time it was scheduled for) in the notification's data. */
const KIND = 'daily-reminder';

export type ReminderPermission = 'granted' | 'denied' | 'undetermined' | 'unsupported';

/** Shows the reminder as a banner even while RICH is open. Call once at startup. */
export function installReminderHandling(): void {
  if (!remindersSupported) return;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

export async function getReminderPermission(): Promise<ReminderPermission> {
  if (!remindersSupported) return 'unsupported';
  const { granted, canAskAgain } = await Notifications.getPermissionsAsync();
  return granted ? 'granted' : canAskAgain ? 'undetermined' : 'denied';
}

async function scheduledReminderTimes(): Promise<string[]> {
  const requests = await Notifications.getAllScheduledNotificationsAsync();
  return requests
    .filter((r) => r.content.data?.kind === KIND)
    .map((r) => String(r.content.data?.time ?? ''));
}

async function schedule(time: ReminderTime): Promise<void> {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: '记账提醒',
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }
  // RICH schedules nothing else, so clearing everything also removes a stale reminder.
  await Notifications.cancelAllScheduledNotificationsAsync();
  await Notifications.scheduleNotificationAsync({
    content: {
      title: 'Rich记账',
      body: '今天的收支记了吗？花一分钟记一笔吧',
      sound: true,
      data: { kind: KIND, time: formatReminderTime(time) },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour: time.hour,
      minute: time.minute,
      ...(Platform.OS === 'android' ? { channelId: CHANNEL } : null),
    },
  });
}

/**
 * Replaces any reminder with one every day at `time`, asking for permission first if it hasn't
 * been asked. Returns false if notifications aren't allowed. Nothing leaves the device: the system
 * shows a notification RICH scheduled itself.
 */
export async function scheduleDailyReminder(time: ReminderTime): Promise<boolean> {
  if (!remindersSupported) return false;
  let { granted } = await Notifications.getPermissionsAsync();
  if (!granted) ({ granted } = await Notifications.requestPermissionsAsync());
  if (!granted) return false;
  await schedule(time);
  return true;
}

export async function cancelDailyReminder(): Promise<void> {
  if (remindersSupported) await Notifications.cancelAllScheduledNotificationsAsync();
}

/**
 * Brings the system's schedule in line with the saved setting without asking for anything: after a
 * restored backup, a reinstall, or a time changed on another copy of the database. Run at launch.
 */
export async function syncDailyReminder(): Promise<void> {
  if (!remindersSupported) return;
  const wanted = parseReminderTime(await getMeta(await getDb(), REMINDER_KEY));
  const [{ granted }, scheduled] = await Promise.all([Notifications.getPermissionsAsync(), scheduledReminderTimes()]);
  const action = reminderSyncAction(wanted, scheduled, granted);
  if (action === 'schedule' && wanted) await schedule(wanted);
  else if (action === 'cancel') await Notifications.cancelAllScheduledNotificationsAsync();
}

/** Calls `open` when the person taps the reminder, including the tap that launched the app. */
export function useReminderTaps(open: () => void, ready: boolean): void {
  useEffect(() => {
    if (!remindersSupported || !ready) return;
    const handle = (response: Notifications.NotificationResponse | null) => {
      if (
        response?.actionIdentifier === Notifications.DEFAULT_ACTION_IDENTIFIER &&
        response.notification.request.content.data?.kind === KIND
      ) {
        open();
        void Notifications.clearLastNotificationResponseAsync();
      }
    };
    void Notifications.getLastNotificationResponseAsync().then(handle);
    const subscription = Notifications.addNotificationResponseReceivedListener(handle);
    return () => subscription.remove();
  }, [open, ready]);
}
