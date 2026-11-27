import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StatusBar, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ScreenHeader } from '@/components/rich/ScreenHeader';
import { useScaledStyles } from '@/components/rich/useScaledStyles';
import { useCurrency } from '@/components/currency/CurrencyContext';
import { MoneySymbol } from '@/components/currency/MoneySymbol';
import { currencyUnit } from '@/src/domain/currency';
import { PRIMARY_GREEN, TEXT_PRIMARY } from '@/constants/Colors';
import { RICH_NUMERAL_FONT } from '@/constants/Design';
import { getDb } from '@/src/db/db';
import { type BalanceHistory, buildBalanceHistory, getMonthTotalsAllTime } from '@/src/features/budgets/balanceHistory';
import { centsToYuan } from '@/src/utils/money';
import { currentMonth } from '@/src/utils/month';

const yuan = (cents: number) => centsToYuan(cents).replace('-', '−');
const monthLabel = (month: string) => `${month.slice(5)}月`;

/** The original 本月结余 page, opened from 结余 on the budget tab. */
export default function BalanceHistoryScreen() {
  // Every figure here is in the 统计货币.
  const { display, displaySymbol: S } = useCurrency();
  const U = currencyUnit(display);
  const router = useRouter();
  const styles = useScaledStyles(baseStyles, { measuredAt: 402 });
  const [history, setHistory] = useState<BalanceHistory | null>(null);
  const [failed, setFailed] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let live = true;
      (async () => {
        try {
          const db = await getDb();
          const rows = await getMonthTotalsAllTime(db);
          if (live) {
            setHistory(buildBalanceHistory(rows, currentMonth()));
            setFailed(false);
          }
        } catch (error) {
          console.error('Failed to load balances:', error);
          if (live) setFailed(true);
        }
      })();
      return () => {
        live = false;
      };
    }, []),
  );

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <StatusBar barStyle="dark-content" backgroundColor={PRIMARY_GREEN} />
      <View style={styles.hero}>
        <ScreenHeader title="" onBack={() => router.back()} backgroundColor={PRIMARY_GREEN} />
        <Text style={styles.title} accessibilityRole="header">
          本月结余
        </Text>
        <Text
          style={styles.amount}
          numberOfLines={1}
          adjustsFontSizeToFit
          accessibilityLabel={history ? `本月结余 ${yuan(history.monthBalanceCents)} ${U}` : '本月结余'}
        >
          <MoneySymbol symbol={S} />{history ? yuan(history.monthBalanceCents) : '—'}
        </Text>
        <Text style={styles.cumulative}>累计结余 {S} {history ? yuan(history.cumulativeCents) : '—'}</Text>
      </View>

      {history ? (
        <ScrollView style={styles.list} contentContainerStyle={styles.listContent}>
          {history.years.map((year) => (
            <View key={year.year}>
              {/* A year opens its 年度账单 (added; the original row isn't a button). */}
              <Pressable
                onPress={() => router.push({ pathname: '/annual', params: { year: String(year.year) } })}
                style={({ pressed }) => [styles.yearRow, pressed && styles.yearPressed]}
                accessibilityRole="button"
                accessibilityLabel={`${year.year}年，结余 ${yuan(year.balanceCents)} ${U}`}
                accessibilityHint="查看年度账单"
              >
                <Text style={styles.yearLabel}>{year.year}年</Text>
                <Text style={styles.yearTotal}>{S} {yuan(year.balanceCents)}</Text>
              </Pressable>
              <View style={styles.rule} />
              <View style={[styles.row, styles.headRow]} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
                <View style={styles.monthCell} />
                <Text style={[styles.cell, styles.shaded, styles.headText]}>收入</Text>
                <Text style={[styles.cell, styles.headText]}>支出</Text>
                <Text style={[styles.cell, styles.shaded, styles.headText]}>结余</Text>
              </View>
              <View style={styles.rule} />
              {year.months.map((m) => (
                <View key={m.month}>
                  <View
                    style={[styles.row, styles.monthRow]}
                    accessible
                    accessibilityLabel={`${Number(m.month.slice(5))}月，收入 ${yuan(m.incomeCents)} ${U}，支出 ${yuan(m.expenseCents)} ${U}，结余 ${yuan(m.balanceCents)} ${U}`}
                  >
                    <View style={styles.monthCell}>
                      <Text style={styles.monthText}>{monthLabel(m.month)}</Text>
                    </View>
                    <Text style={[styles.cell, styles.shaded, styles.value, styles.income]} numberOfLines={1} adjustsFontSizeToFit>
                      {S} {yuan(m.incomeCents)}
                    </Text>
                    <Text style={[styles.cell, styles.value, styles.expense]} numberOfLines={1} adjustsFontSizeToFit>
                      {S} {yuan(m.expenseCents)}
                    </Text>
                    <Text style={[styles.cell, styles.shaded, styles.value, styles.balance]} numberOfLines={1} adjustsFontSizeToFit>
                      {S} {yuan(m.balanceCents)}
                    </Text>
                  </View>
                  <View style={styles.rule} />
                </View>
              ))}
            </View>
          ))}
        </ScrollView>
      ) : (
        <View style={styles.state}>
          {failed ? <Text style={styles.stateText}>暂时无法读取结余</Text> : <ActivityIndicator color={PRIMARY_GREEN} />}
        </View>
      )}
    </SafeAreaView>
  );
}

