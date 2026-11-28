import { useMemo, useState } from 'react';
import { type GestureResponderEvent, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Line, Path } from 'react-native-svg';

import { CHART_REST } from '@/components/charts/tokens';
import { useLayoutScale } from '@/components/rich/useScaledStyles';
import { CARD_BACKGROUND, TEXT_PRIMARY, TEXT_SECONDARY } from '@/constants/Colors';
import { RICH_NUMERAL_FONT } from '@/constants/Design';
import type { Breakdown } from '@/src/features/charts/breakdown';
import { type DonutSlice, donutSlices, shareLabel, sliceAngles, sliceAt } from '@/src/features/charts/donut';
import { compactYuan } from '@/src/features/charts/labels';
import { centsToYuan } from '@/src/utils/money';

type Kind = 'expense' | 'income';

type Props = {
  breakdown: Breakdown;
  kind: Kind;
  /** The totals' currency symbol: the 统计货币's, or a budget's own. */
  symbol?: string;
};

const KIND_LABEL: Record<Kind, string> = { expense: '支出', income: '收入' };
/** Ring geometry at 393pt; it scales with the width. */
const OUTER = 62;
const THICKNESS = 19;
/** How far the slice under the finger or pointer grows outward. */
const GROW = 4;
/** De-emphasised slices while one is picked. */
const DIMMED = 0.3;

function point(c: number, r: number, angle: number) {
  return `${(c + r * Math.sin(angle)).toFixed(2)} ${(c - r * Math.cos(angle)).toFixed(2)}`;
}

/** A ring segment from `start` to `end` (radians, clockwise from 12 o'clock). */
function segment(c: number, inner: number, outer: number, start: number, end: number) {
  const large = end - start > Math.PI ? 1 : 0;
  return [
    `M${point(c, outer, start)}`,
    `A${outer} ${outer} 0 ${large} 1 ${point(c, outer, end)}`,
    `L${point(c, inner, end)}`,
    `A${inner} ${inner} 0 ${large} 0 ${point(c, inner, start)}`,
    'Z',
  ].join(' ');
}

function sliceColor(slice: DonutSlice) {
  return slice.color ?? CHART_REST;
}

/**
 * The share of each category as a donut, largest first from 12 o'clock, with a legend of names and
 * shares beside it. Up to five categories are named; the rest share a gray slice. Tapping a slice or
 * its legend row (or hovering, on the web and iPad) puts its amount in the middle; tapping it again
 * or the middle goes back to the total. Slices take their category's colour (picked, or 自动 without
 * repeating one already showing). The ranked list under it stays the exact view.
 */
