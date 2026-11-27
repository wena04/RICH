import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { migrateDb } from '../db/migrate';
import { createAccount, ensureAtLeastOneAccount } from '../db/repo/accounts';
import { getCategoryByName } from '../db/repo/categories';
import { createTransaction } from '../db/repo/transactions';
import { ensureStarterTaxonomy } from '../db/starter';
import { getAnnualSummary, listRecordYears, monthsElapsed, percentChange } from '../features/annual/summary';
import { createTestDb } from './helpers/sqljsDb';

describe('年度账单', () => {
  it('counts the months a year has had and compares with the year before', () => {
    assert.equal(monthsElapsed(2025, '2026-11-26'), 12);
    assert.equal(monthsElapsed(2026, '2026-11-26'), 11);
    assert.equal(monthsElapsed(2027, '2026-11-26'), 0);
    assert.equal(percentChange(12000, 10000), 20);
    assert.equal(percentChange(8000, 10000), -20);
    assert.equal(percentChange(5000, 0), null);
    assert.equal(percentChange(5000, null), null);
  });

  it('sums the year in the 统计货币 and finds its highlights', async () => {
    const db = await createTestDb();
    await migrateDb(db);
    await ensureStarterTaxonomy(db);
    const cash = await ensureAtLeastOneAccount(db);
    const chase = await createAccount(db, { name: 'Chase', type: 'bank', currency: 'USD' });
    const food = (await getCategoryByName(db, '餐饮'))!;
    const rent = (await getCategoryByName(db, '住房'))!;
    const salary = (await getCategoryByName(db, '工资'))!;
    let n = 0;
    const add = (type: 'expense' | 'income', cents: number, date: string, categoryId: string, accountId = cash.id, note: string | null = null) =>
      createTransaction(db, { id: `t${++n}`, type, amountCents: cents, date, accountId, categoryId, subcategoryId: null, note });
    await add('expense', 3000, '2026-01-05', food.id);
    await add('expense', 2000, '2026-01-06', food.id);
    await add('expense', 2000, '2026-03-01', food.id, cash.id);
    await add('expense', 50000, '2026-03-01', rent.id, chase.id, 'Rent'); // $500 = ¥3550
    await add('income', 800000, '2026-02-15', salary.id);
    await add('expense', 9900, '2025-12-31', food.id); // last year
    await add('expense', 100, '2027-01-01', food.id); // next year

    const s = await getAnnualSummary(db, 2026, '2026-11-26');
    assert.equal(s.expenseCents, 3000 + 2000 + 2000 + 355000);
    assert.equal(s.incomeCents, 800000);
    assert.equal(s.balanceCents, 800000 - 362000);
    assert.equal(s.recordCount, 5);
    assert.equal(s.recordDays, 4);
    assert.equal(s.months.length, 12);
    assert.equal(s.topMonth?.month, '2026-03');
    assert.equal(s.biggestExpense?.title, 'Rent');
    assert.equal(s.biggestExpense?.currency, 'USD');
    assert.equal(s.biggestExpense?.amountCents, 50000);
    assert.deepEqual(s.favourite, { name: '餐饮', icon: food.icon ?? null, count: 3 });
    assert.equal(s.monthlyAverageCents, Math.round(362000 / 11));
    assert.deepEqual(s.previous, { incomeCents: 0, expenseCents: 9900 });
    assert.deepEqual(await listRecordYears(db), [2025, 2026, 2027]);

    const empty = await getAnnualSummary(db, 2020, '2026-11-26');
    assert.equal(empty.recordCount, 0);
    assert.equal(empty.topMonth, null);
    assert.equal(empty.biggestExpense, null);
    assert.equal(empty.previous, null);
  });
});
