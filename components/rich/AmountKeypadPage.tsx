import { useState, type ReactNode } from 'react';
import { Image, Pressable, StatusBar, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ScreenHeader } from '@/components/rich/ScreenHeader';
import { useScaledStyles } from '@/components/rich/useScaledStyles';
import { PRIMARY_GREEN, TEXT_PRIMARY } from '@/constants/Colors';
import { RICH_NUMERAL_FONT } from '@/constants/Design';
import { backspaceAmount, pressAmountKey } from '@/src/utils/amountInput';
import { MoneySymbol } from '@/components/currency/MoneySymbol';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'delete', '0', '.'] as const;

type Props = {
  title: string;
  /** Under the amount, e.g. 请输入月度预算金额. */
  prompt: string;
  /** Replaces the prompt (validation feedback). */
  hint?: string | null;
  /** A second line, e.g. 现有资产 ¥ 24121.83. */
  footnote?: ReactNode;
  /** Below the prompt, e.g. a currency picker. */
  accessory?: ReactNode;
  /** The amount's currency symbol (¥ by default). */
  symbol?: string;
  /** How the amount is read aloud (元 by default; 美元 …). */
  unit?: string;
  /** Shown (formatted) until the first key press; the first digit then starts a new amount. */
  initialAmount?: string;
  saving?: boolean;
  onBack: () => void;
  /** Called with what was typed ('' for nothing), or `initialAmount` if untouched. */
  onDone: (amountText: string) => void;
  /** Any key press, e.g. to clear a hint. */
  onEdit?: () => void;
};

/**
 * The original full-screen green amount page (设置预算金额, 设置目标资产): the amount and its prompt
 * in the middle, a three-column keypad at the bottom, 完成 in the nav bar.
 */
export function AmountKeypadPage({
  title,
  prompt,
  hint,
  footnote,
  accessory,
  symbol = '¥',
  unit = '元',
  initialAmount,
  saving,
  onBack,
  onDone,
  onEdit,
}: Props) {
  const styles = useScaledStyles(baseStyles, { measuredAt: 402, keep: FIXED });
  const [amount, setAmount] = useState('');
  const [touched, setTouched] = useState(false);
  const shown = touched || initialAmount == null ? amount : initialAmount;

  function press(key: (typeof KEYS)[number]) {
    onEdit?.();
    const from = touched ? amount : '';
    setTouched(true);
    setAmount(key === 'delete' ? backspaceAmount(from) : pressAmountKey(from, key));
  }

  const done = () => {
    if (saving) return;
    const text = touched || initialAmount == null ? amount : initialAmount;
    onDone(text.endsWith('.') ? text.slice(0, -1) : text);
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor={PRIMARY_GREEN} />
      <ScreenHeader
        title={title}
        titleStyle={styles.navTitle}
        onBack={onBack}
        backgroundColor={PRIMARY_GREEN}
        right={
          <Pressable onPress={done} disabled={saving} hitSlop={8} style={styles.headerActionSlot} accessibilityRole="button">
            <Text style={styles.headerAction}>完成</Text>
          </Pressable>
        }
      />

      <View style={styles.display}>
        {/* Read as one element; the accessory (e.g. the 币种 chip) stays its own, so it can be reached. */}
        <View style={styles.readout} accessible accessibilityLabel={`${hint ?? prompt}，当前 ${shown || '0'} ${unit}`}>
          <Text style={styles.amount} numberOfLines={1} adjustsFontSizeToFit>
            <MoneySymbol symbol={symbol} />
            {shown || '0.00'}
          </Text>
          <Text style={styles.label}>{hint ?? prompt}</Text>
          {footnote ? <Text style={styles.footnote}>{footnote}</Text> : null}
        </View>
        {accessory}
      </View>

      <View style={styles.keypad}>
        {KEYS.map((key) => (
          <Pressable
            key={key}
            onPress={() => press(key)}
            style={({ pressed }) => [styles.key, pressed && styles.keyPressed]}
            accessibilityRole="button"
            accessibilityLabel={key === 'delete' ? '退格' : key === '.' ? '小数点' : key}
          >
            {key === 'delete' ? (
              <Image source={require('../../assets/images/ui/icon_keyboard_delete.png')} style={styles.deleteArt} accessible={false} />
            ) : (
              <Text style={styles.keyText}>{key}</Text>
            )}
          </Pressable>
        ))}
      </View>
    </SafeAreaView>
  );
}

/** Measured on a 402pt phone and scaled with the width; the nav bar and keypad stay fixed. */
const FIXED = {
  navTitle: true,
  headerActionSlot: true,
  headerAction: true,
  keypad: true,
  key: true,
  keyText: true,
  deleteArt: true,
} as const;

// Measured from the original captures (402pt iPhone, 3x): the amount's digits start 249.7pt below
// the title's centre (32pt tall), the prompt 25.7pt under them and 现有资产 18.3pt under that; three
// keypad columns across the width less 11.6pt, on 59.6pt rows ending at the home indicator.
const baseStyles = StyleSheet.create({
  container: { flex: 1, backgroundColor: PRIMARY_GREEN },
  navTitle: { fontSize: 18 },
  headerActionSlot: { alignSelf: 'stretch', alignItems: 'flex-end', justifyContent: 'center' },
  headerAction: { fontSize: 17, color: TEXT_PRIMARY },
  display: { flex: 1, alignItems: 'center', paddingTop: 221.45, paddingHorizontal: 24 },
  readout: { alignSelf: 'stretch', alignItems: 'center' },
  amount: { fontFamily: RICH_NUMERAL_FONT, fontSize: 42, lineHeight: 51, letterSpacing: 0.5, color: TEXT_PRIMARY },
  label: { marginTop: 13, fontSize: 15.6, color: TEXT_PRIMARY },
  footnote: { marginTop: 14, fontSize: 14, color: TEXT_PRIMARY },
  keypad: { flexDirection: 'row', flexWrap: 'wrap', marginRight: 11.6 },
  key: { width: '33.333%', height: 59.6, alignItems: 'center', justifyContent: 'center' },
  keyPressed: { backgroundColor: 'rgba(0,0,0,0.06)' },
  keyText: { fontFamily: RICH_NUMERAL_FONT, fontSize: 20.3, color: TEXT_PRIMARY },
  deleteArt: { width: 40, height: 40 },
});
