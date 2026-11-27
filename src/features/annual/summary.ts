import type { AppDb } from '@/src/db/db';
import { sumCents } from '@/src/db/repo/currency';
import { type CurrencyCode, currencyFrom } from '@/src/domain/currency';
import { type MonthlyTotalsRow, getMonthlyTotals } from '@/src/features/charts/aggregations';

/** 年度账单: one year of records, totals in the 统计货币. Not in the original app. */
export type AnnualSummary = {
  year: number;
  months: MonthlyTotalsRow[];
  incomeCents: number;
  expenseCents: number;
  balanceCents: number;
  /** The year before, or null when it has no records. */
  previous: { incomeCents: number; expenseCents: number } | null;
  recordCount: number;
  recordDays: number;
  /** The month with the most spending, or null when nothing was spent. */
  topMonth: MonthlyTotalsRow | null;
  biggestExpense: {
    id: string;
    title: string;
    categoryName: string;
    categoryIcon: string | null;
    date: string;
    amountCents: number;
    currency: CurrencyCode;
  } | null;
  /** Spending per month, over the months the year has had so far. */
  monthlyAverageCents: number;
  favourite: { name: string; icon: string | null; count: number } | null;
};

const range = (year: number) => [`${year}-01-01`, `${year + 1}-01-01`] as const;

/** Years that have an expense or income, oldest first (for the year stepper). */
export async function listRecordYears(db: AppDb): Promise<number[]> {
  const rows = await db.getAllAsync<{ y: string }>(
    `SELECT DISTINCT substr(date, 1, 4) AS y FROM transactions WHERE type IN ('expense', 'income') ORDER BY y ASC`,
  );
  return rows.map((r) => Number(r.y));
}

/** How many months of `year` have begun by `today` (12 for a past year, 0 for a future one). */
export function monthsElapsed(year: number, today: string): number {
  const thisYear = Number(today.slice(0, 4));
  if (year < thisYear) return 12;
  if (year > thisYear) return 0;
  return Number(today.slice(5, 7));
}

/** The change from `previous` to `current` in whole percent, or null with nothing to compare. */
export function percentChange(current: number, previous: number | null | undefined): number | null {
  if (!previous) return null;
  return Math.round(((current - previous) / previous) * 100);
}

async function yearTotals(db: AppDb, year: number) {
  const [start, end] = range(year);
  const row = await db.getFirstAsync<{ income: number; expense: number; n: number }>(
    `SELECT ${sumCents("CASE WHEN type = 'income' THEN display_cents ELSE 0 END")} AS income,
            ${sumCents("CASE WHEN type = 'expense' THEN display_cents ELSE 0 END")} AS expense,
            COUNT(*) AS n
     FROM transactions_converted WHERE type IN ('expense', 'income') AND date >= ? AND date < ?`,
    [start, end],
  );
  return { incomeCents: row?.income ?? 0, expenseCents: row?.expense ?? 0, count: row?.n ?? 0 };
}

export async function getAnnualSummary(db: AppDb, year: number, today: string): Promise<AnnualSummary> {
  const [start, end] = range(year);
  const [months, totals, previousTotals, days, biggest, favourite] = await Promise.all([
    getMonthlyTotals(db, { monthsBack: 12, endMonthInclusive: `${year}-12` }),
    yearTotals(db, year),
    yearTotals(db, year - 1),
    db.getFirstAsync<{ d: number }>(
      `SELECT COUNT(DISTINCT date) AS d FROM transactions WHERE type IN ('expense', 'income') AND date >= ? AND date < ?`,
      [start, end],
    ),
    db.getFirstAsync<{
      id: string;
      note: string | null;
      date: string;
      amount_cents: number;
      currency: string;
      category_name: string;
      category_icon: string | null;
    }>(
      `SELECT t.id, t.note, t.date, t.amount_cents, t.currency, c.name AS category_name, c.icon AS category_icon
       FROM transactions_converted t JOIN categories c ON c.id = t.category_id
       WHERE t.type = 'expense' AND t.date >= ? AND t.date < ?
       ORDER BY t.display_cents DESC, t.date ASC LIMIT 1`,
      [start, end],
    ),
    db.getFirstAsync<{ name: string; icon: string | null; n: number }>(
      `SELECT c.name, c.icon, COUNT(*) AS n
       FROM transactions t JOIN categories c ON c.id = t.category_id
       WHERE t.type = 'expense' AND t.date >= ? AND t.date < ?
       GROUP BY c.id ORDER BY n DESC, c.name ASC LIMIT 1`,
      [start, end],
    ),
  ]);
  const topMonth = months.reduce<MonthlyTotalsRow | null>(
    (best, m) => (m.expenseCents > 0 && (!best || m.expenseCents > best.expenseCents) ? m : best),
    null,
  );
  const elapsed = monthsElapsed(year, today);
  return {
    year,
    months,
    incomeCents: totals.incomeCents,
    expenseCents: totals.expenseCents,
    balanceCents: totals.incomeCents - totals.expenseCents,
    previous: previousTotals.count ? { incomeCents: previousTotals.incomeCents, expenseCents: previousTotals.expenseCents } : null,
    recordCount: totals.count,
    recordDays: days?.d ?? 0,
    topMonth,
    biggestExpense: biggest
      ? {
          id: biggest.id,
          title: biggest.note || biggest.category_name,
          categoryName: biggest.category_name,
          categoryIcon: biggest.category_icon,
          date: biggest.date,
          amountCents: biggest.amount_cents,
          currency: currencyFrom(biggest.currency),
        }
      : null,
    monthlyAverageCents: elapsed ? Math.round(totals.expenseCents / elapsed) : 0,
    favourite: favourite ? { name: favourite.name, icon: favourite.icon, count: favourite.n } : null,
  };
}
