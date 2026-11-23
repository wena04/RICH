import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, Image, Pressable, ScrollView, StatusBar, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AccountIcon } from '@/components/rich/AccountIcon';
import { RichChevron } from '@/components/rich/RichChevron';
import { ScreenHeader } from '@/components/rich/ScreenHeader';
import { useLayoutScale, useScaledStyles } from '@/components/rich/useScaledStyles';
import { PRIMARY_GREEN, TEXT_PRIMARY } from '@/constants/Colors';
import { getDb } from '@/src/db/db';
import { listAccounts } from '@/src/db/repo/accounts';
import { ACCOUNT_KINDS, BANKS, type AccountKind, accountGroupFrom, defaultAccountName } from '@/src/domain/accountKinds';

const SELECTED = require('../../assets/images/ui/btn_select.png');
const UNSELECTED = require('../../assets/images/ui/btn_unselect.png');

/**
 * The original 添加资金账户 / 信用账户 / 储值账户 page: pick the kind of account (银行卡 opens the bank
 * list), adjust its name in the field, then 下一步 to its balance.
 */
export default function AddAccountScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ group?: string }>();
  const group = accountGroupFrom(params.group);
  const styles = useScaledStyles(baseStyles, { measuredAt: 402, keep: FIXED });
  const k = useLayoutScale() * (393 / 402);
  const [kind, setKind] = useState<AccountKind | null>(null);
  const [banks, setBanks] = useState(false);
  const [name, setName] = useState('');
  const [hint, setHint] = useState<string | null>(null);
  const [existing, setExisting] = useState<string[]>([]);

  useEffect(() => {
    void getDb()
      .then(listAccounts)
      .then((rows) => setExisting(rows.map((a) => a.name)))
      .catch(() => undefined);
  }, []);

  function choose(next: AccountKind) {
    setKind(next);
    setName(defaultAccountName(next.name, existing));
    setHint(null);
    if (banks) setBanks(false);
  }

  function next() {
    const trimmed = name.trim();
    const message = !kind ? '请选择账户类型' : !trimmed ? '请输入账户名称' : existing.includes(trimmed) ? '已有同名账户，换个名字吧' : null;
    if (message || !kind) {
      setHint(message);
      if (message) AccessibilityInfo.announceForAccessibility?.(message);
      return;
    }
    router.push({ pathname: '/accounts/balance', params: { group, name: trimmed, type: kind.type, icon: kind.icon } });
  }

  const rows = banks ? BANKS : ACCOUNT_KINDS[group];
  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <StatusBar barStyle="dark-content" backgroundColor={PRIMARY_GREEN} />
      <ScreenHeader
        title={banks ? '选择银行' : `添加${group}`}
        titleStyle={styles.navTitle}
        onBack={() => (banks ? setBanks(false) : router.back())}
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
          <View style={styles.disc}>{kind ? <AccountIcon type={kind.type} icon={kind.icon} size={22 * k} /> : null}</View>
          {kind ? (
            <TextInput
              value={name}
              onChangeText={(value) => {
                setName(value.slice(0, 30));
                setHint(null);
              }}
              placeholder="输入账户名称"
              placeholderTextColor="#C5C5C6"
              style={styles.input}
              maxLength={30}
              returnKeyType="next"
              onSubmitEditing={next}
              accessibilityLabel="账户名称"
            />
          ) : (
            <Text style={styles.placeholder}>请选择账户类型</Text>
          )}
        </View>
        {hint ? <Text style={styles.hint}>{hint}</Text> : null}
      </View>

      <ScrollView style={styles.list} contentContainerStyle={styles.listContent} keyboardShouldPersistTaps="handled">
        <Text style={styles.section}>{banks ? '选择银行' : '选择账户类型'}</Text>
        {rows.map((row) => {
          const opensBanks = !banks && row.icon === 'yinhangka';
          const selected = opensBanks ? kind?.type === 'bank' : kind?.icon === row.icon;
          return (
            <Pressable
              key={row.icon}
              onPress={() => (opensBanks ? setBanks(true) : choose(row))}
              style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
              accessibilityRole={opensBanks ? 'button' : 'radio'}
              accessibilityState={opensBanks ? undefined : { checked: selected }}
              accessibilityLabel={opensBanks ? `${row.name}，选择银行` : row.name}
            >
              <AccountIcon type={row.type} icon={row.icon} size={20.6 * k} />
              <Text style={styles.rowLabel}>{opensBanks && kind?.type === 'bank' ? `${row.name}（${kind.name}）` : row.name}</Text>
              {opensBanks ? (
                <View style={styles.chevronSlot}>
                  <RichChevron />
                </View>
              ) : (
                <Image source={selected ? SELECTED : UNSELECTED} style={styles.radio} accessible={false} />
              )}
            </Pressable>
          );
        })}
      </ScrollView>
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
  row: { height: 51.5, flexDirection: 'row', alignItems: 'center', paddingLeft: 20.7, paddingRight: 14.8 },
  rowPressed: { backgroundColor: '#F7F7F7' },
  rowLabel: { flex: 1, marginLeft: 10.4, fontSize: 15.2, color: '#333333' },
  radio: { width: 28, height: 28 },
  chevronSlot: { width: 28, alignItems: 'center', marginRight: 0 },
});
