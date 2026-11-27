import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { migrateDb } from '../db/migrate';
import { createAccount, listAccountsWithBalances, updateAccount } from '../db/repo/accounts';
import { getCategoryByName } from '../db/repo/categories';
import { getCurrencySettings, listCurrenciesInUse, setDisplayCurrency, setRate } from '../db/repo/currency';
import { assignTransactionToEnvelope, createEnvelope, getBudgetTabSummary, getEnvelopeSummaries } from '../db/repo/envelopes';
import { createTransaction, createTransfer, getTransfer, listTransactions } from '../db/repo/transactions';
import { ensureStarterTaxonomy } from '../db/starter';
import { DEFAULT_RATES, convertCents, currencyFrom, formatMoney } from '../domain/currency';
import { getMonthTotalsAllTime } from '../features/budgets/balanceHistory';
import { getMonthlyTotals } from '../features/charts/aggregations';
import { getCategoryBreakdown } from '../features/charts/breakdown';
import { createTestDb } from './helpers/sqljsDb';

async function setup() {
  const db = await createTestDb();
  await migrateDb(db);
  await ensureStarterTaxonomy(db);
  const food = (await getCategoryByName(db, '餐饮'))!;
  const cny = await createAccount(db, { name: '招商银行', type: 'bank' });
  const usd = await createAccount(db, { name: 'Chase', type: 'bank', currency: 'USD' });
  let n = 0;
  const spend = (accountId: string, amountCents: number, date = '2026-11-10') =>
    createTransaction(db, { id: `t${++n}`, type: 'expense', amountCents, date, accountId, categoryId: food.id, subcategoryId: null, note: null });
  return { db, food, cny, usd, spend };
}

