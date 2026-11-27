import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { migrateDb } from '../db/migrate';
import { createAccount } from '../db/repo/accounts';
import { getCategoryByName, listSubcategories } from '../db/repo/categories';
import { createTransaction, likePattern, listTransactions, searchTerms } from '../db/repo/transactions';
import { ensureStarterTaxonomy } from '../db/starter';
import { createTestDb } from './helpers/sqljsDb';

async function setup() {
  const db = await createTestDb();
  await migrateDb(db);
  await ensureStarterTaxonomy(db);
  const food = (await getCategoryByName(db, '餐饮'))!;
  const salary = (await getCategoryByName(db, '工资'))!;
  const [sub] = await listSubcategories(db, food.id);
  const cash = await createAccount(db, { name: '现金', type: 'cash' });
  const chase = await createAccount(db, { name: 'Chase', type: 'bank', currency: 'USD' });
  const add = (id: string, type: 'expense' | 'income', amountCents: number, accountId: string, categoryId: string, note: string | null, subcategoryId: string | null = null, date = '2026-11-10') =>
    createTransaction(db, { id, type, amountCents, date, accountId, categoryId, subcategoryId, note });
  await add('latte', 'expense', 2500, cash.id, food.id, '星巴克 拿铁');
  await add('lunch', 'expense', 3850, chase.id, food.id, 'Chipotle lunch', sub?.id ?? null, '2026-11-12');
  await add('pay', 'income', 250000, chase.id, salary.id, '11月工资');
  await add('pct', 'expense', 100, cash.id, food.id, '打折 50%_off');
  return { db, sub };
}

const ids = async (db: Awaited<ReturnType<typeof setup>>['db'], search: string, extra = {}) =>
  (await listTransactions(db, { search, ...extra })).map((t) => t.id).sort();

describe('搜索', () => {
  it('splits words and drops currency symbols', () => {
    assert.deepEqual(searchTerms('  星巴克   拿铁 '), ['星巴克', '拿铁']);
    assert.deepEqual(searchTerms('¥25 $38.50 HK$9'), ['25', '38.50', '9']);
    assert.equal(likePattern('50%_off'), '%50\\%\\_off%');
  });

  it('matches notes, categories, subcategories and accounts; every word must match', async () => {
    const { db, sub } = await setup();
    assert.deepEqual(await ids(db, '拿铁'), ['latte']);
    assert.deepEqual(await ids(db, 'chipotle'), ['lunch']); // ASCII is case-insensitive
    assert.deepEqual(await ids(db, '工资'), ['pay']);
    assert.deepEqual(await ids(db, 'Chase'), ['lunch', 'pay']);
    assert.deepEqual(await ids(db, 'Chase 餐饮'), ['lunch']);
    if (sub) assert.ok((await ids(db, sub.name)).includes('lunch'));
    assert.deepEqual(await ids(db, '咖啡馆'), []);
  });

  it('matches amounts, with or without a symbol', async () => {
    const { db } = await setup();
    assert.deepEqual(await ids(db, '25'), ['latte']);
    assert.deepEqual(await ids(db, '¥25.00'), ['latte']);
    assert.deepEqual(await ids(db, '$38.5'), ['lunch']);
    assert.deepEqual(await ids(db, '−25.00'), ['latte']); // as a list shows it
    assert.deepEqual(await ids(db, '2,500'), ['pay']);
  });

  it('treats % and _ literally, narrows by type and limits the count', async () => {
    const { db } = await setup();
    assert.deepEqual(await ids(db, '50%_'), ['pct']);
    assert.deepEqual(await ids(db, '%'), ['pct']);
    assert.deepEqual(await ids(db, 'Chase', { type: 'income' }), ['pay']);
    assert.equal((await listTransactions(db, { search: '', limit: 2 })).length, 2);
    assert.deepEqual((await listTransactions(db, { limit: 1 })).map((t) => t.id), ['lunch']); // newest
  });
});
