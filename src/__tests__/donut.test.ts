/** The 构成 donut: which categories get a slice, their shares, angles and hit-testing. */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { buildBreakdown, type BreakdownRow } from '../features/charts/breakdown';
import { CATEGORY_COLORS, homeColorHex } from '../domain/categoryColors';
import { categoryColorMap, donutSlices, shareLabel, sliceAngles, sliceAt } from '../features/charts/donut';

function breakdownOf(totals: number[], colors: (string | null)[] = []) {
  const rows: BreakdownRow[] = totals.map((totalCents, i) => ({
    categoryId: `c${i}`,
    categoryName: `分类${i}`,
    categoryIcon: null,
    categoryColor: colors[i] ?? null,
    subcategoryId: null,
    subcategoryName: null,
    subcategoryIcon: null,
    totalCents,
    count: i + 1,
  }));
  return buildBreakdown(rows);
}

describe('donutSlices', () => {
  it('names every category when there are five or fewer', () => {
    const slices = donutSlices(breakdownOf([500, 300, 200]));
    assert.deepEqual(
      slices.map((s) => [s.name, s.percent, s.rank]),
      [
        ['分类0', 50, 0],
        ['分类1', 30, 1],
        ['分类2', 20, 2],
      ],
    );
  });

  it('collects everything after the fifth into one gray slice whose shares still add up to 100', () => {
    const slices = donutSlices(breakdownOf([400, 200, 100, 100, 50, 50, 50, 50]));
    assert.equal(slices.length, 6);
    const rest = slices[5];
    assert.equal(rest.key, 'rest');
    assert.equal(rest.categoryId, null);
    assert.equal(rest.name, '其余 3 类');
    assert.equal(rest.rank, null);
    assert.equal(rest.color, null);
    assert.equal(rest.categories, 3);
    assert.equal(rest.totalCents, 150);
    assert.equal(rest.count, 6 + 7 + 8);
    assert.equal(slices.reduce((sum, s) => sum + s.percent, 0), 100);
  });

  it('keeps a single left-over category under its own name and colour', () => {
    const slices = donutSlices(breakdownOf([600, 100, 100, 100, 50, 50]));
    assert.equal(slices.length, 6);
    assert.equal(slices[5].name, '分类5');
    assert.equal(slices[5].categoryId, 'c5');
    assert.equal(slices[5].rank, 5);
    assert.ok(slices[5].color);
    assert.equal(new Set(slices.map((s) => s.color)).size, 6, 'six different colours');
  });

  it('uses picked colours as picked, and gives 自动 ones colours nothing else shown is using', () => {
    const home = homeColorHex('c1');
    const homeKey = CATEGORY_COLORS.find((c) => c.hex === home)!.key;
    // c0 picked c1's home colour, so c1 steps to another one.
    const slices = donutSlices(breakdownOf([500, 300, 200], [homeKey, null, null]));
    assert.equal(slices[0].color, home);
    assert.notEqual(slices[1].color, home);
    assert.equal(new Set(slices.map((s) => s.color)).size, 3);
  });

  it('keeps two picked colours even when they match', () => {
    const slices = donutSlices(breakdownOf([500, 300], ['orange', 'orange']));
    assert.equal(slices[0].color, '#FD6324');
    assert.equal(slices[1].color, '#FD6324');
  });

  it('gives a list the same colours, leaving out what 其余 collects', () => {
    const breakdown = breakdownOf([400, 200, 100, 100, 50, 50, 50]);
    const map = categoryColorMap(breakdown);
    const slices = donutSlices(breakdown);
    assert.equal(map.size, 5);
    for (const slice of slices.slice(0, 5)) assert.equal(map.get(slice.categoryId!), slice.color);
    assert.equal(map.has('c5'), false);
  });

  it('is empty with no records', () => {
    assert.deepEqual(donutSlices(breakdownOf([])), []);
  });
});

describe('shareLabel', () => {
  it('prints a sliver that rounds to 0% as <1%', () => {
    assert.equal(shareLabel({ percent: 0, totalCents: 5 }), '<1%');
    assert.equal(shareLabel({ percent: 12, totalCents: 5 }), '12%');
  });
});

describe('sliceAngles and sliceAt', () => {
  const angles = sliceAngles([{ totalCents: 300 }, { totalCents: 100 }]);

  it('splits the circle by amount, clockwise from 12 o’clock', () => {
    assert.equal(angles[0].start, 0);
    assert.ok(Math.abs(angles[0].end - (3 * Math.PI) / 2) < 1e-9);
    assert.ok(Math.abs(angles[1].end - 2 * Math.PI) < 1e-9);
  });

  it('finds the slice under a point on the ring (y grows downward)', () => {
    // 3 o'clock and 6 o'clock are in the first, larger slice; 9:30 is in the second.
    assert.equal(sliceAt(angles, 50, 0, 40, 60), 0);
    assert.equal(sliceAt(angles, 0, 50, 40, 60), 0);
    assert.equal(sliceAt(angles, -40, -20, 40, 60), 1);
  });

  it('tells the hole and the outside apart', () => {
    assert.equal(sliceAt(angles, 5, 5, 40, 60), 'centre');
    assert.equal(sliceAt(angles, 100, 0, 40, 60), null);
    // Within the slop of the ring still counts.
    assert.equal(sliceAt(angles, 0, -66, 40, 60), 0);
  });
});
