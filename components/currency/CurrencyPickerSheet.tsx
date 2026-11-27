import { Image, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TEXT_PRIMARY } from '@/constants/Colors';
import { CURRENCIES, type CurrencyCode } from '@/src/domain/currency';

const SELECTED = require('../../assets/images/ui/btn_select.png');
const UNSELECTED = require('../../assets/images/ui/btn_unselect.png');

type Props = {
  visible: boolean;
  title: string;
  selected: CurrencyCode;
  onSelect: (code: CurrencyCode) => void;
  onClose: () => void;
};

/** Pick a currency: 人民币 ¥, 美元 $, … with the add-account radios. */
export function CurrencyPickerSheet({ visible, title, selected, onSelect, onClose }: Props) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Pressable style={styles.backdrop} onPress={onClose} accessibilityRole="button" accessibilityLabel="关闭" />
        <View style={[styles.sheet, { paddingBottom: insets.bottom + 8 }]}>
          <Text style={styles.title} accessibilityRole="header">
            {title}
          </Text>
          <ScrollView showsVerticalScrollIndicator={false}>
            {CURRENCIES.map((c) => {
              const active = c.code === selected;
              return (
                <Pressable
                  key={c.code}
                  onPress={() => onSelect(c.code)}
                  style={({ pressed }) => [styles.row, pressed && styles.pressed]}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: active }}
                  aria-checked={active}
                  accessibilityLabel={`${c.name} ${c.code}`}
                >
                  <Text style={styles.symbol}>{c.symbol}</Text>
                  <Text style={styles.name}>
                    {c.name} <Text style={styles.code}>{c.code}</Text>
                  </Text>
                  <Image source={active ? SELECTED : UNSELECTED} style={styles.radio} accessible={false} />
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.4)' },
  backdrop: { flex: 1 },
  sheet: { maxHeight: '70%', backgroundColor: '#FFFFFF' },
  title: { paddingTop: 18, paddingBottom: 8, textAlign: 'center', fontSize: 15.5, color: '#777777' },
  row: { height: 54, flexDirection: 'row', alignItems: 'center', paddingLeft: 20.7, paddingRight: 13.9 },
  pressed: { backgroundColor: '#F7F7F7' },
  symbol: { width: 40, fontSize: 17, fontWeight: '600', color: TEXT_PRIMARY },
  name: { flex: 1, fontSize: 15.2, color: '#333333' },
  code: { fontSize: 13, color: '#999999' },
  radio: { width: 29.75, height: 29.75 },
});
