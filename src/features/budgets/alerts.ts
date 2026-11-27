import type { AppDb } from '@/src/db/db';
import { getEnvelopeSummary } from '@/src/db/repo/envelopes';
import { getMeta } from '@/src/db/repo/meta';
import { formatMoney } from '@/src/domain/currency';
import { currentMonth } from '@/src/utils/month';
import type { BudgetEnvelopeSummary } from '@/src/domain/types';

import { envelopeUsedPercent } from './envelopeForm';

/** 预算提醒 (设置 › 记账): on unless set to '0'. */
export const BUDGET_ALERTS_KEY = 'budget_alerts';

export const NEAR_PERCENT = 80;

export type BudgetAlert = { title: string; message: string };

/** Whether a budget has reached `NEAR_PERCENT` (on the exact amounts, not a rounded percent). */
function near(s: BudgetEnvelopeSummary): boolean {
  return s.availableCents > 0 ? s.spentCents * 100 >= s.availableCents * NEAR_PERCENT : s.spentCents > 0;
}

/** 本月 for the current month, 9月 earlier this year, 2025年9月 before that. */
export function periodLabel(period: string, currentPeriod: string): string {
  if (period === currentPeriod) return '本月';
  const [year, month] = period.split('-');
  return `${year === currentPeriod.slice(0, 4) ? '' : `${year}年`}${Number(month)}月`;
}

/**
 * The notice to show when a change to an expense moves a budget past 80% used, or over budget.
 * Only crossings count: a budget already past the line says nothing more. `period` is the month the
 * change counts in (a past record's month may not be this one).
 */
export function budgetAlert(
  before: BudgetEnvelopeSummary,
  after: BudgetEnvelopeSummary,
  period: string,
  currentPeriod: string,
): BudgetAlert | null {
  const { envelope } = after;
  const scope = envelope.kind === 'monthly' ? periodLabel(period, currentPeriod) : '';
  if (after.remainingCents < 0 && before.remainingCents >= 0) {
    return {
      title: '预算超支',
      message: `「${envelope.name}」${scope}已超支 ${formatMoney(-after.remainingCents, envelope.currency)}。`,
    };
  }
  if (after.remainingCents >= 0 && near(after) && !near(before)) {
    const used = Math.floor((after.spentCents * 100) / after.availableCents);
    return {
      title: '预算快用完了',
      message: `「${envelope.name}」${scope}已用 ${used}%，还剩 ${formatMoney(after.remainingCents, envelope.currency)}。`,
    };
  }
  return null;
}

/**
 * Runs `change` (assigning or editing an expense of `envelopeId`, for the month `period`) and returns
 * the 预算提醒 it calls for, or null (also when 预算提醒 is off or there's no budget).
 */
export async function withBudgetAlert(
  db: AppDb,
  envelopeId: string | null | undefined,
  period: string,
  change: () => Promise<void>,
  /** The budget's summary for `period` before the change, if the screen already has it. */
  known?: BudgetEnvelopeSummary,
): Promise<BudgetAlert | null> {
  const on = envelopeId ? (await getMeta(db, BUDGET_ALERTS_KEY)) !== '0' : false;
  const before = on && envelopeId ? (known?.envelope.id === envelopeId ? known : await getEnvelopeSummary(db, envelopeId, period)) : null;
  await change();
  if (!before || !envelopeId) return null;
  const after = await getEnvelopeSummary(db, envelopeId, period);
  return after ? budgetAlert(before, after, period, currentMonth()) : null;
}
