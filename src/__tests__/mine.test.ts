import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { migrateDb } from '../db/migrate';
import { ensureAtLeastOneAccount } from '../db/repo/accounts';
import { getCategoryByName } from '../db/repo/categories';
import { createTransaction } from '../db/repo/transactions';
import { ensureStarterTaxonomy } from '../db/starter';
import type { BudgetEnvelopeSummary, SavingsPlanSummary } from '../domain/types';
import { daysKeeping, getMineSummary, summarizeMine } from '../features/mine/summary';
import { createTestDb } from './helpers/sqljsDb';

const envelope = (remainingCents: number, isArchived = false) =>
  ({ envelope: { isArchived }, remainingCents }) as unknown as BudgetEnvelopeSummary;
const plan = (status: string, isFullyFunded: boolean, isArchived = false) =>
  ({ plan: { status, isArchived }, progress: { isFullyFunded } }) as unknown as SavingsPlanSummary;

describe('我的 summary', () => {
  it('counts 记账 days from the first record, inclusive', () => {
    assert.equal(daysKeeping('2026-11-23', '2026-11-23'), 1);
    assert.equal(daysKeeping('2026-11-01', '2026-11-23'), 23);
    assert.equal(daysKeeping('2025-11-23', '2026-11-23'), 366);
    assert.equal(daysKeeping(null, '2026-11-23'), 1);
    assert.equal(daysKeeping('2027-01-01', '2026-11-23'), 1); // a future-dated first record
  });

  it('rates the share of budgets not overspent, ignoring archived ones', () => {
    const s = summarizeMine([envelope(100), envelope(0), envelope(-1), envelope(-500, true)], [], 9);
    assert.equal(s.budgetCount, 3);
    assert.equal(s.withinBudgetPercent, 67);
    assert.equal(summarizeMine([], [], 1).withinBudgetPercent, 0);
  });

  it('counts plans in progress and plans that finished saving', () => {
    const s = summarizeMine([], [plan('active', false), plan('active', true), plan('completed', true, true), plan('cancelled', false, true)], 1);
    assert.equal(s.planCount, 2);
    assert.equal(s.plansCompleted, 2);
  });

  it('reads the first record date from the database', async () => {
    const db = await createTestDb();
    await migrateDb(db);
    await ensureStarterTaxonomy(db);
    const account = await ensureAtLeastOneAccount(db);
    assert.equal((await getMineSummary(db, '2026-11', '2026-11-23')).days, 1);
    const food = await getCategoryByName(db, '餐饮');
    for (const [id, date] of [['a', '2026-11-20'], ['b', '2026-11-03']] as const) {
      await createTransaction(db, { id, type: 'expense', amountCents: 100, date, accountId: account.id, categoryId: food!.id, subcategoryId: null, note: null });
    }
    const s = await getMineSummary(db, '2026-11', '2026-11-23');
    assert.equal(s.days, 21);
    assert.equal(s.budgetCount, 0);
    assert.equal(s.planCount, 0);
  });
});

describe('记账提醒 time', () => {
  it('round-trips HH:MM and rejects anything else', async () => {
    const { formatReminderTime, parseReminderTime } = await import('../features/reminder/time');
    assert.deepEqual(parseReminderTime('21:05'), { hour: 21, minute: 5 });
    assert.equal(formatReminderTime({ hour: 7, minute: 0 }), '07:00');
    for (const bad of ['', null, '24:00', '9:00', '12:60', 'x']) assert.equal(parseReminderTime(bad), null, String(bad));
  });
});

describe('记账提醒 launch sync', () => {
  it('reschedules, cancels or leaves the system schedule alone', async () => {
    const { reminderSyncAction } = await import('../features/reminder/time');
    const nine = { hour: 21, minute: 0 };
    assert.equal(reminderSyncAction(nine, ['21:00'], true), 'keep');
    assert.equal(reminderSyncAction(nine, [], true), 'schedule'); // restored backup or reinstall
    assert.equal(reminderSyncAction(nine, ['08:30'], true), 'schedule'); // time changed elsewhere
    assert.equal(reminderSyncAction(nine, ['21:00', '21:00'], true), 'schedule'); // duplicates
    assert.equal(reminderSyncAction(nine, [], false), 'blocked'); // notifications turned off in 设置
    assert.equal(reminderSyncAction(null, ['21:00'], true), 'cancel');
    assert.equal(reminderSyncAction(null, [], false), 'keep');
  });
});
