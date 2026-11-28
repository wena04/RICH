/** Category colours: the palette, 自动 colours, and storing a pick (migration v15). */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { migrateDb } from '../db/migrate';
import { ensureAtLeastOneAccount, listAccountsWithBalances } from '../db/repo/accounts';
import { createTransaction } from '../db/repo/transactions';
import { getCategoryById, getCategoryByName, listCategories, setCategoryColor } from '../db/repo/categories';
import { ensureStarterTaxonomy } from '../db/starter';
import {
  CATEGORY_COLORS,
  categoryColorName,
  homeColorIndex,
  normalizeCategoryColor,
  resolveCategoryColors,
} from '../domain/categoryColors';
import { getCategoryBreakdown } from '../features/charts/breakdown';
import { createTestDb } from './helpers/sqljsDb';

describe('the palette', () => {
  it('has twelve distinct colours with unique keys', () => {
    assert.equal(CATEGORY_COLORS.length, 12);
    assert.equal(new Set(CATEGORY_COLORS.map((c) => c.key)).size, 12);
    assert.equal(new Set(CATEGORY_COLORS.map((c) => c.hex)).size, 12);
  });

  it('treats unknown keys as 自动', () => {
    assert.equal(normalizeCategoryColor('orange'), 'orange');
    assert.equal(normalizeCategoryColor('chartreuse'), null);
    assert.equal(normalizeCategoryColor(null), null);
    assert.equal(categoryColorName('navy'), '藏青');
    assert.equal(categoryColorName(null), '自动');
  });
});

describe('自动 colours', () => {
  it('start from the same home colour for the same id', () => {
    assert.equal(homeColorIndex('cat_abc'), homeColorIndex('cat_abc'));
    assert.ok(homeColorIndex('cat_abc') >= 0 && homeColorIndex('cat_abc') < 12);
  });

  it('never repeat among twelve 自动 categories shown together', () => {
    const items = Array.from({ length: 12 }, (_, i) => ({ categoryId: `cat_${i}`, color: null }));
    assert.equal(new Set(resolveCategoryColors(items)).size, 12);
  });

  it('step around picked colours', () => {
    const home = CATEGORY_COLORS[homeColorIndex('cat_x')];
    const [picked, auto] = resolveCategoryColors([
      { categoryId: 'cat_y', color: home.key },
      { categoryId: 'cat_x', color: null },
    ]);
    assert.equal(picked, home.hex);
    assert.notEqual(auto, home.hex);
  });
});

describe('storing a pick', () => {
  it('saves a key, goes back to 自动 with null, and refuses unknown keys', async () => {
    const db = await createTestDb();
    await migrateDb(db);
    await ensureStarterTaxonomy(db);
    const food = (await getCategoryByName(db, '餐饮'))!;
    assert.equal(food.color, null);

    await setCategoryColor(db, food.id, 'gold');
    assert.equal((await getCategoryById(db, food.id))!.color, 'gold');
    assert.equal((await listCategories(db)).find((c) => c.id === food.id)!.color, 'gold');

    await setCategoryColor(db, food.id, null);
    assert.equal((await getCategoryById(db, food.id))!.color, null);

    await assert.rejects(setCategoryColor(db, food.id, 'chartreuse'), /Unknown category colour/);
    await assert.rejects(
      db.runAsync('UPDATE categories SET color = ? WHERE id = ?', ['x'.repeat(30), food.id]),
      /CHECK/,
    );
  });

  it('reaches the breakdown', async () => {
    const db = await createTestDb();
    await migrateDb(db);
    await ensureStarterTaxonomy(db);
    const food = (await getCategoryByName(db, '餐饮'))!;
    await setCategoryColor(db, food.id, 'plum');
    await ensureAtLeastOneAccount(db);
    await createTransaction(db, {
      id: 't1', type: 'expense', amountCents: 500, date: '2026-11-01',
      accountId: (await listAccountsWithBalances(db))[0].id, categoryId: food.id, subcategoryId: null, note: null,
    });
    const breakdown = await getCategoryBreakdown(db, { type: 'expense' });
    assert.equal(breakdown.categories[0].color, 'plum');
  });
});
