import Svg, { Circle, Line, Path } from 'react-native-svg';

/**
 * A magnifier in the style of the original line icons (black 2pt strokes, a green accent), for
 * 搜索 which the original didn't have.
 */
export function SearchGlyph({ size = 25, accent = true }: { size?: number; accent?: boolean }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 25 25" accessible={false}>
      <Circle cx={11} cy={11} r={7.5} stroke="#000000" strokeWidth={2.2} fill="none" />
      <Line x1={16.6} y1={16.6} x2={21.5} y2={21.5} stroke="#000000" strokeWidth={2.4} strokeLinecap="round" />
      {accent ? <Path d="M7.4 11a3.6 3.6 0 0 1 3.6-3.6" stroke="#3FDEAE" strokeWidth={2.2} strokeLinecap="round" fill="none" /> : null}
    </Svg>
  );
}
