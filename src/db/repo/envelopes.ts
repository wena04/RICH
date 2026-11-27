import type {
  BudgetAmountEntry,
  BudgetEnvelope,
  BudgetEnvelopeKind,
  BudgetEnvelopeSummary,
  BudgetTabSummary,
  SavingsPlan,
  SavingsPlanStatus,
  SavingsPlanSummary,
} from '@/src/domain/types';
import {
  envelopeAmountForPeriod,
  envelopeBalance,
  monthsBetween,
  planFreezeForPeriod,
  planProgress,
  plansSavedIn,
} from '@/src/features/budgets/envelopes';
import { type CurrencyCode, currencyFrom } from '@/src/domain/currency';
import { newId } from '@/src/utils/id';
import { monthStartIso, nextMonth } from '@/src/utils/month';

import type { AppDb } from '../db';
import { amountAtRate, getCurrencySettings, sumCents } from './currency';

type EnvelopeRow = {
  id: string;
  kind: BudgetEnvelopeKind;
  name: string;
  icon: string;
  description: string | null;
  start_period: string;
  first_period_amount_cents: number | null;
  is_archived: number;
  sort_index: number;
  currency: string;
};

type PlanRow = {
  id: string;
  name: string;
  icon: string;
  description: string | null;
  source_envelope_id: string;
  target_cents: number;
  monthly_cents: number;
  start_period: string;
  status: SavingsPlanStatus;
  ended_period: string | null;
  is_archived: number;
  sort_index: number;
};

const ENVELOPE_COLUMNS = `id, kind, name, icon, description, start_period, first_period_amount_cents,
  is_archived, sort_index, currency`;

const PLAN_COLUMNS = `id, name, icon, description, source_envelope_id, target_cents, monthly_cents,
  start_period, status, ended_period, is_archived, sort_index`;

function toEnvelope(row: EnvelopeRow): BudgetEnvelope {
  return {
    id: row.id,
    kind: row.kind,
    name: row.name,
    icon: row.icon,
    description: row.description,
    startPeriod: row.start_period,
    firstPeriodAmountCents: row.first_period_amount_cents,
    isArchived: row.is_archived === 1,
    sortIndex: row.sort_index,
    currency: currencyFrom(row.currency),
  };
}

function toPlan(row: PlanRow): SavingsPlan {
  return {
    id: row.id,
    name: row.name,
    icon: row.icon,
    description: row.description,
    sourceEnvelopeId: row.source_envelope_id,
    targetCents: row.target_cents,
    monthlyCents: row.monthly_cents,
    startPeriod: row.start_period,
    status: row.status,
    endedPeriod: row.ended_period,
    isArchived: row.is_archived === 1,
    sortIndex: row.sort_index,
  };
}

// ---------------------------------------------------------------------------
// Budget envelopes
// ---------------------------------------------------------------------------

export async function listEnvelopes(
  db: AppDb,
  opts: { includeArchived?: boolean } = {},
): Promise<BudgetEnvelope[]> {
  const rows = await db.getAllAsync<EnvelopeRow>(
    `SELECT ${ENVELOPE_COLUMNS} FROM budget_envelopes
     ${opts.includeArchived ? '' : 'WHERE is_archived = 0'}
     ORDER BY is_archived ASC, sort_index ASC, created_at ASC`,
  );
  return rows.map(toEnvelope);
}

export async function getEnvelope(db: AppDb, id: string): Promise<BudgetEnvelope | null> {
  const row = await db.getFirstAsync<EnvelopeRow>(
    `SELECT ${ENVELOPE_COLUMNS} FROM budget_envelopes WHERE id = ?`,
    [id],
  );
  return row ? toEnvelope(row) : null;
}

