import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Image, Modal, Pressable, ScrollView, StatusBar, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AccountIcon } from '@/components/rich/AccountIcon';
import { RichChevron } from '@/components/rich/RichChevron';
import { ScreenHeader } from '@/components/rich/ScreenHeader';
import { useLayoutScale, useScaledStyles } from '@/components/rich/useScaledStyles';
import { PRIMARY_GREEN, TEXT_PRIMARY } from '@/constants/Colors';
import { getDb } from '@/src/db/db';
import { listAccounts } from '@/src/db/repo/accounts';
import {
  ACCOUNT_KINDS,
  KIND_SHEETS,
  US_ACCOUNT_KINDS,
  type AccountKind,
  accountGroupFrom,
  defaultAccountName,
} from '@/src/domain/accountKinds';

const SELECTED = require('../../assets/images/ui/btn_select.png');
const UNSELECTED = require('../../assets/images/ui/btn_unselect.png');

/**
 * The original 添加资金账户 / 信用账户 / 储值账户 page: pick the kind of account (银行卡 opens a sheet of
 * banks); its art fills the field and its name waits there as the placeholder, used unless the
 * person types another; then 下一步 to its balance.
 */
export default function AddAccountScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ group?: string }>();
  const group = accountGroupFrom(params.group);
  const styles = useScaledStyles(baseStyles, { measuredAt: 402, keep: FIXED });
  const k = useLayoutScale() * (393 / 402);
  const [kind, setKind] = useState<AccountKind | null>(null);
  // The sheet of banks (or cards) a 银行卡 / 美国银行卡 / 美国信用卡 row opened.
  const [sheet, setSheet] = useState<AccountKind[] | null>(null);
  // What the person typed; until then the kind's name is the grey placeholder and is used as is.
  const [name, setName] = useState('');
  const [hint, setHint] = useState<string | null>(null);
  const [existing, setExisting] = useState<string[]>([]);
  const input = useRef<TextInput>(null);

  useEffect(() => {
    void getDb()
      .then(listAccounts)
      .then((rows) => setExisting(rows.map((a) => a.name)))
      .catch(() => undefined);
  }, []);

  // Picking a kind puts the caret in the name field, as the original does.
  useEffect(() => {
    if (kind) input.current?.focus();
  }, [kind]);

  const suggested = kind ? defaultAccountName(kind.name, existing) : '';

  function choose(next: AccountKind) {
    setKind(next);
    setName('');
    setHint(null);
    setSheet(null);
  }

  const isKind = (a: AccountKind | null, b: AccountKind) => !!a && a.icon === b.icon && a.name === b.name;

  function renderKind(row: AccountKind) {
    const choices = KIND_SHEETS[row.icon];
    const selected = choices ? choices.some((c) => isKind(kind, c)) : isKind(kind, row);
    const what = row.icon === 'us_card' ? '信用卡' : '银行';
    return (
      <Pressable
        key={row.icon}
        onPress={() => (choices ? setSheet(choices) : choose(row))}
        style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
        accessibilityRole={choices ? 'button' : 'radio'}
        accessibilityState={choices ? undefined : { checked: selected }}
        aria-checked={choices ? undefined : selected}
        accessibilityLabel={choices ? (selected && kind ? `${row.name}，已选${kind.name}` : `${row.name}，选择${what}`) : row.name}
      >
        <AccountIcon type={row.type} icon={row.icon} size={20.6 * k} />
        <Text style={styles.rowLabel}>{row.name}</Text>
        {choices ? (
          <View style={styles.chevronSlot}>
            <RichChevron />
          </View>
        ) : (
          <Image source={selected ? SELECTED : UNSELECTED} style={styles.radio} accessible={false} />
        )}
      </Pressable>
    );
  }

  function next() {
    const trimmed = name.trim() || suggested;
    const message = !kind ? '请选择账户类型' : existing.includes(trimmed) ? '已有同名账户，换个名字吧' : null;
    if (message || !kind) {
      setHint(message);
      if (message) AccessibilityInfo.announceForAccessibility?.(message);
      return;
    }
    router.push({
      pathname: '/accounts/balance',
      params: { group, name: trimmed, type: kind.type, icon: kind.icon, currency: kind.currency ?? '' },
    });
  }

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <StatusBar barStyle="dark-content" backgroundColor={PRIMARY_GREEN} />
      <ScreenHeader
        title={`添加${group}`}
        titleStyle={styles.navTitle}
        onBack={() => router.back()}
        backgroundColor={PRIMARY_GREEN}
        actionWidth={64}
        right={
          <Pressable onPress={next} hitSlop={8} style={styles.headerActionSlot} accessibilityRole="button">
            <Text style={styles.headerAction}>下一步</Text>
          </Pressable>
        }
      />

      <View style={styles.band}>
        <View style={styles.field}>
          {kind ? (
            <AccountIcon type={kind.type} icon={kind.icon} size={32.7 * k} />
          ) : (
            <View style={styles.disc} />
          )}
          {kind ? (
            <TextInput
              ref={input}
              value={name}
              onChangeText={(value) => {
                setName(value.slice(0, 30));
                setHint(null);
              }}
              placeholder={suggested}
              placeholderTextColor="#C5C5C6"
              style={styles.input}
              maxLength={30}
              returnKeyType="done"
              accessibilityLabel="账户名称"
              accessibilityHint={`不填写则使用${suggested}`}
            />
          ) : (
            <Text style={styles.placeholder}>请选择账户类型</Text>
          )}
        </View>
        {hint ? <Text style={styles.hint}>{hint}</Text> : null}
      </View>

      <ScrollView style={styles.list} contentContainerStyle={styles.listContent} keyboardShouldPersistTaps="handled">
        <Text style={styles.section}>选择账户类型</Text>
        {ACCOUNT_KINDS[group].map(renderKind)}
        {/* US accounts (in US dollars), below the original list. */}
        <Text style={[styles.section, styles.sectionGap]}>美国账户 · 美元</Text>
        {US_ACCOUNT_KINDS[group].map(renderKind)}
      </ScrollView>

      <Modal visible={!!sheet} transparent animationType="slide" onRequestClose={() => setSheet(null)}>
        <View style={styles.overlay}>
          <Pressable style={styles.backdrop} onPress={() => setSheet(null)} accessibilityRole="button" accessibilityLabel="关闭" />
          <View style={styles.sheet}>
            <ScrollView showsVerticalScrollIndicator={false} accessibilityLabel="选择银行">
              {(sheet ?? []).map((bank) => (
                <Pressable
                  key={bank.icon}
                  onPress={() => choose(bank)}
                  style={({ pressed }) => [styles.bankRow, pressed && styles.rowPressed]}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isKind(kind, bank) }}
                  accessibilityLabel={bank.name}
                >
                  <AccountIcon type={bank.type} icon={bank.icon} size={20.6 * k} />
                  <Text style={styles.bankLabel}>{bank.name}</Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

/** Nav-bar text keeps the system size. */
const FIXED = { navTitle: true, headerActionSlot: true, headerAction: true } as const;

// Measured from the original 添加资金账户 capture (402pt iPhone, 3x), from the safe area: a 56.6pt
// white field 17.7pt under the nav bar with 24.7pt margins (a 32.7pt #F6F7F8 disc, the placeholder
// 15pt to its right), the green ending 31pt below it; 选择账户类型 centred 34pt below the green,
// then 51.5pt rows: 20.6pt art at 20.7pt, the name 10.4pt after it, a 17pt radio 20.3pt from the
// right edge (银行卡 has a chevron instead).
const baseStyles = StyleSheet.create({
  container: { flex: 1, backgroundColor: PRIMARY_GREEN },
  navTitle: { fontSize: 18 },
  headerActionSlot: { alignSelf: 'stretch', alignItems: 'flex-end', justifyContent: 'center' },
  headerAction: { fontSize: 17, color: TEXT_PRIMARY },
  band: { paddingTop: 17.7, paddingBottom: 31, paddingHorizontal: 24.7, backgroundColor: PRIMARY_GREEN },
  field: { height: 56.6, flexDirection: 'row', alignItems: 'center', paddingLeft: 11.8, paddingRight: 14, backgroundColor: '#FFFFFF' },
  disc: { width: 32.7, height: 32.7, borderRadius: 16.35, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F6F7F8' },
  placeholder: { marginLeft: 15, fontSize: 15.6, color: '#C5C5C6' },
  // No browser focus ring (web preview); the caret shows focus, as on iOS.
  input: { flex: 1, marginLeft: 15, fontSize: 15.6, color: TEXT_PRIMARY, paddingVertical: 0, outlineStyle: 'none' } as object,
  hint: { position: 'absolute', left: 24.7, bottom: 8, fontSize: 13, color: TEXT_PRIMARY },
  list: { flex: 1, backgroundColor: '#FFFFFF' },
  listContent: { paddingTop: 25, paddingBottom: 40 },
  section: { marginLeft: 21.3, marginBottom: 1.3, fontSize: 14.5, lineHeight: 18, color: '#777777' },
  sectionGap: { marginTop: 22 },
  row: { height: 51.5, flexDirection: 'row', alignItems: 'center', paddingLeft: 20.7, paddingRight: 13.9 },
  rowPressed: { backgroundColor: '#F7F7F7' },
  rowLabel: { flex: 1, marginLeft: 10.4, fontSize: 15.2, color: '#333333' },
  // btn_select's 16pt ring draws 17pt in the original.
  radio: { width: 29.75, height: 29.75 },
  chevronSlot: { width: 29.75, alignItems: 'center', marginRight: 0 },
  overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.4)' },
  backdrop: { flex: 1 },
  sheet: { height: 414.3, backgroundColor: '#FFFFFF' },
  bankRow: { height: 61.7, flexDirection: 'row', alignItems: 'center', paddingLeft: 20.7, paddingRight: 14.8 },
  bankLabel: { flex: 1, marginLeft: 10.4, fontSize: 14.6, color: '#000000' },
});