// Measured from the original capture (402pt iPhone, 3x), from the safe area: title centred 44.2pt
// down, the amount's digits 80.3–108.3pt, 累计结余 centred 161pt, the green ending at 182.3pt; then a
// 56.7pt year row, a 34.3pt column-title row and 61.4pt month rows on #E0E0E0 hairlines. Columns:
// months 66.7pt, then three equal columns with 收入 and 结余 shaded #F8F9F9.
const baseStyles = StyleSheet.create({
  container: { flex: 1, backgroundColor: PRIMARY_GREEN },
  hero: { height: 182.3, backgroundColor: PRIMARY_GREEN },
  title: { marginTop: -11, fontSize: 16, lineHeight: 22, fontWeight: '600', color: TEXT_PRIMARY, textAlign: 'center' },
  amount: {
    marginTop: 17,
    paddingHorizontal: 24,
    fontFamily: RICH_NUMERAL_FONT,
    fontSize: 37.5,
    lineHeight: 46,
    color: TEXT_PRIMARY,
    textAlign: 'center',
  },
  cumulative: { marginTop: 34, fontSize: 13, lineHeight: 18, color: '#333333', textAlign: 'center' },
  list: { flex: 1, backgroundColor: '#FFFFFF' },
  listContent: { paddingBottom: 40 },
  yearRow: {
    height: 56.7,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: 24.7,
    paddingRight: 25,
  },
  yearPressed: { opacity: 0.7 },
  yearLabel: { fontSize: 13.5, color: '#777777' },
  yearTotal: { fontSize: 13.5, color: '#777777', fontVariant: ['tabular-nums'] },
  rule: { height: StyleSheet.hairlineWidth, backgroundColor: '#E0E0E0' },
  row: { flexDirection: 'row', alignItems: 'stretch' },
  headRow: { height: 34.3 },
  monthRow: { height: 61.4 },
  monthCell: { width: 66.7, justifyContent: 'center', paddingLeft: 20 },
  monthText: { fontSize: 14.5, fontWeight: '500', color: TEXT_PRIMARY },
  cell: { flex: 1, textAlign: 'center', textAlignVertical: 'center', alignSelf: 'stretch' },
  shaded: { backgroundColor: '#F8F9F9' },
  headText: { fontSize: 14.7, lineHeight: 34.3, color: '#777777' },
  value: { fontSize: 14.2, lineHeight: 61.4, paddingHorizontal: 4, fontVariant: ['tabular-nums'] },
  income: { color: PRIMARY_GREEN },
  expense: { color: '#777777' },
  balance: { color: TEXT_PRIMARY, fontSize: 14, fontWeight: '500' },
  state: { flex: 1, alignItems: 'center', paddingTop: 80, backgroundColor: '#FFFFFF' },
  stateText: { fontSize: 14, color: '#777777' },
});
