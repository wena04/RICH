import { resolveCategoryColors } from '@/src/domain/categoryColors';
import type { Breakdown } from '@/src/features/charts/breakdown';

/** The donut names this many categories; the rest share one slice. */
export const DONUT_NAMED = 5;

export type DonutSlice = {
  /** Stable within one breakdown: the category id, or `rest`. */
  key: string;
  /** `null` for the slice that collects the smaller categories. */
  categoryId: string | null;
  name: string;
  icon: string | null;
  totalCents: number;
  count: number;
  /** Whole-number share; the slices add up to 100. */
  percent: number;
  /** 0 for the largest slice, counting up; `null` for the collected rest. */
  rank: number | null;
  /** The slice's colour; `null` for the collected rest (drawn gray). */
  color: string | null;
  /** Categories in this slice (1 unless it collects the rest). */
  categories: number;
};

/**
 * Slices for the 构成 donut: the largest categories in rank order, then the rest in one slice
 * («其余 N 类», or the category's own name when only one is left over).
 */
export function donutSlices(breakdown: Breakdown, named = DONUT_NAMED): DonutSlice[] {
  const top = breakdown.categories.slice(0, named);
  const rest = breakdown.categories.slice(named);
  // A lone left-over category keeps its own name, so it keeps its own colour too.
  const coloured = rest.length === 1 ? breakdown.categories : top;
  const colors = resolveCategoryColors(coloured);
  const slices: DonutSlice[] = top.map((category, index) => ({
    key: category.categoryId,
    categoryId: category.categoryId,
    name: category.name,
    icon: category.icon,
    totalCents: category.totalCents,
    count: category.count,
    percent: category.percent,
    rank: index,
    color: colors[index],
    categories: 1,
  }));
  if (rest.length === 1) {
    const [only] = rest;
    slices.push({
      key: only.categoryId,
      categoryId: only.categoryId,
      name: only.name,
      icon: only.icon,
      totalCents: only.totalCents,
      count: only.count,
      percent: only.percent,
      rank: named,
      color: colors[named],
      categories: 1,
    });
  } else if (rest.length > 1) {
    slices.push({
      key: 'rest',
      categoryId: null,
      name: `其余 ${rest.length} 类`,
      icon: null,
      totalCents: rest.reduce((sum, c) => sum + c.totalCents, 0),
      count: rest.reduce((sum, c) => sum + c.count, 0),
      // Category shares already add up to 100, so the rest's is their sum.
      percent: rest.reduce((sum, c) => sum + c.percent, 0),
      rank: null,
      color: null,
      categories: rest.length,
    });
  }
  return slices;
}

/**
 * Each category's colour as the donut draws it, for lists shown with it: the named slices' colours;
 * categories collected into 其余 aren't in the map.
 */
export function categoryColorMap(breakdown: Breakdown, named = DONUT_NAMED): Map<string, string> {
  const map = new Map<string, string>();
  for (const slice of donutSlices(breakdown, named)) {
    if (slice.categoryId !== null && slice.color !== null) map.set(slice.categoryId, slice.color);
  }
  return map;
}

/** A share as printed beside a slice: «<1%» for a sliver that rounds to nothing. */
export function shareLabel(slice: Pick<DonutSlice, 'percent' | 'totalCents'>): string {
  return slice.percent === 0 && slice.totalCents > 0 ? '<1%' : `${slice.percent}%`;
}

const TAU = Math.PI * 2;

/** Each slice's start and end angle, clockwise from 12 o'clock, proportional to its amount. */
export function sliceAngles(slices: readonly Pick<DonutSlice, 'totalCents'>[]): { start: number; end: number }[] {
  const total = slices.reduce((sum, s) => sum + Math.max(0, s.totalCents), 0);
  let at = 0;
  return slices.map((s) => {
    const start = at;
    at += total > 0 ? (Math.max(0, s.totalCents) / total) * TAU : 0;
    return { start, end: at };
  });
}

/**
 * Which slice a point falls on: `x`, `y` from the donut's centre (y down). Returns `'centre'` inside
 * the hole, `null` outside the ring (with `slop` to spare on both edges).
 */
export function sliceAt(
  angles: readonly { start: number; end: number }[],
  x: number,
  y: number,
  inner: number,
  outer: number,
  slop = 10,
): number | 'centre' | null {
  const r = Math.hypot(x, y);
  if (r < inner - slop) return 'centre';
  if (r > outer + slop) return null;
  const angle = (Math.atan2(x, -y) + TAU) % TAU;
  const index = angles.findIndex((a) => angle >= a.start && angle < a.end);
  return index >= 0 ? index : angles.length > 0 ? angles.length - 1 : null;
}
