import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { migrateDb } from '../db/migrate';
import { ensureAtLeastOneAccount, listAccountsWithBalances } from '../db/repo/accounts';
import { getCategoryByName } from '../db/repo/categories';
import { createTransaction } from '../db/repo/transactions';
import { ensureStarterTaxonomy } from '../db/starter';
import { buildBalanceHistory, getMonthTotalsAllTime } from '../features/budgets/balanceHistory';
import { createTestDb } from './helpers/sqljsDb';

describe('本月结余 history', () => {
  it('lists every month back to the first record, newest first, grouped by year', () => {
    const history = buildBalanceHistory(
      [
        { month: '2025-11', incomeCents: 10000, expenseCents: 2500 },
        { month: '2026-01', incomeCents: 0, expenseCents: 1000 },
        { month: '2026-02', incomeCents: 20000, expenseCents: 0 },
        { month: '2026-04', incomeCents: 999, expenseCents: 0 }, // after this month: left out
      ],
      '2026-02',
    );
    assert.equal(history.monthBalanceCents, 20000);
    assert.equal(history.cumulativeCents, 10000 - 2500 - 1000 + 20000);
    assert.deepEqual(
      history.years.map((y) => [y.year, y.balanceCents, y.months.map((m) => m.month)]),
      [
        [2026, 19000, ['2026-02', '2026-01']],
        [2025, 7500, ['2025-12', '2025-11']],
      ],
    );
    assert.deepEqual(history.years[1].months[0], { month: '2025-12', incomeCents: 0, expenseCents: 0, balanceCents: 0 });
  });

  it('shows this month alone when there are no records', () => {
    const history = buildBalanceHistory([], '2026-11');
    assert.equal(history.cumulativeCents, 0);
    assert.deepEqual(history.years, [
      { year: 2026, balanceCents: 0, months: [{ month: '2026-11', incomeCents: 0, expenseCents: 0, balanceCents: 0 }] },
    ]);
  });

  it('totals income and expense per month and ignores balance adjustments', async () => {
    const db = await createTestDb();
    await migrateDb(db);
    await ensureAtLeastOneAccount(db);
    await ensureStarterTaxonomy(db);
    const [cash] = await listAccountsWithBalances(db);
    const food = await getCategoryByName(db, '餐饮');
    const salary = await getCategoryByName(db, '工资');
    assert.ok(food && salary);
    const base = { accountId: cash.id, subcategoryId: null, note: null };
    await createTransaction(db, { ...base, id: 'a', type: 'expense', amountCents: 1200, date: '2026-10-03', categoryId: food.id });
    await createTransaction(db, { ...base, id: 'b', type: 'income', amountCents: 50000, date: '2026-10-09', categoryId: salary.id });
    await createTransaction(db, { ...base, id: 'c', type: 'expense', amountCents: 300, date: '2026-11-01', categoryId: food.id });
    await createTransaction(db, { ...base, id: 'd', type: 'balance_adjustment', amountCents: -7000, date: '2026-11-02', categoryId: null });
    assert.deepEqual(await getMonthTotalsAllTime(db), [
      { month: '2026-10', incomeCents: 50000, expenseCents: 1200 },
      { month: '2026-11', incomeCents: 0, expenseCents: 300 },
    ]);
  });
});

describe('本月结余 history guards', () => {
  it('ignores malformed months instead of looping', () => {
    const history = buildBalanceHistory(
      [
        { month: '', incomeCents: 100, expenseCents: 0 },
        { month: '2026-1', incomeCents: 100, expenseCents: 0 },
        { month: '2026-10', incomeCents: 500, expenseCents: 0 },
      ],
      '2026-11',
    );
    assert.deepEqual(history.years[0].months.map((m) => m.month), ['2026-11', '2026-10']);
    assert.equal(history.cumulativeCents, 500);
  });
});