async function listAmountHistories(
  db: AppDb,
  envelopeId?: string,
): Promise<Map<string, BudgetAmountEntry[]>> {
  const rows = await db.getAllAsync<{
    envelope_id: string;
    effective_period: string;
    amount_cents: number;
  }>(
    `SELECT envelope_id, effective_period, amount_cents FROM budget_envelope_amounts
     ${envelopeId ? 'WHERE envelope_id = ?' : ''}`,
    envelopeId ? [envelopeId] : [],
  );
  const byEnvelope = new Map<string, BudgetAmountEntry[]>();
  for (const row of rows) {
    const list = byEnvelope.get(row.envelope_id) ?? [];
    list.push({ effectivePeriod: row.effective_period, amountCents: row.amount_cents });
    byEnvelope.set(row.envelope_id, list);
  }
  return byEnvelope;
}

export type CreateEnvelopeInput = {
  kind: BudgetEnvelopeKind;
  name: string;
  icon: string;
  description: string | null;
  amountCents: number;
  startPeriod: string; // YYYY-MM
  firstPeriodAmountCents?: number | null;
  /** The budget's currency; the 统计货币 when left out. */
  currency?: CurrencyCode;
};

export async function createEnvelope(db: AppDb, input: CreateEnvelopeInput): Promise<string> {
  const id = newId('env');
  const now = new Date().toISOString();
  await db.withTransactionAsync(async () => {
    const next = await db.getFirstAsync<{ next_index: number }>(
      'SELECT COALESCE(MAX(sort_index) + 1, 0) AS next_index FROM budget_envelopes',
    );
    await db.runAsync(
      `INSERT INTO budget_envelopes (
         id, kind, name, icon, description, start_period, first_period_amount_cents,
         is_archived, sort_index, currency, created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?,
         COALESCE(?, (SELECT value FROM app_meta WHERE key = 'display_currency'), 'CNY'), ?, ?)`,
      [
        id,
        input.kind,
        input.name.trim(),
        input.icon,
        input.description?.trim() || null,
        input.startPeriod,
        input.kind === 'monthly' ? (input.firstPeriodAmountCents ?? null) : null,
        next?.next_index ?? 0,
        input.currency ?? null,
        now,
        now,
      ],
    );
    await db.runAsync(
      `INSERT INTO budget_envelope_amounts (id, envelope_id, effective_period, amount_cents, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [newId('enva'), id, input.startPeriod, input.amountCents, now, now],
    );
  });
  return id;
}

export async function getEnvelopeAmountHistory(
  db: AppDb,
  id: string,
): Promise<BudgetAmountEntry[]> {
  return (await listAmountHistories(db, id)).get(id) ?? [];
}

export type UpdateEnvelopeInput = {
  name: string;
  icon: string;
  description: string | null;
  /** New amount, or undefined to leave it unchanged. */
  amountCents?: number;
  /** Month the new amount takes effect (monthly budgets); usually the current month. */
  effectivePeriod: string;
};

/**
 * Updates a budget's details and, optionally, its amount in one transaction.
 * Monthly budgets record an amount change from `effectivePeriod` onward, so earlier
 * months keep their amount. A special budget has one total, so the change replaces it.
 */
export async function updateEnvelope(
  db: AppDb,
  id: string,
  input: UpdateEnvelopeInput,
): Promise<void> {
  const envelope = await getEnvelope(db, id);
  if (!envelope) throw new Error('budget_not_found');
  const now = new Date().toISOString();
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      'UPDATE budget_envelopes SET name = ?, icon = ?, description = ?, updated_at = ? WHERE id = ?',
      [input.name.trim(), input.icon, input.description?.trim() || null, now, id],
    );
    if (input.amountCents === undefined) return;

    let period = input.effectivePeriod;
    if (envelope.kind === 'special') {
      await db.runAsync('DELETE FROM budget_envelope_amounts WHERE envelope_id = ?', [id]);
      period = envelope.startPeriod;
    } else if (monthsBetween(envelope.startPeriod, input.effectivePeriod) <= 0) {
      // Changing the amount in (or before) the first month replaces the first-month override too.
      period = envelope.startPeriod;
      await db.runAsync(
        'UPDATE budget_envelopes SET first_period_amount_cents = NULL WHERE id = ?',
        [id],
      );
    }
    await db.runAsync(
      `INSERT INTO budget_envelope_amounts (id, envelope_id, effective_period, amount_cents, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(envelope_id, effective_period) DO UPDATE SET
         amount_cents = excluded.amount_cents,
         updated_at = excluded.updated_at`,
      [newId('enva'), id, period, input.amountCents, now, now],
    );
  });
}

/** Archived budgets leave the list and the 所属预算 picker; their expenses keep the link. */
export async function setEnvelopeArchived(db: AppDb, id: string, archived: boolean): Promise<void> {
  if (archived) {
    const active = await db.getFirstAsync<{ n: number }>(
      "SELECT COUNT(*) AS n FROM savings_plans WHERE source_envelope_id = ? AND status = 'active'",
      [id],
    );
    if ((active?.n ?? 0) > 0) throw new Error('budget_has_active_plans');
  }
  await db.runAsync('UPDATE budget_envelopes SET is_archived = ?, updated_at = ? WHERE id = ?', [
    archived ? 1 : 0,
    new Date().toISOString(),
    id,
  ]);
}

export async function reorderEnvelopes(db: AppDb, orderedIds: readonly string[]): Promise<void> {
  await db.withTransactionAsync(async () => {
    for (const [index, id] of orderedIds.entries()) {
      await db.runAsync('UPDATE budget_envelopes SET sort_index = ? WHERE id = ?', [index, id]);
    }
  });
}

/**
 * Deletes a budget. Assigned expenses are kept and become unassigned. Fails with a
 * foreign-key error while any savings plan still draws on it.
 */
export async function deleteEnvelope(db: AppDb, id: string): Promise<void> {
  await db.runAsync('DELETE FROM budget_envelopes WHERE id = ?', [id]);
}

/** 所属预算/计划: assign an expense to a budget, or pass null to unassign. */
export async function assignTransactionToEnvelope(
  db: AppDb,
  transactionId: string,
  envelopeId: string | null,
): Promise<void> {
  await db.runAsync('UPDATE transactions SET budget_envelope_id = ?, updated_at = ? WHERE id = ?', [
    envelopeId,
    new Date().toISOString(),
    transactionId,
  ]);
}

async function getSpentByEnvelope(db: AppDb, period: string): Promise<{
  monthly: Map<string, number>;
  allTime: Map<string, number>;
}> {
  const start = monthStartIso(period);
  const endExclusive = monthStartIso(nextMonth(period));
  const rows = await db.getAllAsync<{
    envelope_id: string;
    period_cents: number | null;
    all_time_cents: number | null;
  }>(
    // In each budget's own currency.
    `SELECT
       v.budget_envelope_id AS envelope_id,
       ${sumCents(`CASE WHEN v.date >= ? AND v.date < ? THEN ${amountAtRate('v', 're.cny_micros')} ELSE 0 END`)} AS period_cents,
       ${sumCents(amountAtRate('v', 're.cny_micros'))} AS all_time_cents
     FROM transactions_converted v
     JOIN budget_envelopes e ON e.id = v.budget_envelope_id
     LEFT JOIN currency_rates re ON re.code = e.currency
     WHERE v.type = 'expense' AND v.budget_envelope_id IS NOT NULL
     GROUP BY v.budget_envelope_id`,
    [start, endExclusive],
  );
  return {
    monthly: new Map(rows.map((r) => [r.envelope_id, r.period_cents ?? 0])),
    allTime: new Map(rows.map((r) => [r.envelope_id, r.all_time_cents ?? 0])),
  };
}

export async function getEnvelopeSummaries(
  db: AppDb,
  period: string,
  opts: { includeArchived?: boolean; envelopeId?: string } = {},
): Promise<BudgetEnvelopeSummary[]> {
  const [allEnvelopes, histories, plans, spent] = await Promise.all([
    listEnvelopes(db, opts),
    listAmountHistories(db),
    listSavingsPlans(db, { includeArchived: true }),
    getSpentByEnvelope(db, period),
  ]);
  const envelopes = opts.envelopeId ? allEnvelopes.filter((e) => e.id === opts.envelopeId) : allEnvelopes;
  return envelopes.map((envelope) => {
    const amountCents = envelopeAmountForPeriod(envelope, histories.get(envelope.id) ?? [], period);
    const frozenCents = plans
      .filter((plan) => plan.sourceEnvelopeId === envelope.id)
      .reduce((total, plan) => total + planFreezeForPeriod(plan, period), 0);
    const spentCents =
      (envelope.kind === 'special' ? spent.allTime : spent.monthly).get(envelope.id) ?? 0;
    return {
      envelope,
      amountCents,
      frozenCents,
      spentCents,
      ...envelopeBalance(amountCents, frozenCents, spentCents),
    };
  });
}

/** One budget's summary for a month (archived budgets included), or `null` if it was deleted. */
export async function getEnvelopeSummary(
  db: AppDb,
  id: string,
  period: string,
): Promise<BudgetEnvelopeSummary | null> {
  const [summary] = await getEnvelopeSummaries(db, period, { includeArchived: true, envelopeId: id });
  return summary ?? null;
}

// ---------------------------------------------------------------------------
// Savings plans
// ---------------------------------------------------------------------------

export async function listSavingsPlans(
  db: AppDb,
  opts: { includeArchived?: boolean } = {},
): Promise<SavingsPlan[]> {
  const rows = await db.getAllAsync<PlanRow>(
    `SELECT ${PLAN_COLUMNS} FROM savings_plans
     ${opts.includeArchived ? '' : 'WHERE is_archived = 0'}
     ORDER BY is_archived ASC, sort_index ASC, created_at ASC`,
  );
  return rows.map(toPlan);
}

export async function getSavingsPlan(db: AppDb, id: string): Promise<SavingsPlan | null> {
  const row = await db.getFirstAsync<PlanRow>(
    `SELECT ${PLAN_COLUMNS} FROM savings_plans WHERE id = ?`,
    [id],
  );
  return row ? toPlan(row) : null;
}

/**
 * Plans keep their target, monthly freeze, and source budget once started (progress is
 * derived from them); only the descriptive fields are editable.
 */
export async function updateSavingsPlanDetails(
  db: AppDb,
  id: string,
  details: { name: string; icon: string; description: string | null },
): Promise<void> {
  await db.runAsync(
    'UPDATE savings_plans SET name = ?, icon = ?, description = ?, updated_at = ? WHERE id = ?',
    [details.name.trim(), details.icon, details.description?.trim() || null, new Date().toISOString(), id],
  );
}

export type CreateSavingsPlanInput = {
  name: string;
  icon: string;
  description: string | null;
  sourceEnvelopeId: string;
  targetCents: number;
  monthlyCents: number;
  startPeriod: string; // YYYY-MM
};

export async function createSavingsPlan(db: AppDb, input: CreateSavingsPlanInput): Promise<string> {
  const id = newId('plan');
  const now = new Date().toISOString();
  await db.withTransactionAsync(async () => {
    const next = await db.getFirstAsync<{ next_index: number }>(
      'SELECT COALESCE(MAX(sort_index) + 1, 0) AS next_index FROM savings_plans',
    );
    await db.runAsync(
      `INSERT INTO savings_plans (
         id, name, icon, description, source_envelope_id, target_cents, monthly_cents,
         start_period, status, ended_period, is_archived, sort_index, created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'active', NULL, 0, ?, ?, ?)`,
      [
        id,
        input.name.trim(),
        input.icon,
        input.description?.trim() || null,
        input.sourceEnvelopeId,
        input.targetCents,
        input.monthlyCents,
        input.startPeriod,
        next?.next_index ?? 0,
        now,
        now,
      ],
    );
  });
  return id;
}

/**
 * Ends a plan as completed or cancelled. Freezing stops from `period` (inclusive),
 * so the current month's frozen amount returns to the source budget.
 */
export async function endSavingsPlan(
  db: AppDb,
  id: string,
  status: Exclude<SavingsPlanStatus, 'active'>,
  period: string,
): Promise<void> {
  await db.runAsync(
    `UPDATE savings_plans
     SET status = ?,
         ended_period = CASE WHEN ? < start_period THEN start_period ELSE ? END,
         updated_at = ?
     WHERE id = ? AND status = 'active'`,
    [status, period, period, new Date().toISOString(), id],
  );
}

/** Only completed or ended plans can be archived; active plans are still freezing money. */
export async function setSavingsPlanArchived(db: AppDb, id: string, archived: boolean): Promise<void> {
  if (archived) {
    const plan = await getSavingsPlan(db, id);
    if (plan?.status === 'active') throw new Error('plan_is_active');
  }
  await db.runAsync('UPDATE savings_plans SET is_archived = ?, updated_at = ? WHERE id = ?', [
    archived ? 1 : 0,
    new Date().toISOString(),
    id,
  ]);
}

export async function reorderSavingsPlans(db: AppDb, orderedIds: readonly string[]): Promise<void> {
  await db.withTransactionAsync(async () => {
    for (const [index, id] of orderedIds.entries()) {
      await db.runAsync('UPDATE savings_plans SET sort_index = ? WHERE id = ?', [index, id]);
    }
  });
}

export async function getSavingsPlanSummaries(
  db: AppDb,
  period: string,
  opts: { includeArchived?: boolean } = {},
): Promise<SavingsPlanSummary[]> {
  const [plans, envelopes] = await Promise.all([
    listSavingsPlans(db, opts),
    listEnvelopes(db, { includeArchived: true }),
  ]);
  const byId = new Map(envelopes.map((e) => [e.id, e]));
  return plans.map((plan) => ({
    plan,
    sourceEnvelopeName: byId.get(plan.sourceEnvelopeId)?.name ?? '',
    currency: byId.get(plan.sourceEnvelopeId)?.currency ?? 'CNY',
    progress: planProgress(plan, period),
    currentFreezeCents: planFreezeForPeriod(plan, period),
  }));
}

// ---------------------------------------------------------------------------
// Budget tab
// ---------------------------------------------------------------------------

/** 结余: income minus expenses for the month. Balance adjustments and transfers are excluded. */
export async function getMonthBalanceCents(db: AppDb, period: string): Promise<number> {
  const row = await db.getFirstAsync<{ balance_cents: number | null }>(
    `SELECT ${sumCents(`CASE WHEN type = 'income' THEN display_cents
                             WHEN type = 'expense' THEN -display_cents
                             ELSE 0 END`)} AS balance_cents
     FROM transactions_converted
     WHERE date >= ? AND date < ?`,
    [monthStartIso(period), monthStartIso(nextMonth(period))],
  );
  return row?.balance_cents ?? 0;
}

export async function countArchived(db: AppDb): Promise<number> {
  const row = await db.getFirstAsync<{ n: number }>(
    `SELECT (SELECT COUNT(*) FROM budget_envelopes WHERE is_archived = 1)
          + (SELECT COUNT(*) FROM savings_plans WHERE is_archived = 1) AS n`,
  );
  return row?.n ?? 0;
}

export async function getBudgetTabSummary(db: AppDb, period: string): Promise<BudgetTabSummary> {
  const [balanceCents, envelopes, plans, archivedCount, { display, rates }] = await Promise.all([
    getMonthBalanceCents(db, period),
    getEnvelopeSummaries(db, period),
    getSavingsPlanSummaries(db, period),
    countArchived(db),
    getCurrencySettings(db),
  ]);
  return {
    period,
    displayCurrency: display,
    balanceCents,
    // Each plan saves in its budget's currency; the total is in the 统计货币.
    plansSavedCents: plansSavedIn(plans, period, display, rates),
    envelopes,
    plans,
    archivedCount,
  };
}