describe('currencies', () => {
  it('formats and converts amounts', () => {
    assert.equal(formatMoney(1230, 'USD'), '$12.30');
    assert.equal(formatMoney(-500, 'HKD', { space: true, sign: '−' }), '−HK$ 5.00');
    assert.equal(convertCents(1000, 'USD', 'CNY', DEFAULT_RATES), 7100);
    assert.equal(convertCents(7100, 'CNY', 'USD', DEFAULT_RATES), 1000);
    assert.equal(convertCents(1234, 'CNY', 'CNY', DEFAULT_RATES), 1234);
    assert.equal(currencyFrom('XYZ'), 'CNY');
  });

  it('keeps earlier accounts in 人民币 and seeds editable rates', async () => {
    const { db, cny, usd } = await setup();
    assert.equal(cny.currency, 'CNY');
    const settings = await getCurrencySettings(db);
    assert.equal(settings.display, 'CNY');
    assert.equal(settings.rates.USD, 7.1);
    await setRate(db, 'USD', 7.25);
    assert.equal((await getCurrencySettings(db)).rates.USD, 7.25);
    await setRate(db, 'CNY', 3); // 人民币 stays 1
    assert.equal((await getCurrencySettings(db)).rates.CNY, 1);
    assert.deepEqual(await listCurrenciesInUse(db), ['CNY', 'USD']);
    const listed = (await listTransactions(db)).length;
    assert.equal(listed, 0);
    assert.equal((await listAccountsWithBalances(db)).find((a) => a.id === usd.id)?.currency, 'USD');
  });

  it('adds records across currencies in the 统计货币', async () => {
    const { db, cny, usd, spend } = await setup();
    await spend(cny.id, 7100); // ¥71
    await spend(usd.id, 1000); // $10 = ¥71
    const [rows] = [await listTransactions(db)];
    assert.deepEqual(rows.map((r) => r.account.currency).sort(), ['CNY', 'USD']);

    const nov = async () => (await getMonthlyTotals(db, { monthsBack: 1, endMonthInclusive: '2026-11' }))[0].expenseCents;
    assert.equal(await nov(), 14200);
    assert.equal((await getMonthTotalsAllTime(db))[0].expenseCents, 14200);
    assert.equal((await getCategoryBreakdown(db, { type: 'expense' })).totalCents, 14200);

    await setDisplayCurrency(db, 'USD');
    assert.equal(await nov(), 2000);
    assert.equal((await getBudgetTabSummary(db, '2026-11')).balanceCents, -2000);
    assert.equal((await getBudgetTabSummary(db, '2026-11')).displayCurrency, 'USD');

    await setRate(db, 'USD', 7.0);
    assert.equal(await nov(), 2014); // ¥71 → $10.14, plus $10
    // Balances stay in each account's own currency.
    const balances = Object.fromEntries((await listAccountsWithBalances(db)).map((a) => [a.name, a.balanceCents]));
    assert.deepEqual(balances, { Chase: -1000, 招商银行: -7100 });
  });

  it('keeps a budget in its own currency, whatever the 统计货币 becomes', async () => {
    const { db, usd, spend } = await setup();
    const envelope = await createEnvelope(db, {
      kind: 'monthly', name: '吃饭', icon: '🍚', description: null, amountCents: 100000, startPeriod: '2026-11',
    });
    await spend(usd.id, 1000);
    await assignTransactionToEnvelope(db, 't1', envelope);
    const summary = async () => (await getEnvelopeSummaries(db, '2026-11'))[0];
    assert.equal((await summary()).envelope.currency, 'CNY');
    assert.equal((await summary()).spentCents, 7100);
    await setDisplayCurrency(db, 'USD');
    assert.equal((await summary()).spentCents, 7100); // still ¥
    assert.equal((await getCategoryBreakdown(db, { type: 'expense', envelopeId: envelope, currency: 'CNY' })).totalCents, 7100);
    // A budget made now starts in the 统计货币.
    await createEnvelope(db, { kind: 'monthly', name: 'Fun', icon: '🎉', description: null, amountCents: 5000, startPeriod: '2026-11' });
    assert.deepEqual((await getEnvelopeSummaries(db, '2026-11')).map((e) => e.envelope.currency), ['CNY', 'USD']);
  });

  it('moves money between currencies with an amount on each side', async () => {
    const { db, cny, usd } = await setup();
    const groupId = await createTransfer(db, {
      fromAccountId: usd.id, toAccountId: cny.id, amountCents: 10000, toAmountCents: 70800, date: '2026-11-10', note: null,
    });
    const transfer = await getTransfer(db, groupId);
    assert.equal(transfer?.amountCents, 10000);
    assert.equal(transfer?.toAmountCents, 70800);
    const balances = Object.fromEntries((await listAccountsWithBalances(db)).map((a) => [a.name, a.balanceCents]));
    assert.deepEqual(balances, { Chase: -10000, 招商银行: 70800 });
    await assert.rejects(
      createTransfer(db, { fromAccountId: usd.id, toAccountId: cny.id, amountCents: 100, toAmountCents: 0, date: '2026-11-10', note: null }),
      /transfer_amount_invalid/,
    );
  });

  it('relabels an account when its currency is changed', async () => {
    const { db, cny, spend } = await setup();
    await spend(cny.id, 500);
    await updateAccount(db, { id: cny.id, name: '招商银行', type: 'bank', currency: 'HKD' });
    const account = (await listAccountsWithBalances(db)).find((a) => a.id === cny.id);
    assert.equal(account?.currency, 'HKD');
    assert.equal(account?.balanceCents, -500);
    await updateAccount(db, { id: cny.id, name: '招行', type: 'bank' }); // left out: kept
    assert.equal((await listAccountsWithBalances(db)).find((a) => a.id === cny.id)?.currency, 'HKD');
  });

  it('totals the same in SQL and on screen: each record is rounded once', async () => {
    const { db, cny, spend } = await setup();
    for (let i = 0; i < 7; i++) await spend(cny.id, 10); // ¥0.10 each
    await setDisplayCurrency(db, 'USD');
    const { rates } = await getCurrencySettings(db);
    const onScreen = (await listTransactions(db)).reduce(
      (sum, r) => sum + convertCents(r.amountCents, r.account.currency, 'USD', rates),
      0,
    );
    const nov = (await getMonthlyTotals(db, { monthsBack: 1, endMonthInclusive: '2026-11' }))[0].expenseCents;
    assert.equal(onScreen, 7); // 7 × round(1.41) cents
    assert.equal(nov, onScreen);
    assert.equal((await getCategoryBreakdown(db, { type: 'expense' })).totalCents, onScreen);
    assert.equal(-(await getBudgetTabSummary(db, '2026-11')).balanceCents, onScreen);
  });

  it('only lets the two sides of a transfer differ between currencies', async () => {
    const { db, cny, usd } = await setup();
    const other = await createAccount(db, { name: '现金', type: 'cash' });
    const now = new Date().toISOString();
    const pair = async (group: string, from: string, to: string, out: number, into: number) => {
      for (const [id, account, cents] of [[`${group}o`, from, -out], [`${group}i`, to, into]] as const) {
        await db.runAsync(
          `INSERT INTO transactions (id, type, amount_cents, date, account_id, note, transfer_group_id, created_at, updated_at)
           VALUES (?, 'balance_adjustment', ?, '2026-11-10', ?, NULL, ?, ?, ?)`,
          [id, cents, account, group, now, now],
        );
      }
    };
    await pair('g1', cny.id, other.id, 100, 80); // same currency, mismatched: not a transfer
    assert.equal(await getTransfer(db, 'g1'), null);
    await pair('g2', cny.id, usd.id, 100, 100); // relabelled later: kept as recorded
    assert.equal((await getTransfer(db, 'g2'))?.toAmountCents, 100);
  });

  it('adds up plan savings in one currency from each budget\'s own', async () => {
    const { plansSavedIn } = await import('../features/budgets/envelopes');
    const plan = (currency: 'CNY' | 'USD') => ({
      plan: { status: 'active', isArchived: false, startPeriod: '2026-09', monthlyCents: 1000, targetCents: 3000, endedPeriod: null },
      currency,
    });
    // Two months saved each (September and October): ¥20 + $20 = ¥162.
    assert.equal(plansSavedIn([plan('CNY'), plan('USD')] as never, '2026-11', 'CNY', DEFAULT_RATES), 16200);
  });
});
