/** The daily 记账提醒, kept in app_meta as 'HH:MM' while on and '' while off. */
export const REMINDER_KEY = 'reminder_time';

export const DEFAULT_REMINDER = { hour: 21, minute: 0 } as const;

export type ReminderTime = { hour: number; minute: number };

export function parseReminderTime(value: string | null | undefined): ReminderTime | null {
  const match = /^(\d{2}):(\d{2})$/.exec(value ?? '');
  if (!match) return null;
  const hour = +match[1];
  const minute = +match[2];
  return hour < 24 && minute < 60 ? { hour, minute } : null;
}

export function formatReminderTime({ hour, minute }: ReminderTime): string {
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

export type ReminderSync = 'keep' | 'schedule' | 'cancel' | 'blocked';

/**
 * What a launch should do so the system's schedule matches the setting: `scheduled` holds the
 * times ('HH:MM') of the reminders RICH finds scheduled. A restored backup, a reinstall or a
 * permission change can leave them out of step.
 */
export function reminderSyncAction(wanted: ReminderTime | null, scheduled: readonly string[], granted: boolean): ReminderSync {
  if (!wanted) return scheduled.length ? 'cancel' : 'keep';
  if (!granted) return 'blocked';
  return scheduled.length === 1 && scheduled[0] === formatReminderTime(wanted) ? 'keep' : 'schedule';
}
