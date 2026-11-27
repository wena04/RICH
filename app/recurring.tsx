import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StatusBar, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CategoryIcon } from '@/components/icons/CategoryIcon';
import { RichChevron } from '@/components/rich/RichChevron';
import { ScreenHeader } from '@/components/rich/ScreenHeader';
import { useScaledStyles } from '@/components/rich/useScaledStyles';
import { INCOME_TEXT_GREEN, PRIMARY_GREEN, TEXT_PRIMARY } from '@/constants/Colors';
import { getDb } from '@/src/db/db';
import { type RecurringRuleListItem, listRecurringRules } from '@/src/db/repo/recurring';
import { formatMoney } from '@/src/domain/currency';
import { describeSchedule } from '@/src/features/recurring/schedule';
import { formatIsoDateCN } from '@/src/utils/date';

/**
 * 周期记账 (我的 and 设置): rules that record the same expense or income every week, month or year —
 * rent, subscriptions, salary. Not in the original app.
 */
export default function RecurringScreen() {
  const router = useRouter();
  const styles = useScaledStyles(baseStyles, { keep: { headerAction: true } });
  const [rules, setRules] = useState<RecurringRuleListItem[] | null>(null);
  const [failed, setFailed] = useState(false);

  useFocusEffect(
    useCallback(() => {
      setFailed(false);
      void getDb()
        .then(listRecurringRules)
        .then(setRules)
        .catch((error) => {
          console.error('Failed to load recurring rules:', error);
          setFailed(true);
        });
    }, []),
  );

  const add = () => router.push('/recurring-edit');
  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <StatusBar barStyle="dark-content" backgroundColor={PRIMARY_GREEN} />
      <ScreenHeader
        title="周期记账"
        onBack={() => router.back()}
        backgroundColor={PRIMARY_GREEN}
        right={
          <Pressable onPress={add} hitSlop={8} accessibilityRole="button" accessibilityLabel="添加周期记账">
            <Text style={styles.headerAction}>添加</Text>
          </Pressable>
        }
      />
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        {failed ? (
          <Text style={styles.empty}>暂时无法读取周期记账</Text>
        ) : rules == null ? (
          <ActivityIndicator color={PRIMARY_GREEN} style={styles.loading} />
        ) : rules.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyTitle}>房租、订阅、工资，设好一次就自动记</Text>
            <Text style={styles.empty}>每周、每月或每年在同一天记上一笔，到期的记录会在打开 Rich记账 时补上。</Text>
            <Pressable onPress={add} style={({ pressed }) => [styles.addButton, pressed && styles.pressed]} accessibilityRole="button">
              <Text style={styles.addButtonText}>添加周期记账</Text>
            </Pressable>
          </View>
        ) : (
          <>
            <View style={styles.group}>
              {rules.map((rule, index) => {
                const title = rule.note || rule.categoryName;
                const amount = formatMoney(rule.amountCents, rule.currency);
                const sign = rule.type === 'expense' ? '−' : '+';
                return (
                  <Pressable
                    key={rule.id}
                    onPress={() => router.push({ pathname: '/recurring-edit', params: { id: rule.id } })}
                    style={({ pressed }) => [styles.row, index > 0 && styles.rowRule, pressed && styles.pressed]}
                    accessibilityRole="button"
                    accessibilityLabel={`${title}，${describeSchedule(rule.startDate, rule.frequency)}，${rule.accountName}，${
                      rule.type === 'expense' ? '支出' : '收入'
                    } ${amount}，${rule.isPaused ? '已暂停' : `下次 ${formatIsoDateCN(rule.nextDate, true)}`}`}
                  >
                    <View style={styles.icon}>
                      <CategoryIcon id={rule.categoryIcon ?? undefined} name={rule.categoryName} size={34} />
                    </View>
                    <View style={styles.body}>
                      <Text style={styles.title} numberOfLines={1}>
                        {title}
                      </Text>
                      <Text style={styles.sub} numberOfLines={1}>
                        {describeSchedule(rule.startDate, rule.frequency)} · {rule.accountName}
                      </Text>
                    </View>
                    <View style={styles.right}>
                      <Text style={[styles.amount, rule.type === 'income' && styles.income, rule.isPaused && styles.paused]}>
                        {sign}
                        {amount}
                      </Text>
                      <Text style={styles.next}>{rule.isPaused ? '已暂停' : `下次 ${formatIsoDateCN(rule.nextDate)}`}</Text>
                    </View>
                    <RichChevron tone="muted" />
                  </Pressable>
                );
              })}
            </View>
            <Text style={styles.note}>到期的记录会在打开 Rich记账 时自动记上。修改只影响之后的记录。</Text>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const baseStyles = StyleSheet.create({
  container: { flex: 1, backgroundColor: PRIMARY_GREEN },
  headerAction: { fontSize: 17, color: TEXT_PRIMARY },
  scroll: { flex: 1, backgroundColor: '#F5F5F5' },
  content: { paddingTop: 20, paddingBottom: 40 },
  loading: { marginTop: 60 },
  group: { marginHorizontal: 16, backgroundColor: '#FFFFFF', borderRadius: 3, overflow: 'hidden' },
  row: { minHeight: 68, flexDirection: 'row', alignItems: 'center', paddingLeft: 12, paddingRight: 10 },
  rowRule: { borderTopWidth: 1, borderTopColor: '#F5F5F5' },
  pressed: { opacity: 0.75 },
  icon: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F7F7F7' },
  body: { flex: 1, marginLeft: 10 },
  title: { fontSize: 15.5, color: TEXT_PRIMARY },
  sub: { marginTop: 3, fontSize: 12, color: '#777777' },
  right: { alignItems: 'flex-end', marginRight: 6 },
  amount: { fontSize: 15.5, color: TEXT_PRIMARY, fontVariant: ['tabular-nums'] },
  income: { color: INCOME_TEXT_GREEN },
  paused: { color: '#AFAFAF' },
  next: { marginTop: 3, fontSize: 11.5, color: '#999999' },
  note: { marginTop: 12, marginHorizontal: 20, fontSize: 12, lineHeight: 17, color: '#999999' },
  emptyBox: { alignItems: 'center', paddingTop: 50, paddingHorizontal: 30 },
  emptyTitle: { fontSize: 16, fontWeight: '600', color: TEXT_PRIMARY, textAlign: 'center' },
  empty: { marginTop: 8, fontSize: 13, lineHeight: 19, color: '#777777', textAlign: 'center' },
  addButton: { marginTop: 22, paddingHorizontal: 22, paddingVertical: 11, backgroundColor: TEXT_PRIMARY },
  addButtonText: { fontSize: 15, color: '#FFFFFF' },
});
