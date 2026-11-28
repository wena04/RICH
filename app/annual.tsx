import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { type ReactNode, useCallback, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StatusBar, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CategoryBreakdownList, type RecordsTarget } from '@/components/charts/CategoryBreakdownList';
import { CategoryDonut } from '@/components/charts/CategoryDonut';
import { MonthlyColumns } from '@/components/charts/MonthlyColumns';
import { useCurrency } from '@/components/currency/CurrencyContext';
import { MoneySymbol } from '@/components/currency/MoneySymbol';
import { CategoryIcon } from '@/components/icons/CategoryIcon';
import { RichChevron } from '@/components/rich/RichChevron';
import { ScreenHeader } from '@/components/rich/ScreenHeader';
import { useLayoutScale, useScaledStyles } from '@/components/rich/useScaledStyles';
import { INCOME_TEXT_GREEN, PRIMARY_GREEN, TEXT_PRIMARY } from '@/constants/Colors';
import { RICH_NUMERAL_FONT } from '@/constants/Design';
import { getDb } from '@/src/db/db';
import { formatMoney } from '@/src/domain/currency';
import { type AnnualSummary, getAnnualSummary, listRecordYears, percentChange } from '@/src/features/annual/summary';
import { type Breakdown, getCategoryBreakdown } from '@/src/features/charts/breakdown';
import { formatIsoDateCN, isoDateToday } from '@/src/utils/date';
import { centsToYuan } from '@/src/utils/money';

type Kind = 'expense' | 'income';
type Loaded = { summary: AnnualSummary; breakdown: Breakdown; years: number[] };

/**
 * 年度账单 (我的, or a year on 本月结余): a year's 结余, income and spending against the year before,
 * its months, highlights and where the money went. Totals are in the 统计货币. Not in the original.
 */
