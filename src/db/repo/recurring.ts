import { type CurrencyCode, currencyFrom } from '@/src/domain/currency';
import { type Frequency, dueOccurrences, firstIndexOnOrAfter, occurrenceDate } from '@/src/features/recurring/schedule';
import { newId } from '@/src/utils/id';

import type { AppDb } from '../db';

export type RecurringInput = {
  type: 'expense' | 'income';
  amountCents: number;
  accountId: string;
  categoryId: string;
  subcategoryId: string | null;
  note: string | null;
  frequency: Frequency;
  /** The first occurrence (YYYY-MM-DD); in the past, the missed ones are made too. */
  startDate: string;
};

export type RecurringRule = RecurringInput & { id: string; nextIndex: number; isPaused: boolean };

export type RecurringRuleListItem = RecurringRule & {
  accountName: string;
  currency: CurrencyCode;
  categoryName: string;
  categoryIcon: string | null;
  subcategoryName: string | null;
  /** The next record it will make. */
  nextDate: string;
};

type Row = {
  id: string;
  type: 'expense' | 'income';
  amount_cents: number;
  account_id: string;
  category_id: string;
  subcategory_id: string | null;
  note: string | null;
  frequency: Frequency;
  start_date: string;
  next_index: number;
  is_paused: number;
};

const COLUMNS = `r.id, r.type, r.amount_cents, r.account_id, r.category_id, r.subcategory_id, r.note,
  r.frequency, r.start_date, r.next_index, r.is_paused`;

function toRule(r: Row): RecurringRule {
  return {
    id: r.id,
    type: r.type,
    amountCents: r.amount_cents,
    accountId: r.account_id,
    categoryId: r.category_id,
    subcategoryId: r.subcategory_id,
    note: r.note,
    frequency: r.frequency,
    startDate: r.start_date,
    nextIndex: r.next_index,
    isPaused: r.is_paused === 1,
  };
}

/** Rejects what the records it makes would reject: a wrong-kind category or a stray subcategory. */
async function validate(db: AppDb, input: RecurringInput): Promise<void> {
  if (!Number.isSafeInteger(input.amountCents) || input.amountCents <= 0) throw new Error('recurring_amount_invalid');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.startDate)) throw new Error('recurring_date_invalid');
  if (input.note != null && input.note.length > 100) throw new Error('recurring_note_too_long');
  const category = await db.getFirstAsync<{ kind: string }>('SELECT kind FROM categories WHERE id = ?', [input.categoryId]);
  if (!category || (category.kind !== 'both' && category.kind !== input.type)) throw new Error('recurring_category_invalid');
  if (input.subcategoryId) {
    const sub = await db.getFirstAsync<{ category_id: string }>('SELECT category_id FROM subcategories WHERE id = ?', [
      input.subcategoryId,
    ]);
    if (sub?.category_id !== input.categoryId) throw new Error('subcategory_not_in_category');
  }
}

export async function listRecurringRules(db: AppDb): Promise<RecurringRuleListItem[]> {
  const rows = await db.getAllAsync<
    Row & { account_name: string; currency: string; category_name: string; category_icon: string | null; subcategory_name: string | null }
  >(
    `SELECT ${COLUMNS}, a.name AS account_name, a.currency, c.name AS category_name, c.icon AS category_icon,
            s.name AS subcategory_name
     FROM recurring_rules r
     JOIN accounts a ON a.id = r.account_id
     JOIN categories c ON c.id = r.category_id
     LEFT JOIN subcategories s ON s.id = r.subcategory_id
     ORDER BY r.is_paused ASC, r.created_at ASC`,
  );
  return rows.map((r) => {
    const rule = toRule(r);
    return {
      ...rule,
      accountName: r.account_name,
      currency: currencyFrom(r.currency),
      categoryName: r.category_name,
      categoryIcon: r.category_icon,
      subcategoryName: r.subcategory_name,
      nextDate: occurrenceDate(rule.startDate, rule.frequency, rule.nextIndex),
    };
  });
}

export async function getRecurringRule(db: AppDb, id: string): Promise<RecurringRule | null> {
  const row = await db.getFirstAsync<Row>(`SELECT ${COLUMNS} FROM recurring_rules r WHERE r.id = ?`, [id]);
  return row ? toRule(row) : null;
}

export async function createRecurringRule(db: AppDb, input: RecurringInput): Promise<string> {
  await validate(db, input);
  const id = newId('rec');
  const now = new Date().toISOString();
  await db.runAsync(
    `INSERT INTO recurring_rules (
       id, type, amount_cents, account_id, category_id, subcategory_id, note, frequency, start_date,
       next_index, is_paused, created_at, updated_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?, ?)`,
    [id, input.type, input.amountCents, input.accountId, input.categoryId, input.subcategoryId, input.note?.trim() || null,
      input.frequency, input.startDate, now, now],
  );
  return id;
}

