import { StyleSheet, View, type ViewStyle, type StyleProp } from 'react-native';

type ProgressBarProps = {
  percent: number;
  color: string;
  height?: number;
  trackColor?: string;
  rounded?: boolean;
  style?: StyleProp<ViewStyle>;
  /** What the bar measures, for VoiceOver (default 已用). */
  accessibilityLabel?: string;
};

export function ProgressBar({
  percent,
  color,
  height = 7,
  trackColor = '#ECECEC',
  rounded = false,
  style,
  accessibilityLabel = '已用',
}: ProgressBarProps) {
  const bounded = Number.isFinite(percent) ? Math.max(0, Math.min(100, percent)) : 0;
  const radius = rounded ? height / 2 : 0;

  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(bounded) }}
      aria-valuenow={Math.round(bounded)}
      aria-valuemin={0}
      aria-valuemax={100}
      style={[
        styles.track,
        { height, borderRadius: radius, backgroundColor: trackColor },
        style,
      ]}
    >
      <View
        style={{
          width: `${bounded}%`,
          height,
          borderRadius: radius,
          backgroundColor: color,
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    width: '100%',
    overflow: 'hidden',
  },
});