export function CategoryDonut({ breakdown, kind, symbol = '¥' }: Props) {
  const k = useLayoutScale();
  const slices = useMemo(() => donutSlices(breakdown), [breakdown]);
  const angles = useMemo(() => sliceAngles(slices), [slices]);
  const [picked, setPicked] = useState<number | null>(null);
  const [hovered, setHovered] = useState<number | null>(null);

  const outer = OUTER * k;
  const inner = (OUTER - THICKNESS) * k;
  const grow = GROW * k;
  const size = Math.ceil(2 * (outer + grow + 2));
  const c = size / 2;
  const shown = hovered ?? picked;
  const focus = shown === null ? null : slices[shown] ?? null;

  const toggle = (index: number) => setPicked((current) => (current === index ? null : index));

  const press = (event: GestureResponderEvent) => {
    const hit = sliceAt(angles, event.nativeEvent.locationX - c, event.nativeEvent.locationY - c, inner, outer);
    if (hit === 'centre') setPicked(null);
    else if (hit !== null) toggle(hit);
  };

  // Mouse and pen only; a finger picks on tap.
  const hover = (event: { nativeEvent: { offsetX: number; offsetY: number; pointerType?: string } }) => {
    if (event.nativeEvent.pointerType === 'touch') return;
    const hit = sliceAt(angles, event.nativeEvent.offsetX - c, event.nativeEvent.offsetY - c, inner, outer, 0);
    setHovered(typeof hit === 'number' ? hit : null);
  };

  if (slices.length === 0) return null;

  return (
    <View style={styles.row}>
      <Pressable
        onPress={press}
        onPointerMove={hover}
        onPointerLeave={() => setHovered(null)}
        style={[styles.ring, { width: size, height: size }]}
        accessibilityRole="image"
        accessibilityLabel={`${KIND_LABEL[kind]}构成：${slices.map((s) => `${s.name} ${shareLabel(s)}`).join('，')}`}
      >
        <View pointerEvents="none">
          <Svg width={size} height={size}>
            {slices.map((slice, index) => {
              const { start, end } = angles[index];
              if (end - start <= 0) return null;
              const active = index === shown;
              return (
                <Path
                  key={slice.key}
                  d={segment(c, inner, active ? outer + grow : outer, start, Math.min(end, start + Math.PI * 2 - 1e-4))}
                  fill={sliceColor(slice)}
                  opacity={shown === null || active ? 1 : DIMMED}
                />
              );
            })}
            {/* A 2pt gap of card between slices. */}
            {slices.length > 1
              ? angles.map(({ start }, index) => (
                  <Line
                    key={`gap-${index}`}
                    x1={c + (inner - 1) * Math.sin(start)}
                    y1={c - (inner - 1) * Math.cos(start)}
                    x2={c + (outer + grow + 2) * Math.sin(start)}
                    y2={c - (outer + grow + 2) * Math.cos(start)}
                    stroke={CARD_BACKGROUND}
                    strokeWidth={2}
                  />
                ))
              : null}
          </Svg>
          <View style={[styles.centre, { left: c - inner + 4, top: c - inner, width: 2 * (inner - 4), height: 2 * inner }]}>
            <Text style={styles.centreLabel} numberOfLines={1}>
              {focus ? focus.name : `总${KIND_LABEL[kind]}`}
            </Text>
            <Text style={styles.centreValue} numberOfLines={1}>
              {compactYuan(focus ? focus.totalCents : breakdown.totalCents, symbol)}
            </Text>
            <Text style={styles.centreMeta} numberOfLines={1}>
              {focus ? shareLabel(focus) : `${breakdown.count} 笔`}
            </Text>
          </View>
        </View>
      </Pressable>

      <View style={styles.legend}>
        {slices.map((slice, index) => {
          const active = index === shown;
          return (
            <Pressable
              key={slice.key}
              onPress={() => toggle(index)}
              onHoverIn={() => setHovered(index)}
              onHoverOut={() => setHovered((current) => (current === index ? null : current))}
              hitSlop={{ top: 2, bottom: 2 }}
              style={[styles.legendRow, shown !== null && !active && styles.legendDimmed]}
              accessibilityRole="button"
              accessibilityState={{ selected: index === picked }}
              accessibilityLabel={`${slice.name}，${symbol}${centsToYuan(slice.totalCents)}，占${shareLabel(slice)}`}
              accessibilityHint="在构成图中间显示"
            >
              <View style={[styles.swatch, { backgroundColor: sliceColor(slice) }]} />
              <Text style={[styles.legendName, active && styles.legendNameActive]} numberOfLines={1}>
                {slice.name}
              </Text>
              <Text style={styles.legendShare}>{shareLabel(slice)}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  // Web: a pointer cursor over the ring.
  ring: { cursor: 'pointer' } as object,
  centre: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  centreLabel: { fontSize: 11, lineHeight: 15, color: TEXT_SECONDARY },
  centreValue: { fontFamily: RICH_NUMERAL_FONT, fontSize: 16, lineHeight: 21, color: TEXT_PRIMARY },
  centreMeta: { fontSize: 11, lineHeight: 15, color: TEXT_SECONDARY, fontVariant: ['tabular-nums'] },
  legend: { flex: 1, minWidth: 0, gap: 2 },
  legendRow: { minHeight: 24, flexDirection: 'row', alignItems: 'center', gap: 8 },
  legendDimmed: { opacity: 0.45 },
  swatch: { width: 10, height: 10, borderRadius: 3 },
  legendName: { flex: 1, fontSize: 13, lineHeight: 18, color: TEXT_PRIMARY },
  legendNameActive: { fontWeight: '600' },
  legendShare: { fontSize: 12, lineHeight: 16, color: TEXT_SECONDARY, fontVariant: ['tabular-nums'] },
});