/**
 * Changes apply to the records still to come; the ones already made stay as they are. A new
 * schedule starts from `today` (nothing missed is made again).
 */
export async function updateRecurringRule(db: AppDb, id: string, input: RecurringInput, today: string): Promise<void> {
  await validate(db, input);
  const current = await getRecurringRule(db, id);
  if (!current) throw new Error('recurring_not_found');
  const rescheduled = current.startDate !== input.startDate || current.frequency !== input.frequency;
  // A rule that has made anything (even records since deleted) carries on from today; only one
  // that never ran starts from its first date.
  const nextIndex = !rescheduled
    ? current.nextIndex
    : current.nextIndex > 0
      ? firstIndexOnOrAfter(input.startDate, input.frequency, today)
      : 0;
  await db.runAsync(
    `UPDATE recurring_rules
     SET type = ?, amount_cents = ?, account_id = ?, category_id = ?, subcategory_id = ?, note = ?,
         frequency = ?, start_date = ?, next_index = ?, updated_at = ?
     WHERE id = ?`,
    [input.type, input.amountCents, input.accountId, input.categoryId, input.subcategoryId, input.note?.trim() || null,
      input.frequency, input.startDate, nextIndex, new Date().toISOString(), id],
  );
}

/** Paused rules make nothing; resuming carries on from `today` without making the missed ones. */
export async function setRecurringPaused(db: AppDb, id: string, paused: boolean, today: string): Promise<void> {
  const rule = await getRecurringRule(db, id);
  if (!rule) return;
  const nextIndex = paused ? rule.nextIndex : Math.max(rule.nextIndex, firstIndexOnOrAfter(rule.startDate, rule.frequency, today));
  await db.runAsync('UPDATE recurring_rules SET is_paused = ?, next_index = ?, updated_at = ? WHERE id = ?', [
    paused ? 1 : 0,
    nextIndex,
    new Date().toISOString(),
    id,
  ]);
}

/** Deletes the rule; the records it already made are kept (no longer linked to it). */
export async function deleteRecurringRule(db: AppDb, id: string): Promise<void> {
  await db.runAsync('DELETE FROM recurring_rules WHERE id = ?', [id]);
}

/** Makes `rule`'s records that are due through `today`; returns how many were made. */
async function runRule(db: AppDb, rule: RecurringRule, today: string): Promise<number> {
  const due = dueOccurrences(rule.startDate, rule.frequency, rule.nextIndex, today);
  if (!due.dates.length) return 0;
  let made = 0;
  await db.withTransactionAsync(async () => {
    const now = new Date().toISOString();
    for (const date of due.dates) {
      const result = await db.runAsync(
        `INSERT OR IGNORE INTO transactions (
           id, type, amount_cents, date, account_id, category_id, subcategory_id, note,
           recurring_rule_id, created_at, updated_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [newId('txn'), rule.type, rule.amountCents, date, rule.accountId, rule.categoryId, rule.subcategoryId, rule.note,
          rule.id, now, now],
      );
      made += result.changes;
    }
    await db.runAsync('UPDATE recurring_rules SET next_index = ? WHERE id = ?', [due.nextIndex, rule.id]);
  });
  return made;
}

// One run at a time (launch, coming back to the foreground, and saving a rule can overlap).
let running: Promise<unknown> = Promise.resolve();
function serially<T>(work: () => Promise<T>): Promise<T> {
  const next = running.then(work, work);
  running = next.catch(() => undefined);
  return next;
}

/**
 * Makes every record that's due through `today`, for every rule that isn't paused (or just `ruleId`),
 * and returns how many were made. Safe to run any number of times: a rule's record for a date is
 * made once. A rule that fails is logged and skipped; the others still run.
 */
export function runRecurringRules(db: AppDb, today: string, ruleId?: string): Promise<number> {
  return serially(async () => {
    const rows = await db.getAllAsync<Row>(
      `SELECT ${COLUMNS} FROM recurring_rules r WHERE r.is_paused = 0 ${ruleId ? 'AND r.id = ?' : ''}`,
      ruleId ? [ruleId] : [],
    );
    let made = 0;
    for (const rule of rows.map(toRule)) {
      try {
        made += await runRule(db, rule, today);
      } catch (error) {
        console.error(`Recurring rule ${rule.id} failed:`, error);
      }
    }
    return made;
  });
}
