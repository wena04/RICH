import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { BudgetEnvelopeSummary } from '../domain/types';
import { budgetAlert as alertFor, periodLabel } from '../features/budgets/alerts';

const budgetAlert = (a: BudgetEnvelopeSummary, b: BudgetEnvelopeSummary) => alertFor(a, b, '2026-11', '2026-11');

const summary = (spentCents: number, amountCents = 100000, kind: 'monthly' | 'special' = 'monthly'): BudgetEnvelopeSummary =>
  ({
    envelope: { name: '吃饭', kind, currency: 'CNY' },
    amountCents,
    frozenCents: 0,
    availableCents: amountCents,
    spentCents,
    remainingCents: amountCents - spentCents,
  }) as unknown as BudgetEnvelopeSummary;

describe('预算提醒', () => {
  it('warns once when a budget passes 80%', () => {
    assert.deepEqual(budgetAlert(summary(70000), summary(85000)), { title: '预算快用完了', message: '「吃饭」本月已用 85%，还剩 ¥150.00。' });
    assert.equal(budgetAlert(summary(85000), summary(90000)), null); // already past 80%
    assert.equal(budgetAlert(summary(10000), summary(70000)), null);
  });

  it('warns when it goes over, even straight from below 80%', () => {
    assert.deepEqual(budgetAlert(summary(50000), summary(102000)), { title: '预算超支', message: '「吃饭」本月已超支 ¥20.00。' });
    assert.equal(budgetAlert(summary(102000), summary(110000)), null); // already over
    assert.deepEqual(budgetAlert(summary(90000, 100000, 'special'), summary(100100, 100000, 'special')), {
      title: '预算超支',
      message: '「吃饭」已超支 ¥1.00。',
    });
  });

  it('compares exact amounts: 79.6% has not reached 80%', () => {
    assert.equal(budgetAlert(summary(79600), summary(79900))?.title, undefined);
    assert.equal(budgetAlert(summary(79600), summary(89500))?.message, '「吃饭」本月已用 89%，还剩 ¥105.00。');
  });

  it('names the month the record counts in', () => {
    assert.equal(periodLabel('2026-11', '2026-11'), '本月');
    assert.equal(periodLabel('2026-09', '2026-11'), '9月');
    assert.equal(periodLabel('2025-09', '2026-11'), '2025年9月');
    assert.equal(alertFor(summary(50000), summary(102000), '2026-09', '2026-11')?.message, '「吃饭」9月已超支 ¥20.00。');
  });

  it('says nothing when spending goes down', () => {
    assert.equal(budgetAlert(summary(110000), summary(60000)), null);
  });
});

describe('预算提醒 around a change', () => {
  it('compares the budget before and after, and stays quiet when turned off', async () => {
    const { migrateDb } = await import('../db/migrate');
    const { ensureAtLeastOneAccount } = await import('../db/repo/accounts');
    const { getCategoryByName } = await import('../db/repo/categories');
    const { assignTransactionToEnvelope, createEnvelope } = await import('../db/repo/envelopes');
    const { setMeta } = await import('../db/repo/meta');
    const { createTransaction } = await import('../db/repo/transactions');
    const { ensureStarterTaxonomy } = await import('../db/starter');
    const { BUDGET_ALERTS_KEY, withBudgetAlert } = await import('../features/budgets/alerts');
    const { createTestDb } = await import('./helpers/sqljsDb');
    const db = await createTestDb();
    await migrateDb(db);
    await ensureStarterTaxonomy(db);
    const account = await ensureAtLeastOneAccount(db);
    const food = (await getCategoryByName(db, '餐饮'))!;
    const envelope = await createEnvelope(db, { kind: 'monthly', name: '吃饭', icon: '🍚', description: null, amountCents: 10000, startPeriod: '2026-11' });
    for (const [id, cents] of [['a', 8500], ['b', 2000], ['c', 500]] as const) {
      await createTransaction(db, { id, type: 'expense', amountCents: cents, date: '2026-11-20', accountId: account.id, categoryId: food.id, subcategoryId: null, note: null });
    }
    const assign = (id: string) => withBudgetAlert(db, envelope, '2026-11', () => assignTransactionToEnvelope(db, id, envelope));
    assert.equal((await assign('a'))?.title, '预算快用完了');
    assert.equal((await assign('b'))?.message, '「吃饭」本月已超支 ¥5.00。');
    await setMeta(db, BUDGET_ALERTS_KEY, '0');
    assert.equal(await withBudgetAlert(db, envelope, '2026-11', () => assignTransactionToEnvelope(db, 'c', envelope)), null);
    assert.equal(await withBudgetAlert(db, null, '2026-11', async () => undefined), null);
  });
});
