import type { AppDb } from '@/src/db/db';
import { getEnvelopeSummaries, getSavingsPlanSummaries } from '@/src/db/repo/envelopes';
import { getMeta } from '@/src/db/repo/meta';
import { getFirstRecordDate } from '@/src/db/repo/transactions';
import type { BudgetEnvelopeSummary, SavingsPlanSummary } from '@/src/domain/types';

/** The figures on the original 我的 page. */
export type MineSummary = {
  /** 记账 days, counting the day of the first record (您已在Rich记账N天). */
  days: number;
  /** Plans in progress (not archived) — the figure on the 计划 row. */
  planCount: number;
  /** 已有N个计划完成储蓄: plans that reached their target, archived ones included. */
  plansCompleted: number;
  /** Budgets in use (not archived) — the figure on the 预算 row. */
  budgetCount: number;
  /** 本月未超支率: the share of this month's budgets not overspent, 0–100 (0 with no budgets). */
  withinBudgetPercent: number;
};

/** Days from `first` to `today` (both YYYY-MM-DD), counting both; at least 1. */
export function daysKeeping(first: string | null, today: string): number {
  if (!first || first > today) return 1;
  const day = (iso: string) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10));
  return Math.round((day(today) - day(first)) / 86_400_000) + 1;
}

export function summarizeMine(
  envelopes: readonly BudgetEnvelopeSummary[],
  plans: readonly SavingsPlanSummary[],
  days: number,
): MineSummary {
  const active = envelopes.filter((e) => !e.envelope.isArchived);
  const within = active.filter((e) => e.remainingCents >= 0).length;
  return {
    days,
    planCount: plans.filter((p) => !p.plan.isArchived).length,
    plansCompleted: plans.filter((p) => p.plan.status === 'completed' || p.progress.isFullyFunded).length,
    budgetCount: active.length,
    withinBudgetPercent: active.length ? Math.round((within / active.length) * 100) : 0,
  };
}

export async function getMineSummary(db: AppDb, period: string, today: string): Promise<MineSummary> {
  const [envelopes, plans, first] = await Promise.all([
    getEnvelopeSummaries(db, period),
    getSavingsPlanSummaries(db, period, { includeArchived: true }),
    getFirstRecordDate(db),
  ]);
  return summarizeMine(envelopes, plans, daysKeeping(first, today));
}

/** The name shown on 我的; there is no sign-in, so it is a nickname kept on this device. */
export const NICKNAME_KEY = 'profile_nickname';

export async function getNickname(db: AppDb): Promise<string> {
  return ((await getMeta(db, NICKNAME_KEY)) ?? '').trim();
}
