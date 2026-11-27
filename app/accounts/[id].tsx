import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StatusBar, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AccountEditSheet } from '@/components/accounts/AccountEditSheet';
import { AccountIcon } from '@/components/rich/AccountIcon';
import { LedgerDays, groupLedgerByDay } from '@/components/rich/LedgerList';
import { ScreenHeader } from '@/components/rich/ScreenHeader';
import { useLayoutScale, useScaledStyles } from '@/components/rich/useScaledStyles';
import { PRIMARY_GREEN, TEXT_PRIMARY } from '@/constants/Colors';
import { getDb } from '@/src/db/db';
import { type AccountWithBalance, listAccountsWithBalances } from '@/src/db/repo/accounts';
import { type TransactionListItem, listTransactions } from '@/src/db/repo/transactions';
import { currencySymbol } from '@/src/domain/currency';
import { centsToYuan } from '@/src/utils/money';

/** The original 更新账户余额 page, opened by tapping an account on 资产管理. */
export default function AccountScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const styles = useScaledStyles(baseStyles, { measuredAt: 402, keep: FIXED });
  const k = useLayoutScale() * (393 / 402);
  const [account, setAccount] = useState<AccountWithBalance | null>(null);
  const [records, setRecords] = useState<TransactionListItem[] | null>(null);
  const [editing, setEditing] = useState(false);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    setFailed(false);
    const db = await getDb();
    const [accounts, rows] = await Promise.all([listAccountsWithBalances(db), listTransactions(db, { accountId: id })]);
    const found = accounts.find((a) => a.id === id) ?? null;
    if (!found) {
      router.back();
      return;
    }
    setAccount(found);
    setRecords(rows);
  }, [id, router]);

  useFocusEffect(
    useCallback(() => {
      load().catch((error) => {
        console.error('Failed to load the account:', error);
        setFailed(true);
      });
    }, [load]),
  );

  const days = useMemo(() => groupLedgerByDay(records ?? [], { countAdjustments: true }), [records]);
  const balance = account ? centsToYuan(account.balanceCents).replace('-', '−') : '—';

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <StatusBar barStyle="dark-content" backgroundColor={PRIMARY_GREEN} />
      <ScreenHeader
        title="更新账户余额"
        titleStyle={styles.navTitle}
        onBack={() => router.back()}
        backgroundColor={PRIMARY_GREEN}
        right={
          account ? <Pressable onPress={() => setEditing(true)} hitSlop={8} style={styles.headerActionSlot} accessibilityRole="button" accessibilityLabel="更多：编辑或删除账户">
            <Text style={styles.headerAction}>更多</Text>
          </Pressable> : null
        }
      />

      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
        <View style={styles.band}>
          <View style={styles.card}>
            <View style={styles.nameRow}>
              {account ? <AccountIcon type={account.type} icon={account.icon} size={21 * k} /> : null}
              <Text style={styles.name} numberOfLines={1}>
                {account?.name ?? ''}
              </Text>
            </View>
            <View style={styles.cardRule} />
            <View style={styles.balanceRow}>
              <Text style={styles.balance} numberOfLines={1} adjustsFontSizeToFit>
                当前余额:  {account ? currencySymbol(account.currency) : '¥'} {balance}
              </Text>
              <Pressable
                onPress={() =>
                  account &&
                  router.push({ pathname: '/transaction/adjust', params: { accountId: account.id, accountName: account.name } })
                }
                style={({ pressed }) => [styles.updateButton, pressed && styles.pressed]}
                accessibilityRole="button"
              >
                <Text style={styles.updateText}>更新余额</Text>
              </Pressable>
            </View>
          </View>
        </View>

        {failed ? (
          <View style={styles.state}>
            <Text style={styles.stateText}>暂时无法读取这个账户</Text>
            <Pressable
              onPress={() => void load().catch(() => setFailed(true))}
              style={({ pressed }) => [styles.retry, pressed && styles.pressed]}
              accessibilityRole="button"
            >
              <Text style={styles.retryText}>重新读取</Text>
            </Pressable>
          </View>
        ) : records == null ? (
          <View style={styles.state}>
            <ActivityIndicator color={PRIMARY_GREEN} />
          </View>
        ) : records.length === 0 ? (
          <View style={styles.state}>
            <Text style={styles.stateText}>这个账户还没有记录</Text>
          </View>
        ) : (
          <View style={styles.list}>
            <LedgerDays
              days={days}
              withYear
              currency={account?.currency}
              onOpen={(t) => router.push(`/transaction/${t.id}`)}
            />
          </View>
        )}
      </ScrollView>

      <AccountEditSheet
        account={account}
        visible={editing}
        onClose={() => setEditing(false)}
        onSaved={() => {
          setEditing(false);
          void load();
        }}
        onDeleted={() => {
          setEditing(false);
          router.back();
        }}
      />
    </SafeAreaView>
  );
}

/** Nav-bar text keeps the system size. */
const FIXED = { navTitle: true, headerActionSlot: true, headerAction: true } as const;

// Measured from the original capture (402pt iPhone, 3x), from the safe area: a white 125.6pt card
// 16.7pt under the nav bar with 20.7pt margins, the green ending 41.4pt below it. In the card: icon
// and name centred 29.5pt down, a 1pt #EAEAEA rule at 62.3pt inset 20.6pt, and 当前余额 beside a
// 74 × 31pt black 更新余额 button 79pt down. The records below are Home's day list with full dates.
const baseStyles = StyleSheet.create({
  container: { flex: 1, backgroundColor: PRIMARY_GREEN },
  navTitle: { fontSize: 18 },
  headerActionSlot: { alignSelf: 'stretch', alignItems: 'flex-end', justifyContent: 'center' },
  headerAction: { fontSize: 17, color: TEXT_PRIMARY },
  scroll: { flex: 1, backgroundColor: '#FFFFFF' },
  scrollContent: { paddingBottom: 40 },
  band: { paddingTop: 16.7, paddingBottom: 41.4, paddingHorizontal: 20.7, backgroundColor: PRIMARY_GREEN },
  card: { height: 125.6, backgroundColor: '#FFFFFF', paddingHorizontal: 20.6 },
  nameRow: { height: 59, flexDirection: 'row', alignItems: 'center', gap: 12.7 },
  name: { flex: 1, fontSize: 16, color: TEXT_PRIMARY },
  cardRule: { marginTop: 3.3, height: 1, backgroundColor: '#EAEAEA' },
  balanceRow: { marginTop: 15.7, height: 31, flexDirection: 'row', alignItems: 'center' },
  balance: { flex: 1, marginRight: 12, fontSize: 15.6, color: TEXT_PRIMARY, fontVariant: ['tabular-nums'] },
  updateButton: { width: 74, height: 31, alignItems: 'center', justifyContent: 'center', backgroundColor: TEXT_PRIMARY },
  pressed: { opacity: 0.8 },
  updateText: { fontSize: 13, color: '#FFFFFF' },
  list: { backgroundColor: '#FFFFFF' },
  state: { alignItems: 'center', paddingVertical: 60, backgroundColor: '#FFFFFF' },
  stateText: { fontSize: 14, color: '#777777' },
  retry: { marginTop: 14, paddingHorizontal: 18, paddingVertical: 10, backgroundColor: TEXT_PRIMARY },
  retryText: { fontSize: 14, color: '#FFFFFF' },
});
