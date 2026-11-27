import type { AppDb } from '@/src/db/db';
import { sumCents } from '@/src/db/repo/currency';
import { addMonths } from '@/src/utils/month';

export type BalanceMonth = { month: string; incomeCents: number; expenseCents: number; balanceCents: number };
export type BalanceYear = { year: number; balanceCents: number; months: BalanceMonth[] };
export type BalanceHistory = {
  /** This month's income − expense (the 结余 on the budget tab). */
  monthBalanceCents: number;
  /** Every month up to this one (累计结余). */
  cumulativeCents: number;
  /** Newest year first; each year's months newest first. */
  years: BalanceYear[];
};

type MonthTotals = { month: string; incomeCents: number; expenseCents: number };

/**
 * The original 本月结余 page: this month's balance, the running total, and a table per year of
 * every month from this one back to the first month with a record (months without records show
 * zeros). Records dated after this month are left out. Transfers and balance adjustments are
 * not income or expense, so they don't count.
 */
export function buildBalanceHistory(rows: readonly MonthTotals[], thisMonth: string): BalanceHistory {
  const byMonth = new Map<string, MonthTotals>();
  for (const row of rows) if (/^\d{4}-\d{2}$/.test(row.month) && row.month <= thisMonth) byMonth.set(row.month, row);
  const first = [...byMonth.keys()].sort()[0] ?? thisMonth;

  const years: BalanceYear[] = [];
  let cumulativeCents = 0;
  for (let month = thisMonth; month >= first; month = addMonths(month, -1)) {
    const totals = byMonth.get(month);
    const incomeCents = totals?.incomeCents ?? 0;
    const expenseCents = totals?.expenseCents ?? 0;
    const balanceCents = incomeCents - expenseCents;
    cumulativeCents += balanceCents;
    const year = Number(month.slice(0, 4));
    if (years[years.length - 1]?.year !== year) years.push({ year, balanceCents: 0, months: [] });
    const bucket = years[years.length - 1];
    bucket.balanceCents += balanceCents;
    bucket.months.push({ month, incomeCents, expenseCents, balanceCents });
  }
  return { monthBalanceCents: years[0]?.months[0]?.balanceCents ?? 0, cumulativeCents, years };
}

/** Income and expense per month, for every month with a record. */
export async function getMonthTotalsAllTime(db: AppDb): Promise<MonthTotals[]> {
  const rows = await db.getAllAsync<{ ym: string; income_cents: number | null; expense_cents: number | null }>(
    `SELECT substr(date, 1, 7) AS ym,
            ${sumCents("CASE WHEN type = 'income' THEN display_cents ELSE 0 END")} AS income_cents,
            ${sumCents("CASE WHEN type = 'expense' THEN display_cents ELSE 0 END")} AS expense_cents
     FROM transactions_converted
     WHERE type IN ('income', 'expense')
     GROUP BY ym
     ORDER BY ym ASC`,
  );
  return rows.map((r) => ({ month: r.ym, incomeCents: r.income_cents ?? 0, expenseCents: r.expense_cents ?? 0 }));
}
