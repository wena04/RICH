/**
 * Category colours for the 构成 donut and the ranked lists.
 *
 * A category either has a colour its owner picked (`categories.color`, a key below) or none (自动).
 * An 自动 category has a home colour from its id, so it keeps the same colour from chart to chart,
 * but within one chart it steps to the next free colour rather than repeat one already showing.
 * Picked colours are never changed, even when two picked ones match.
 *
 * The twelve were chosen in OKLCH for the light chart band (L 0.43–0.77, C ≥ 0.11) so that every pair
 * differs by ΔE ≥ 15 (OKLab ×100) for full colour vision, checked with the dataviz validator. No
 * twelve colours stay apart for colour-blind readers, so slices also carry their names. The order
 * is the picker's; its first five also stay apart for colour-blind readers (ΔE ≥ 8).
 */
export const CATEGORY_COLORS = [
  { key: 'green', name: '绿色', hex: '#2C9B7A' },
  { key: 'orange', name: '橙色', hex: '#FD6324' },
  { key: 'navy', name: '藏青', hex: '#025894' },
  { key: 'pink', name: '粉色', hex: '#FF7BB1' },
  { key: 'periwinkle', name: '蓝紫', hex: '#6C76FF' },
  { key: 'gold', name: '金黄', hex: '#DAA415' },
  { key: 'sky', name: '天蓝', hex: '#0BBEF5' },
  { key: 'brown', name: '棕色', hex: '#B2510C' },
  { key: 'lime', name: '草绿', hex: '#5ECB43' },
  { key: 'plum', name: '紫红', hex: '#8E0585' },
  { key: 'olive', name: '橄榄绿', hex: '#426005' },
  { key: 'rose', name: '玫红', hex: '#D13781' },
] as const;

export type CategoryColorKey = (typeof CATEGORY_COLORS)[number]['key'];

const BY_KEY = new Map<string, (typeof CATEGORY_COLORS)[number]>(CATEGORY_COLORS.map((c) => [c.key, c]));

/** A stored colour key, or `null` for 自动 (also for a key this version doesn't know). */
export function normalizeCategoryColor(key: string | null | undefined): CategoryColorKey | null {
  return key && BY_KEY.has(key) ? (key as CategoryColorKey) : null;
}

export function categoryColorName(key: string | null | undefined): string {
  const known = normalizeCategoryColor(key);
  return known ? BY_KEY.get(known)!.name : '自动';
}

/** The palette slot an 自动 category starts from: the same for the same id, everywhere. */
export function homeColorIndex(categoryId: string): number {
  // FNV-1a over the id's UTF-16 code units.
  let hash = 0x811c9dc5;
  for (let i = 0; i < categoryId.length; i += 1) {
    hash ^= categoryId.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash % CATEGORY_COLORS.length;
}

/** The colour an 自动 category gets when nothing else in the chart is using it. */
export function homeColorHex(categoryId: string): string {
  return CATEGORY_COLORS[homeColorIndex(categoryId)].hex;
}

/**
 * Colours for categories shown together (in rank order): picked ones as picked, then each 自动 one
 * its home colour, or the next colour after it that nothing shown is using yet.
 */
export function resolveCategoryColors(
  items: readonly { categoryId: string; color: string | null | undefined }[],
): string[] {
  const used = new Set<number>();
  const slots: (number | null)[] = items.map((item) => {
    const key = normalizeCategoryColor(item.color);
    if (key === null) return null;
    const index = CATEGORY_COLORS.findIndex((c) => c.key === key);
    used.add(index);
    return index;
  });
  return items.map((item, i) => {
    let slot = slots[i];
    if (slot === null) {
      const home = homeColorIndex(item.categoryId);
      slot = home;
      for (let step = 0; step < CATEGORY_COLORS.length; step += 1) {
        const candidate = (home + step) % CATEGORY_COLORS.length;
        if (!used.has(candidate)) {
          slot = candidate;
          break;
        }
      }
      used.add(slot);
    }
    return CATEGORY_COLORS[slot].hex;
  });
}
