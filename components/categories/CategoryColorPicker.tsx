import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useScaledStyles } from '@/components/rich/useScaledStyles';
import { CATEGORY_FRAME_BACKGROUND, TEXT_PRIMARY, TEXT_SECONDARY } from '@/constants/Colors';
import { CATEGORY_COLORS, normalizeCategoryColor } from '@/src/domain/categoryColors';

type Props = {
  /** A colour key, or `null` for 自动. */
  value: string | null;
  onChange: (next: string | null) => void;
  /** Other categories in the same list that picked the selected colour. */
  sharedWith: readonly string[];
};

function note(value: string | null, sharedWith: readonly string[]) {
  if (value === null) return '自动：图表里不和同时出现的分类撞色';
  if (sharedWith.length === 0) return '构成图和排行里用这个颜色，子分类用它的浅色';
  const names = sharedWith.slice(0, 3).map((name) => `「${name}」`).join('');
  return `${names}${sharedWith.length > 3 ? ` 等 ${sharedWith.length} 个分类` : ''}也是这个颜色，一起出现时靠名字区分`;
}

/** 自动 plus the twelve category colours, for 编辑分类. */
export function CategoryColorPicker({ value, onChange, sharedWith }: Props) {
  const styles = useScaledStyles(baseStyles);
  const selected = normalizeCategoryColor(value);
  return (
    <View>
      <View style={styles.grid} accessibilityRole="radiogroup">
        <Pressable
          onPress={() => onChange(null)}
          style={[styles.ring, selected === null && styles.ringSelected]}
          accessibilityRole="radio"
          accessibilityLabel="自动颜色"
          accessibilityState={{ checked: selected === null }}
          aria-checked={selected === null}
        >
          <View style={[styles.swatch, styles.auto]}>
            <Text style={styles.autoText}>自动</Text>
          </View>
        </Pressable>
        {CATEGORY_COLORS.map((color) => {
          const active = selected === color.key;
          return (
            <Pressable
              key={color.key}
              onPress={() => onChange(color.key)}
              style={[styles.ring, active && styles.ringSelected]}
              accessibilityRole="radio"
              accessibilityLabel={color.name}
              accessibilityState={{ checked: active }}
              aria-checked={active}
            >
              <View style={[styles.swatch, { backgroundColor: color.hex }]} />
            </Pressable>
          );
        })}
      </View>
      <Text style={styles.note}>{note(selected, sharedWith)}</Text>
    </View>
  );
}

const baseStyles = StyleSheet.create({
  // Two rows (自动 + six, then six) on every width.
  grid: { maxWidth: 7 * 40 + 6 * 9, flexDirection: 'row', flexWrap: 'wrap', gap: 9 },
  // A 2pt ring around the picked swatch, with a white gap.
  ring: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringSelected: { borderColor: TEXT_PRIMARY },
  swatch: { width: 30, height: 30, borderRadius: 15 },
  auto: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: CATEGORY_FRAME_BACKGROUND,
    borderWidth: StyleSheet.hairlineWidth * 2,
    borderColor: '#CCCCCC',
  },
  autoText: { fontSize: 10, color: TEXT_PRIMARY },
  note: { marginTop: 10, fontSize: 12, lineHeight: 17, color: TEXT_SECONDARY },
});
