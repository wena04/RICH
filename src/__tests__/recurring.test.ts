import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { migrateDb } from '../db/migrate';
import { canDeleteAccount, createAccount, listAccountsWithBalances } from '../db/repo/accounts';
import { canDeleteCategory, getCategoryByName } from '../db/repo/categories';
import {
  createRecurringRule,
  deleteRecurringRule,
  listRecurringRules,
  runRecurringRules,
  setRecurringPaused,
  updateRecurringRule,
} from '../db/repo/recurring';
import { deleteTransaction, listTransactions, updateTransaction, getTransaction } from '../db/repo/transactions';
import { ensureStarterTaxonomy } from '../db/starter';
import { createTestDb } from './helpers/sqljsDb';

async function setup() {
  const db = await createTestDb();
  await migrateDb(db);
  await ensureStarterTaxonomy(db);
  const rent = (await getCategoryByName(db, '住房'))!;
  const salary = (await getCategoryByName(db, '工资'))!;
  const bank = await createAccount(db, { name: '招商银行', type: 'bank' });
  const input = {
    type: 'expense' as const, amountCents: 180000, accountId: bank.id, categoryId: rent.id, subcategoryId: null,
    note: '房租', frequency: 'monthly' as const, startDate: '2026-09-01',
  };
  return { db, rent, salary, bank, input };
}

const dates = async (db: Awaited<ReturnType<typeof setup>>['db']) => (await listTransactions(db)).map((t) => t.date).sort();

