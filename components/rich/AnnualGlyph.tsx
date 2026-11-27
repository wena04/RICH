import Svg, { Path, Rect } from 'react-native-svg';

/** A calendar page with rising bars, in the original line-icon style, for 年度账单 (not in the original). */
export function AnnualGlyph({ size = 25 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 25 25" accessible={false}>
      <Rect x={3.5} y={4.5} width={18} height={17} rx={2.5} stroke="#000000" strokeWidth={2.2} fill="none" />
      <Path d="M8 2.5v4M17 2.5v4" stroke="#000000" strokeWidth={2.2} strokeLinecap="round" />
      <Path d="M8.5 17.5v-2.5M12.5 17.5v-5M16.5 17.5v-3.5" stroke="#3FDEAE" strokeWidth={2.4} strokeLinecap="round" />
    </Svg>
  );
}
