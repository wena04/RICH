import Svg, { Path } from 'react-native-svg';

/** Two arrows in a loop, in the original line-icon style, for 周期记账 (not in the original). */
export function RepeatGlyph({ size = 25 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 25 25" accessible={false}>
      <Path d="M4.5 11.5a8 8 0 0 1 13.7-5.6" stroke="#000000" strokeWidth={2.2} strokeLinecap="round" fill="none" />
      <Path d="M18.6 2.6v3.9h-3.9" stroke="#000000" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <Path d="M20.5 13.5a8 8 0 0 1-13.7 5.6" stroke="#3FDEAE" strokeWidth={2.2} strokeLinecap="round" fill="none" />
      <Path d="M6.4 22.4v-3.9h3.9" stroke="#3FDEAE" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
  );
}
