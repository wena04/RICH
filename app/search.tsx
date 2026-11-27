import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StatusBar, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useCurrency } from '@/components/currency/CurrencyContext';
import { LedgerDays, groupLedgerByDay } from '@/components/rich/LedgerList';
import { ScreenHeader } from '@/components/rich/ScreenHeader';
import { SearchGlyph } from '@/components/rich/SearchGlyph';
import { useScaledStyles } from '@/components/rich/useScaledStyles';
import { PRIMARY_GREEN, TEXT_PRIMARY } from '@/constants/Colors';
import { getDb } from '@/src/db/db';
import { type TransactionListItem, listTransactions, searchTerms } from '@/src/db/repo/transactions';
import { centsToYuan } from '@/src/utils/money';

const LIMIT = 500;
const TYPES = [
  { key: 'all', label: '全部' },
  { key: 'expense', label: '支出' },
  { key: 'income', label: '收入' },
] as const;
type TypeKey = (typeof TYPES)[number]['key'];

/**
 * 搜索记录 (from 我的 and 全部账单): records whose note, category, subcategory or account matches
 * every word, or whose amount is the number typed; grouped by day like Home, totals in the 统计货币.
 */
export default function SearchScreen() {
  const router = useRouter();
  const styles = useScaledStyles(baseStyles, { keep: { input: true } });
  const { toDisplay, displaySymbol } = useCurrency();
  const [query, setQuery] = useState('');
  const [type, setType] = useState<TypeKey>('all');
  const [results, setResults] = useState<TransactionListItem[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [failed, setFailed] = useState(false);
  const request = useRef(0);

  const run = useCallback(async (text: string, kind: TypeKey) => {
    const id = ++request.current;
    if (!searchTerms(text).length) {
      setResults(null);
      setSearching(false);
      setFailed(false);
      return;
    }
    setSearching(true);
    setFailed(false);
    try {
      const rows = await listTransactions(await getDb(), {
        search: text,
        type: kind === 'all' ? undefined : kind,
        limit: LIMIT,
      });
      if (id === request.current) setResults(rows);
    } catch (error) {
      console.error('Search failed:', error);
      if (id === request.current) setFailed(true);
    } finally {
      if (id === request.current) setSearching(false);
    }
  }, []);

  // Search as the person types, a moment after they pause.
  useEffect(() => {
    const timer = setTimeout(() => void run(query, type), 200);
    return () => clearTimeout(timer);
  }, [query, type, run]);

  // Coming back from a record (edited or deleted) refreshes the results for what's typed now.
  const latest = useRef({ query, type });
  latest.current = { query, type };
  const focused = useRef(false);
  useFocusEffect(
    useCallback(() => {
      // The first focus is covered by the typing effect above.
      if (focused.current) void run(latest.current.query, latest.current.type);
      focused.current = true;
    }, [run]),
  );

  const days = useMemo(() => groupLedgerByDay(results ?? [], { toDisplay }), [results, toDisplay]);
  const totals = useMemo(() => {
    let expense = 0;
    let income = 0;
    for (const t of results ?? []) {
      if (t.type === 'expense') expense += toDisplay(t.amountCents, t.account.currency);
      else if (t.type === 'income') income += toDisplay(t.amountCents, t.account.currency);
    }
    return { expense, income };
  }, [results, toDisplay]);

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <StatusBar barStyle="dark-content" backgroundColor={PRIMARY_GREEN} />
      <ScreenHeader title="搜索记录" onBack={() => router.back()} backgroundColor={PRIMARY_GREEN} />
      <View style={styles.band}>
        <View style={styles.field}>
          <SearchGlyph size={18} accent={false} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="搜索备注、分类、账户或金额"
            placeholderTextColor="#C5C5C6"
            style={styles.input}
            autoFocus
            returnKeyType="search"
            clearButtonMode="while-editing"
            accessibilityLabel="搜索记录"
          />
          {query ? (
            <Pressable onPress={() => setQuery('')} hitSlop={10} accessibilityRole="button" accessibilityLabel="清除搜索">
              <Text style={styles.clear}>✕</Text>
            </Pressable>
          ) : null}
        </View>
        <View style={styles.chips} accessibilityRole="tablist">
          {TYPES.map((t) => (
            <Pressable
              key={t.key}
              onPress={() => setType(t.key)}
              style={[styles.chip, type === t.key && styles.chipActive]}
              accessibilityRole="tab"
              accessibilityState={{ selected: type === t.key }}
              aria-selected={type === t.key}
            >
              <Text style={[styles.chipText, type === t.key && styles.chipTextActive]}>{t.label}</Text>
            </Pressable>
          ))}
        </View>
      </View>

      <ScrollView style={styles.list} contentContainerStyle={styles.listContent} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
        {failed ? (
          <View style={styles.state}>
            <Text style={styles.stateText}>暂时无法搜索</Text>
            <Pressable onPress={() => void run(query, type)} style={styles.retry} accessibilityRole="button">
              <Text style={styles.retryText}>重新搜索</Text>
            </Pressable>
          </View>
        ) : results == null ? (
          <View style={styles.state}>
            {searching ? <ActivityIndicator color={PRIMARY_GREEN} /> : <Text style={styles.stateText}>输入关键词，例如“拿铁”“房租”或“25”</Text>}
          </View>
        ) : results.length === 0 ? (
          <View style={styles.state}>
            <Text style={styles.stateText}>没有找到相关记录</Text>
          </View>
        ) : (
          <>
            <View style={styles.summary} accessibilityLiveRegion="polite">
              <Text style={styles.summaryText}>
                {/* At the limit the totals cover only these. */}
                {results.length >= LIMIT ? `最近 ${LIMIT} 笔的合计` : `${results.length} 笔`}
                {searching ? '  ·  搜索中…' : ''}
              </Text>
              <Text style={styles.summaryText}>
                {type !== 'income' ? `支出 ${displaySymbol}${centsToYuan(totals.expense)}` : ''}
                {type === 'all' ? '  ·  ' : ''}
                {type !== 'expense' ? `收入 ${displaySymbol}${centsToYuan(totals.income)}` : ''}
              </Text>
            </View>
            <LedgerDays days={days} withYear onOpen={(t) => router.push(`/transaction/${t.id}`)} />
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const baseStyles = StyleSheet.create({
  container: { flex: 1, backgroundColor: PRIMARY_GREEN },
  band: { paddingHorizontal: 20.7, paddingTop: 10, paddingBottom: 14, backgroundColor: PRIMARY_GREEN },
  field: { height: 44, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, backgroundColor: '#FFFFFF' },
  input: { flex: 1, marginLeft: 8, fontSize: 15.5, color: TEXT_PRIMARY, paddingVertical: 0, outlineStyle: 'none' } as object,
  clear: { paddingHorizontal: 4, fontSize: 14, color: '#AFAFAF' },
  chips: { flexDirection: 'row', gap: 8, marginTop: 10 },
  chip: { paddingHorizontal: 14, paddingVertical: 5, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.45)' },
  chipActive: { backgroundColor: TEXT_PRIMARY },
  chipText: { fontSize: 13, color: TEXT_PRIMARY },
  chipTextActive: { color: '#FFFFFF' },
  list: { flex: 1, backgroundColor: '#FFFFFF' },
  listContent: { paddingBottom: 40 },
  summary: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 24.7, paddingTop: 14, paddingBottom: 4 },
  summaryText: { fontSize: 12.5, color: '#777777', fontVariant: ['tabular-nums'] },
  state: { alignItems: 'center', paddingVertical: 60, paddingHorizontal: 30 },
  stateText: { fontSize: 14, lineHeight: 20, color: '#777777', textAlign: 'center' },
  retry: { marginTop: 14, paddingHorizontal: 18, paddingVertical: 10, backgroundColor: TEXT_PRIMARY },
  retryText: { fontSize: 14, color: '#FFFFFF' },
});
