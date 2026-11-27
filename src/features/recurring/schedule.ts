/**
 * 周期记账 schedules. A rule repeats from its start date: every week on that weekday, every month on
 * that day (the month's last day when it's shorter: the 31st falls on Feb 28/29), or every year on
 * that date (Feb 29 falls on Feb 28 in other years). Occurrence `n` is the n-th date from the start
 * (0 = the start date itself). Dates are local `YYYY-MM-DD`.
 */
export type Frequency = 'weekly' | 'monthly' | 'yearly';

export const FREQUENCIES: readonly Frequency[] = ['weekly', 'monthly', 'yearly'];

export const FREQUENCY_LABEL: Record<Frequency, string> = { weekly: '每周', monthly: '每月', yearly: '每年' };

const WEEKDAYS = ['一', '二', '三', '四', '五', '六', '日'];

function parts(date: string) {
  return { y: +date.slice(0, 4), m: +date.slice(5, 7), d: +date.slice(8, 10) };
}

function daysIn(y: number, m: number): number {
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

function iso(y: number, m: number, d: number): string {
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

export function occurrenceDate(start: string, frequency: Frequency, index: number): string {
  const { y, m, d } = parts(start);
  if (frequency === 'weekly') {
    const t = new Date(Date.UTC(y, m - 1, d + 7 * index));
    return iso(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate());
  }
  if (frequency === 'monthly') {
    const months = y * 12 + (m - 1) + index;
    const ny = Math.floor(months / 12);
    const nm = (months % 12) + 1;
    return iso(ny, nm, Math.min(d, daysIn(ny, nm)));
  }
  return iso(y + index, m, Math.min(d, daysIn(y + index, m)));
}

/** The first occurrence on or after `date` (0 when `date` is on or before the start). */
export function firstIndexOnOrAfter(start: string, frequency: Frequency, date: string): number {
  if (date <= start) return 0;
  const a = parts(start);
  const b = parts(date);
  // An estimate a step or two below the answer, then walk forward.
  let index =
    frequency === 'weekly'
      ? Math.max(0, Math.floor((Date.UTC(b.y, b.m - 1, b.d) - Date.UTC(a.y, a.m - 1, a.d)) / (7 * 86_400_000)) - 1)
      : frequency === 'monthly'
        ? Math.max(0, (b.y - a.y) * 12 + (b.m - a.m) - 1)
        : Math.max(0, b.y - a.y - 1);
  while (occurrenceDate(start, frequency, index) < date) index++;
  return index;
}

/**
 * The occurrences from `nextIndex` through `today` that are due, at most `cap` of them (a long
 * gap catches up over a few launches), and the index to continue from.
 */
export function dueOccurrences(
  start: string,
  frequency: Frequency,
  nextIndex: number,
  today: string,
  cap = 120,
): { dates: string[]; nextIndex: number } {
  const dates: string[] = [];
  let index = nextIndex;
  while (dates.length < cap) {
    const date = occurrenceDate(start, frequency, index);
    if (date > today) break;
    dates.push(date);
    index++;
  }
  return { dates, nextIndex: index };
}

/** 每周三 / 每月15日 / 每月最后一天 / 每年3月8日. */
export function describeSchedule(start: string, frequency: Frequency): string {
  const { y, m, d } = parts(start);
  if (frequency === 'weekly') {
    const weekday = (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7;
    return `每周${WEEKDAYS[weekday]}`;
  }
  // The 31st is every month's last day (see occurrenceDate).
  if (frequency === 'monthly') return d === 31 ? '每月最后一天' : `每月${d}日`;
  return `每年${m}月${d}日`;
}