export default function AnnualScreen() {
  const router = useRouter();
  const styles = useScaledStyles(baseStyles, { keep: { bigAmount: true } });
  const k = useLayoutScale();
  const { width: windowWidth } = useWindowDimensions();
  const { display, displaySymbol } = useCurrency();
  const params = useLocalSearchParams<{ year?: string }>();
  const today = isoDateToday();
  const thisYear = Number(today.slice(0, 4));
  const [year, setYear] = useState(() => {
    const asked = Number(params.year);
    return Number.isInteger(asked) && asked > 1900 && asked <= thisYear ? asked : thisYear;
  });
  const [kind, setKind] = useState<Kind>('expense');
  const [month, setMonth] = useState<string | null>(null);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [failed, setFailed] = useState(false);
  const request = useRef(0);

  const load = useCallback(async () => {
    const id = ++request.current;
    setFailed(false);
    try {
      const db = await getDb();
      const [summary, breakdown, years] = await Promise.all([
        getAnnualSummary(db, year, today),
        getCategoryBreakdown(db, { type: 'expense', start: `${year}-01-01`, endExclusive: `${year + 1}-01-01` }),
        listRecordYears(db),
      ]);
      if (id === request.current) setLoaded({ summary, breakdown, years });
    } catch (error) {
      console.error('Failed to load 年度账单:', error);
      if (id === request.current) setFailed(true);
    }
  }, [year, today]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const summary = loaded?.summary.year === year ? loaded.summary : null;
  const firstYear = Math.min(loaded?.years[0] ?? thisYear, thisYear);
  const selected = month ?? summary?.topMonth?.month ?? `${year}-${String(year === thisYear ? Number(today.slice(5, 7)) : 12).padStart(2, '0')}`;
  const chartWidth = Math.min(windowWidth, 430) - 64 * k;
  const money = (cents: number) => formatMoney(cents, display, { sign: '−' });

  const openRecords = (target: RecordsTarget) =>
    router.push({
      pathname: '/records',
      params: {
        title: target.title,
        subtitle: `${year}年`,
        type: 'expense',
        start: `${year}-01-01`,
        end: `${year + 1}-01-01`,
        categoryId: target.categoryId,
        ...(target.subcategoryId === undefined ? {} : { subcategoryId: target.subcategoryId ?? 'none' }),
      },
    });

  const changes = useMemo(() => {
    if (!summary) return null;
    return {
      income: percentChange(summary.incomeCents, summary.previous?.incomeCents),
      expense: percentChange(summary.expenseCents, summary.previous?.expenseCents),
    };
  }, [summary]);

  const step = (delta: number) => {
    setYear((y) => y + delta);
    setMonth(null);
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <StatusBar barStyle="dark-content" backgroundColor={PRIMARY_GREEN} />
      <ScreenHeader title="年度账单" onBack={() => router.back()} backgroundColor={PRIMARY_GREEN} />
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        <View style={styles.band}>
          <View style={styles.stepper}>
            <Pressable onPress={() => step(-1)} disabled={year <= firstYear} hitSlop={10} accessibilityRole="button" accessibilityLabel="上一年" style={year <= firstYear && styles.disabled}>
              <RichChevron direction="left" />
            </Pressable>
            <Text style={styles.year} accessibilityRole="header">
              {year}年
            </Text>
            <Pressable onPress={() => step(1)} disabled={year >= thisYear} hitSlop={10} accessibilityRole="button" accessibilityLabel="下一年" style={year >= thisYear && styles.disabled}>
              <RichChevron />
            </Pressable>
          </View>
          <View style={styles.hero} accessible accessibilityLabel={summary ? `${year}年结余 ${money(summary.balanceCents)}，收入 ${money(summary.incomeCents)}，支出 ${money(summary.expenseCents)}` : `${year}年`}>
            <Text style={styles.heroLabel}>年度结余</Text>
            <Text style={styles.bigAmount} numberOfLines={1} adjustsFontSizeToFit>
              {summary && summary.balanceCents < 0 ? '−' : ''}
              <MoneySymbol symbol={displaySymbol} />
              {summary ? centsToYuan(Math.abs(summary.balanceCents)) : '—'}
            </Text>
            <View style={styles.pair}>
              <Figure label="收入" value={summary ? money(summary.incomeCents) : '—'} change={changes?.income ?? null} />
              <View style={styles.pairRule} />
              <Figure label="支出" value={summary ? money(summary.expenseCents) : '—'} change={changes?.expense ?? null} />
            </View>
          </View>
        </View>

        {failed ? (
          <View style={styles.state}>
            <Text style={styles.stateText}>暂时无法读取年度账单</Text>
            <Pressable onPress={() => void load()} style={styles.retry} accessibilityRole="button">
              <Text style={styles.retryText}>重新读取</Text>
            </Pressable>
          </View>
        ) : !summary ? (
          <ActivityIndicator color={PRIMARY_GREEN} style={styles.loading} />
        ) : summary.recordCount === 0 ? (
          <View style={styles.state}>
            <Text style={styles.stateText}>{year}年还没有收支记录</Text>
          </View>
        ) : (
          <>
            <View style={styles.card}>
              <View style={styles.cardHead}>
                <Text style={styles.cardTitle}>每月{kind === 'expense' ? '支出' : '收入'}</Text>
                <View style={styles.tabs} accessibilityRole="tablist">
                  {(['expense', 'income'] as const).map((t) => (
                    <Pressable
                      key={t}
                      onPress={() => setKind(t)}
                      style={[styles.tab, kind === t && styles.tabActive]}
                      accessibilityRole="tab"
                      accessibilityState={{ selected: kind === t }}
                      aria-selected={kind === t}
                    >
                      <Text style={[styles.tabText, kind === t && styles.tabTextActive]}>{t === 'expense' ? '支出' : '收入'}</Text>
                    </Pressable>
                  ))}
                </View>
              </View>
              <MonthlyColumns data={summary.months} kind={kind} selectedMonth={selected} onSelect={setMonth} width={chartWidth} currency={display} />
            </View>

            <View style={styles.grid}>
              <Fact title="记账" value={`${summary.recordCount} 笔`} detail={`有记录的 ${summary.recordDays} 天`} />
              <Fact title="月均支出" value={money(summary.monthlyAverageCents)} detail={year === thisYear ? `按已过的 ${Number(today.slice(5, 7))} 个月` : '按 12 个月'} />
              <Fact
                title="支出最多的月份"
                value={summary.topMonth ? `${Number(summary.topMonth.month.slice(5))}月` : '—'}
                detail={summary.topMonth ? money(summary.topMonth.expenseCents) : '没有支出'}
              />
              <Fact
                title="最常记的分类"
                value={summary.favourite?.name ?? '—'}
                detail={summary.favourite ? `${summary.favourite.count} 笔` : '没有支出'}
                icon={summary.favourite ? <CategoryIcon id={summary.favourite.icon ?? undefined} name={summary.favourite.name} size={22} /> : null}
              />
            </View>

            {summary.biggestExpense ? (
              <Pressable
                onPress={() => router.push(`/transaction/${summary.biggestExpense!.id}`)}
                style={({ pressed }) => [styles.card, styles.biggest, pressed && styles.pressed]}
                accessibilityRole="button"
                accessibilityLabel={`最大的一笔，${summary.biggestExpense.title}，${formatMoney(summary.biggestExpense.amountCents, summary.biggestExpense.currency)}，${formatIsoDateCN(summary.biggestExpense.date)}`}
              >
                <View style={styles.biggestIcon}>
                  <CategoryIcon id={summary.biggestExpense.categoryIcon ?? undefined} name={summary.biggestExpense.categoryName} size={30} />
                </View>
                <View style={styles.biggestBody}>
                  <Text style={styles.factTitle}>最大的一笔</Text>
                  <Text style={styles.biggestName} numberOfLines={1}>
                    {summary.biggestExpense.title} · {formatIsoDateCN(summary.biggestExpense.date)}
                  </Text>
                </View>
                <Text style={styles.biggestAmount}>{formatMoney(summary.biggestExpense.amountCents, summary.biggestExpense.currency)}</Text>
                <RichChevron tone="muted" />
              </Pressable>
            ) : null}

            {loaded && loaded.breakdown.categories.length ? (
              <View style={styles.card}>
                <Text style={[styles.cardTitle, styles.rankTitle]}>支出构成</Text>
                {loaded.breakdown.categories.length > 1 ? (
                  <View style={styles.donut}>
                    <CategoryDonut key={year} breakdown={loaded.breakdown} kind="expense" symbol={displaySymbol} />
                  </View>
                ) : null}
                <CategoryBreakdownList key={year} breakdown={loaded.breakdown} symbol={displaySymbol} onOpenRecords={openRecords} />
              </View>
            ) : null}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );


}

function Figure({ label, value, change }: { label: string; value: string; change: number | null }) {
  const styles = useScaledStyles(baseStyles);
  return (
    <View style={styles.figure}>
      <Text style={styles.figureLabel}>{label}</Text>
      <Text style={[styles.figureValue, label === '收入' && styles.income]} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      <Text style={styles.figureChange}>{change == null ? '去年没有可比' : `比去年 ${change > 0 ? '+' : ''}${change}%`}</Text>
    </View>
  );
}

function Fact({ title, value, detail, icon }: { title: string; value: string; detail: string; icon?: ReactNode }) {
  const styles = useScaledStyles(baseStyles);
  return (
    <View style={styles.fact} accessible accessibilityLabel={`${title}，${value}，${detail}`}>
      <Text style={styles.factTitle}>{title}</Text>
      <View style={styles.factLine}>
        {icon}
        <Text style={styles.factValue} numberOfLines={1} adjustsFontSizeToFit>
          {value}
        </Text>
      </View>
      <Text style={styles.factDetail} numberOfLines={1}>
        {detail}
      </Text>
    </View>
  );
}

const baseStyles = StyleSheet.create({
  container: { flex: 1, backgroundColor: PRIMARY_GREEN },
  scroll: { flex: 1, backgroundColor: '#F5F5F5' },
  content: { paddingBottom: 40 },
  band: { paddingHorizontal: 16, paddingBottom: 16, backgroundColor: PRIMARY_GREEN },
  stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 28, paddingVertical: 8 },
  disabled: { opacity: 0.3 },
  year: { fontSize: 17, fontWeight: '600', color: TEXT_PRIMARY },
  hero: { marginTop: 6, paddingVertical: 18, paddingHorizontal: 16, alignItems: 'center', backgroundColor: '#FFFFFF' },
  heroLabel: { fontSize: 13, color: '#777777' },
  bigAmount: { marginTop: 6, fontFamily: RICH_NUMERAL_FONT, fontSize: 34, color: TEXT_PRIMARY },
  pair: { marginTop: 16, alignSelf: 'stretch', flexDirection: 'row' },
  pairRule: { width: 1, marginVertical: 4, backgroundColor: '#EAEAEA' },
  figure: { flex: 1, alignItems: 'center', paddingHorizontal: 6 },
  figureLabel: { fontSize: 12.5, color: '#777777' },
  figureValue: { marginTop: 4, fontSize: 17, color: TEXT_PRIMARY, fontVariant: ['tabular-nums'] },
  income: { color: INCOME_TEXT_GREEN },
  figureChange: { marginTop: 3, fontSize: 11.5, color: '#999999' },
  loading: { marginTop: 50 },
  state: { alignItems: 'center', paddingVertical: 50 },
  stateText: { fontSize: 14, color: '#777777' },
  retry: { marginTop: 14, paddingHorizontal: 18, paddingVertical: 10, backgroundColor: TEXT_PRIMARY },
  retryText: { fontSize: 14, color: '#FFFFFF' },
  card: { marginHorizontal: 16, marginTop: 14, padding: 16, backgroundColor: '#FFFFFF' },
  cardHead: { flexDirection: 'row', alignItems: 'center', marginBottom: 6 },
  cardTitle: { flex: 1, fontSize: 15, fontWeight: '600', color: TEXT_PRIMARY },
  rankTitle: { marginBottom: 10 },
  donut: { marginBottom: 12 },
  tabs: { flexDirection: 'row', gap: 6 },
  tab: { paddingHorizontal: 12, paddingVertical: 4, borderRadius: 12, backgroundColor: '#F2F2F2' },
  tabActive: { backgroundColor: TEXT_PRIMARY },
  tabText: { fontSize: 12.5, color: TEXT_PRIMARY },
  tabTextActive: { color: '#FFFFFF' },
  grid: { marginHorizontal: 16, marginTop: 14, flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  fact: { width: '48.5%', padding: 14, backgroundColor: '#FFFFFF' },
  factTitle: { fontSize: 12.5, color: '#777777' },
  factLine: { marginTop: 6, flexDirection: 'row', alignItems: 'center', gap: 6 },
  factValue: { flexShrink: 1, fontSize: 17, fontWeight: '600', color: TEXT_PRIMARY, fontVariant: ['tabular-nums'] },
  factDetail: { marginTop: 4, fontSize: 12, color: '#999999' },
  biggest: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12 },
  pressed: { opacity: 0.8 },
  biggestIcon: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F7F7F7' },
  biggestBody: { flex: 1, marginLeft: 10 },
  biggestName: { marginTop: 3, fontSize: 14.5, color: TEXT_PRIMARY },
  biggestAmount: { marginRight: 6, fontSize: 16, color: TEXT_PRIMARY, fontVariant: ['tabular-nums'] },
});
