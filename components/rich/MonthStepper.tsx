import {
  Pressable,
  StyleSheet,
  Text,
  type TextStyle,
  View,
  type ViewStyle,
  type StyleProp,
} from 'react-native';

import { CONTROL_BACKGROUND, TEXT_PRIMARY } from '@/constants/Colors';
import { RICH_RADIUS, RICH_SIZE, RICH_TYPE } from '@/constants/Design';
import { RichChevron } from '@/components/rich/RichChevron';

type MonthStepperProps = {
  label: string;
  onPrevious: () => void;
  onNext: () => void;
  variant?: 'plain' | 'pill';
  style?: StyleProp<ViewStyle>;
  labelStyle?: StyleProp<TextStyle>;
  accessibilityLabel?: string;
  buttonSize?: number;
  labelMinWidth?: number;
  onLabelPress?: () => void;
  labelAccessibilityLabel?: string;
  labelExpanded?: boolean;
  /** The arrows' names, for a stepper that moves by something other than a month. */
  unit?: 'month' | 'year';
};

export function MonthStepper({
  label,
  onPrevious,
  onNext,
  variant = 'plain',
  style,
  labelStyle,
  accessibilityLabel = '月份',
  buttonSize = RICH_SIZE.minimumTouchTarget,
  labelMinWidth = 84,
  onLabelPress,
  labelAccessibilityLabel,
  labelExpanded,
  unit = 'month',
}: MonthStepperProps) {
  const labelBoxStyle = [
    styles.labelBox,
    { minWidth: labelMinWidth },
    variant === 'pill' && styles.pill,
  ];

  return (
    <View style={[styles.row, style]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={unit === 'year' ? '上一年' : '上一个月'}
        hitSlop={6}
        onPress={onPrevious}
        style={[styles.button, { width: buttonSize, height: buttonSize }]}
      >
        <RichChevron direction="left" tone="muted" />
      </Pressable>
      {onLabelPress ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={labelAccessibilityLabel ?? `${accessibilityLabel} ${label}`}
          accessibilityState={{ expanded: labelExpanded }}
          onPress={onLabelPress}
          style={labelBoxStyle}
        >
          <Text numberOfLines={1} style={[styles.label, labelStyle]}>
            {label}
          </Text>
        </Pressable>
      ) : (
        <View
          accessibilityLabel={`${accessibilityLabel} ${label}`}
          style={labelBoxStyle}
        >
          <Text numberOfLines={1} style={[styles.label, labelStyle]}>
            {label}
          </Text>
        </View>
      )}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={unit === 'year' ? '下一年' : '下一个月'}
        hitSlop={6}
        onPress={onNext}
        style={[styles.button, { width: buttonSize, height: buttonSize }]}
      >
        <RichChevron tone="muted" />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  button: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  labelBox: {
    minWidth: 84,
    height: 32,
    paddingHorizontal: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pill: {
    borderRadius: RICH_RADIUS.pill,
    backgroundColor: CONTROL_BACKGROUND,
  },
  label: {
    ...RICH_TYPE.body,
    fontWeight: '600',
    color: TEXT_PRIMARY,
    textAlign: 'center',
  },
});