describe('周期记账', () => {
  it('makes the missed records from the start date, once, however often it runs', async () => {
    const { db, input } = await setup();
    await createRecurringRule(db, input);
    assert.equal(await runRecurringRules(db, '2026-11-24'), 3);
    assert.equal(await runRecurringRules(db, '2026-11-24'), 0);
    assert.deepEqual(await dates(db), ['2026-09-01', '2026-10-01', '2026-11-01']);
    const [rule] = await listRecurringRules(db);
    assert.equal(rule.nextDate, '2026-12-01');
    assert.equal(await runRecurringRules(db, '2026-12-01'), 1);
    const [first] = await listTransactions(db);
    assert.equal(first.note, '房租');
    assert.equal(first.amountCents, 180000);
    assert.equal((await listAccountsWithBalances(db))[0].balanceCents, -720000);
  });

  it('pauses, and resumes from today without making the missed ones', async () => {
    const { db, input } = await setup();
    const id = await createRecurringRule(db, input);
    await runRecurringRules(db, '2026-09-15');
    await setRecurringPaused(db, id, true, '2026-09-15');
    assert.equal(await runRecurringRules(db, '2026-11-24'), 0);
    await setRecurringPaused(db, id, false, '2026-11-24');
    assert.equal((await listRecurringRules(db))[0].nextDate, '2026-12-01');
    assert.equal(await runRecurringRules(db, '2026-12-01'), 1);
    assert.deepEqual(await dates(db), ['2026-09-01', '2026-12-01']);
  });

  it('applies edits to the records still to come; a new schedule starts from today', async () => {
    const { db, input } = await setup();
    const id = await createRecurringRule(db, input);
    await runRecurringRules(db, '2026-11-24');
    await updateRecurringRule(db, id, { ...input, amountCents: 200000 }, '2026-11-24');
    await runRecurringRules(db, '2026-12-01');
    assert.deepEqual((await listTransactions(db)).map((t) => t.amountCents), [200000, 180000, 180000, 180000]);
    await updateRecurringRule(db, id, { ...input, startDate: '2026-01-15' }, '2026-12-02');
    assert.equal((await listRecurringRules(db))[0].nextDate, '2026-12-15');
    assert.equal(await runRecurringRules(db, '2026-12-14'), 0);
  });

  it('checks the category kind and subcategory, and keeps records when a rule is deleted', async () => {
    const { db, salary, input } = await setup();
    await assert.rejects(createRecurringRule(db, { ...input, categoryId: salary.id }), /recurring_category_invalid/);
    await assert.rejects(createRecurringRule(db, { ...input, amountCents: 0 }), /recurring_amount_invalid/);
    const id = await createRecurringRule(db, { ...input, type: 'income', categoryId: salary.id, note: '工资' });
    await runRecurringRules(db, '2026-10-02');
    await deleteRecurringRule(db, id);
    assert.equal((await listTransactions(db)).length, 2);
    assert.equal((await listRecurringRules(db)).length, 0);
  });

  it('keeps an account or category in use while a rule needs it', async () => {
    const { db, rent, bank, input } = await setup();
    const id = await createRecurringRule(db, { ...input, startDate: '2027-01-01' }); // nothing made yet
    assert.equal(await canDeleteAccount(db, bank.id), false);
    assert.equal(await canDeleteCategory(db, rent.id), false);
    await deleteRecurringRule(db, id);
    assert.equal(await canDeleteAccount(db, bank.id), true);
  });

  it('lets a record moved to another day leave its rule, so the rule still makes that day', async () => {
    const { db, input } = await setup();
    await createRecurringRule(db, { ...input, frequency: 'weekly', startDate: '2026-11-10' });
    await runRecurringRules(db, '2026-11-18'); // 11-10 and 11-17
    const nov17 = (await listTransactions(db)).find((t) => t.date === '2026-11-17')!;
    const tx = (await getTransaction(db, nov17.id))!;
    await updateTransaction(db, { ...tx, date: '2026-11-24' }); // onto the next occurrence: no clash
    assert.equal(await runRecurringRules(db, '2026-11-24'), 1);
    assert.deepEqual(await dates(db), ['2026-11-10', '2026-11-24', '2026-11-24']);
  });

  it('keeps running the other rules when one fails, and one rule can run alone', async () => {
    const { db, salary, input } = await setup();
    const broken = await createRecurringRule(db, input);
    await createRecurringRule(db, { ...input, type: 'income', categoryId: salary.id, note: '工资' });
    // Corrupt the first rule so its records are rejected (a subcategory of another category).
    const other = await db.getFirstAsync<{ id: string }>('SELECT id FROM subcategories WHERE category_id != ? LIMIT 1', [input.categoryId]);
    await db.runAsync('UPDATE recurring_rules SET subcategory_id = ? WHERE id = ?', [other!.id, broken]);
    const original = console.error;
    console.error = () => undefined;
    try {
      assert.equal(await runRecurringRules(db, '2026-10-02'), 2); // the salary rule's Sep and Oct
    } finally {
      console.error = original;
    }
    assert.deepEqual((await listTransactions(db)).map((t) => t.note), ['工资', '工资']);
    const id = await createRecurringRule(db, { ...input, note: '订阅', startDate: '2026-10-01' });
    assert.equal(await runRecurringRules(db, '2026-11-24', id), 2);
  });

  it('never makes a record twice when runs overlap', async () => {
    const { db, input } = await setup();
    await createRecurringRule(db, input);
    const counts = await Promise.all([runRecurringRules(db, '2026-11-24'), runRecurringRules(db, '2026-11-24')]);
    assert.equal(counts[0] + counts[1], 3);
    assert.equal((await listTransactions(db)).length, 3);
  });

  it('does not bring back deleted records when a rule that already ran is rescheduled', async () => {
    const { db, input } = await setup();
    const id = await createRecurringRule(db, input);
    await runRecurringRules(db, '2026-11-24');
    for (const t of await listTransactions(db)) await deleteTransaction(db, t.id);
    await updateRecurringRule(db, id, { ...input, frequency: 'weekly' }, '2026-11-24');
    // Weekly from Tuesday 9/1 carries on from today (a Tuesday): only today's, none of the 12 before.
    assert.equal(await runRecurringRules(db, '2026-11-24'), 1);
    assert.deepEqual(await dates(db), ['2026-11-24']);
    assert.equal((await listRecurringRules(db))[0].nextDate, '2026-12-01');
  });
});
