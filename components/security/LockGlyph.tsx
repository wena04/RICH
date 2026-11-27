import Svg, { Circle, Path, Rect } from 'react-native-svg';

/** A padlock in the original line-icon style (black 2pt strokes, a green keyhole). */
export function LockGlyph({ size = 25 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 25 25" accessible={false}>
      <Path d="M7.5 11V8a5 5 0 0 1 10 0v3" stroke="#000000" strokeWidth={2.2} strokeLinecap="round" fill="none" />
      <Rect x={4.5} y={11} width={16} height={11} rx={2.5} stroke="#000000" strokeWidth={2.2} fill="none" />
      <Circle cx={12.5} cy={16.5} r={1.8} fill="#3FDEAE" />
    </Svg>
  );
}
