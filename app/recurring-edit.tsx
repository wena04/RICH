import { useLocalSearchParams, useRouter } from 'expo-router';
import { type ReactNode, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { DatePickerModal } from '@/components/DatePickerModal';
import { CategoryIcon } from '@/components/icons/CategoryIcon';
import { AccountIcon } from '@/components/rich/AccountIcon';
import { RichChevron } from '@/components/rich/RichChevron';
import { ScreenHeader } from '@/components/rich/ScreenHeader';
import { useScaledStyles } from '@/components/rich/useScaledStyles';
import { PRIMARY_GREEN, TEXT_PRIMARY } from '@/constants/Colors';
import { getDb } from '@/src/db/db';
import { getLastUsedAccountId, listAccounts } from '@/src/db/repo/accounts';
import { listCategories, listSubcategories } from '@/src/db/repo/categories';
import {
  createRecurringRule,
  deleteRecurringRule,
  getRecurringRule,
  runRecurringRules,
  setRecurringPaused,
  updateRecurringRule,
} from '@/src/db/repo/recurring';
import { sortCategoriesForDisplay } from '@/src/domain/categories';
import { currencySymbol } from '@/src/domain/currency';
import type { Account, Category, Subcategory } from '@/src/domain/types';
import { FREQUENCIES, FREQUENCY_LABEL, type Frequency, describeSchedule } from '@/src/features/recurring/schedule';
import { formatIsoDateCN, isoDateToday } from '@/src/utils/date';
import { centsToCurrencyString, parseCurrencyToCents } from '@/src/utils/money';

type Kind = 'expense' | 'income';

/** Add (no `?id=`) or edit a 周期记账 rule. */
export default function RecurringEditScreen() {
  const styles = useScaledStyles(baseStyles, { keep: { headerAction: true } });
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const [loaded, setLoaded] = useState(false);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [subcategories, setSubcategories] = useState<Subcategory[]>([]);
  const [type, setType] = useState<Kind>('expense');
  const [amount, setAmount] = useState('');
  const [accountId, setAccountId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [subcategoryId, setSubcategoryId] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [frequency, setFrequency] = useState<Frequency>('monthly');
  const [startDate, setStartDate] = useState(isoDateToday());
  const [paused, setPaused] = useState(false);
  const [sheet, setSheet] = useState<'category' | 'account' | null>(null);
  const [picking, setPicking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    setLoadFailed(false);
    (async () => {
      const db = await getDb();
      const [accountRows, categoryRows, lastUsed] = await Promise.all([listAccounts(db), listCategories(db), getLastUsedAccountId(db)]);
      setAccounts(accountRows);
      setCategories(categoryRows);
      if (id) {
        const rule = await getRecurringRule(db, id);
        if (!rule) {
          router.back();
          return;
        }
        setType(rule.type);
        setAmount(centsToCurrencyString(rule.amountCents));
        setAccountId(rule.accountId);
        setCategoryId(rule.categoryId);
        setSubcategoryId(rule.subcategoryId);
        setNote(rule.note ?? '');
        setFrequency(rule.frequency);
        setStartDate(rule.startDate);
        setPaused(rule.isPaused);
      } else {
        setAccountId(accountRows.find((a) => a.id === lastUsed)?.id ?? accountRows[0]?.id ?? '');
        setCategoryId(sortCategoriesForDisplay(categoryRows.filter((c) => c.kind !== 'income'), 'expense')[0]?.id ?? '');
      }
      setLoaded(true);
    })().catch((error) => {
      console.error('Failed to load the recurring rule:', error);
      setLoadFailed(true);
    });
  }, [id, router, attempt]);

  const choices = useMemo(
    () => sortCategoriesForDisplay(categories.filter((c) => c.kind === 'both' || c.kind === type), type),
    [categories, type],
  );
  const category = categories.find((c) => c.id === categoryId) ?? null;
  const account = accounts.find((a) => a.id === accountId) ?? null;

  // A category of the other kind can't stay chosen when the type flips.
  useEffect(() => {
    if (!loaded || !categories.length) return;
    if (!choices.some((c) => c.id === categoryId)) {
      setCategoryId(choices[0]?.id ?? '');
      setSubcategoryId(null);
    }
  }, [choices, categoryId, categories.length, loaded]);

  useEffect(() => {
    if (!categoryId) return setSubcategories([]);
    void getDb()
      .then((db) => listSubcategories(db, categoryId))
      .then(setSubcategories)
      .catch(() => setSubcategories([]));
  }, [categoryId]);

  async function save() {
    if (saving) return;
    const cents = parseCurrencyToCents(amount.replace(/^[¥$€£]/, ''));
    if (cents == null || cents <= 0) return Alert.alert('检查金额', '请输入大于 0 的金额。');
    if (!account || !category) return Alert.alert('还差一点', '请选择账户和分类。');
    setSaving(true);
    try {
      const db = await getDb();
      const today = isoDateToday();
      const input = {
        type,
        amountCents: cents,
        accountId: account.id,
        categoryId: category.id,
        subcategoryId,
        note: note.trim().slice(0, 100) || null,
        frequency,
        startDate,
      };
      let savedId = id;
      if (id) await updateRecurringRule(db, id, input, today);
      else savedId = await createRecurringRule(db, input);
      // Saved: making its due records is separate, so a problem there can't look like a failed save
      // (and invite a second copy of the rule). It runs before leaving so the list shows the result.
      let made = 0;
      try {
        made = savedId ? await runRecurringRules(db, today, savedId) : 0;
      } catch (error) {
        console.error('Recurring records failed after saving:', error);
      }
      router.back();
      if (made > 0) Alert.alert('已记上', `按计划补记了 ${made} 笔。`);
    } catch (error) {
      console.error('Failed to save the recurring rule:', error);
      Alert.alert('没有保存', '请检查后重试。');
      setSaving(false);
    }
  }

  async function togglePaused() {
    if (!id) return;
    try {
      await setRecurringPaused(await getDb(), id, !paused, isoDateToday());
      setPaused(!paused);
    } catch {
      Alert.alert('没有保存', '请稍后重试。');
    }
  }

  function remove() {
    if (!id) return;
    Alert.alert('删除这个周期记账？', '已经记上的记录会保留。', [
      { text: '取消', style: 'cancel' },
      {
        text: '删除',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteRecurringRule(await getDb(), id);
            router.back();
          } catch {
            Alert.alert('没有删除', '请稍后重试。');
          }
        },
      },
    ]);
  }

  const past = !id && startDate < isoDateToday();
  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <StatusBar barStyle="dark-content" backgroundColor={PRIMARY_GREEN} />
      <ScreenHeader
        title={id ? '编辑周期记账' : '添加周期记账'}
        onBack={() => router.back()}
        backgroundColor={PRIMARY_GREEN}
        right={
          <Pressable onPress={() => void save()} disabled={saving || !loaded} hitSlop={8} accessibilityRole="button" accessibilityLabel="保存周期记账">
            <Text style={styles.headerAction}>{saving ? '保存中' : '保存'}</Text>
          </Pressable>
        }
      />
      {/* The form appears once the rule is read, so nothing typed is overwritten by the load. */}
      {!loaded ? (
        <View style={styles.loading}>
          {loadFailed ? (
            <>
              <Text style={styles.loadText}>暂时无法读取</Text>
              <Pressable onPress={() => setAttempt((n) => n + 1)} style={styles.retry} accessibilityRole="button">
                <Text style={styles.retryText}>重新读取</Text>
              </Pressable>
            </>
          ) : (
            <ActivityIndicator color={PRIMARY_GREEN} />
          )}
        </View>
      ) : (
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView style={styles.scroll} contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 40 }]} keyboardShouldPersistTaps="handled">
          <View style={styles.tabs} accessibilityRole="tablist">
            {(['expense', 'income'] as const).map((k) => (
              <Pressable
                key={k}
                onPress={() => setType(k)}
                style={[styles.tab, type === k && styles.tabActive]}
                accessibilityRole="tab"
                accessibilityState={{ selected: type === k }}
                aria-selected={type === k}
              >
                <Text style={[styles.tabText, type === k && styles.tabTextActive]}>{k === 'expense' ? '支出' : '收入'}</Text>
              </Pressable>
            ))}
          </View>

          <View style={styles.group}>
            <View style={styles.row}>
              <Text style={styles.label}>金额</Text>
              <Text style={styles.symbol}>{currencySymbol(account?.currency ?? 'CNY')}</Text>
              <TextInput
                value={amount}
                onChangeText={(v) => setAmount(v.replace(/[^\d.]/g, '').slice(0, 12))}
                placeholder="0.00"
                placeholderTextColor="#C5C5C6"
                keyboardType="decimal-pad"
                style={styles.amountInput}
                accessibilityLabel="金额"
              />
            </View>
            <Row label="分类" onPress={() => setSheet('category')} accessibilityValue={category?.name}>
              {category ? <CategoryIcon id={category.icon ?? undefined} name={category.name} size={22} /> : null}
              <Text style={styles.value}>{category?.name ?? '请选择'}</Text>
            </Row>
            {subcategories.length ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.subRow}>
                {[{ id: null, name: '不细分' }, ...subcategories].map((s) => (
                  <Pressable
                    key={s.id ?? 'none'}
                    onPress={() => setSubcategoryId(s.id)}
                    style={[styles.chip, subcategoryId === s.id && styles.chipActive]}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: subcategoryId === s.id }}
                    aria-checked={subcategoryId === s.id}
                    accessibilityLabel={`子类${s.name}`}
                  >
                    <Text style={[styles.chipText, subcategoryId === s.id && styles.chipTextActive]}>{s.name}</Text>
                  </Pressable>
                ))}
              </ScrollView>
            ) : null}
            <Row label="账户" onPress={() => setSheet('account')} accessibilityValue={account?.name}>
              {account ? <AccountIcon type={account.type} icon={account.icon} size={22} /> : null}
              <Text style={styles.value}>{account?.name ?? '请选择'}</Text>
            </Row>
          </View>

          <View style={styles.group}>
            <View style={styles.row}>
              <Text style={styles.label}>重复</Text>
              <View style={styles.freqs} accessibilityRole="radiogroup">
                {FREQUENCIES.map((f) => (
                  <Pressable
                    key={f}
                    onPress={() => setFrequency(f)}
                    style={[styles.chip, frequency === f && styles.chipActive]}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: frequency === f }}
                    aria-checked={frequency === f}
                  >
                    <Text style={[styles.chipText, frequency === f && styles.chipTextActive]}>{FREQUENCY_LABEL[f]}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
            <Row label={id ? '开始日期' : '第一笔'} onPress={() => setPicking(true)} accessibilityValue={formatIsoDateCN(startDate, true)}>
              <Text style={styles.value}>{formatIsoDateCN(startDate, true)}</Text>
            </Row>
            <Text style={styles.schedule}>
              {describeSchedule(startDate, frequency)}记一笔
              {past ? '，之前错过的会一起补记' : ''}
            </Text>
          </View>

          <View style={styles.group}>
            <View style={styles.row}>
              <Text style={styles.label}>备注</Text>
              <TextInput
                value={note}
                onChangeText={(v) => setNote(v.slice(0, 100))}
                placeholder="例如 房租、Netflix（选填）"
                placeholderTextColor="#C5C5C6"
                style={styles.noteInput}
                maxLength={100}
                accessibilityLabel="备注"
              />
            </View>
          </View>

          {id ? (
            <>
              <Pressable onPress={() => void togglePaused()} style={({ pressed }) => [styles.secondary, pressed && styles.pressed]} accessibilityRole="button">
                <Text style={styles.secondaryText}>{paused ? '恢复' : '暂停'}</Text>
              </Pressable>
              <Pressable onPress={remove} style={({ pressed }) => [styles.delete, pressed && styles.pressed]} accessibilityRole="button">
                <Text style={styles.deleteText}>删除这个周期记账</Text>
              </Pressable>
              <Text style={styles.hint}>修改只影响之后的记录；已经记上的可以在首页单独编辑。</Text>
            </>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
      )}

      <DatePickerModal visible={picking} value={startDate} onSelect={setStartDate} onClose={() => setPicking(false)} />

      <Modal visible={sheet !== null} transparent animationType="slide" onRequestClose={() => setSheet(null)}>
        <View style={styles.overlay}>
          <Pressable style={styles.backdrop} onPress={() => setSheet(null)} accessibilityRole="button" accessibilityLabel="关闭" />
          <View style={[styles.sheet, { paddingBottom: insets.bottom + 8 }]}>
            <Text style={styles.sheetTitle}>{sheet === 'account' ? '选择账户' : '选择分类'}</Text>
            <ScrollView contentContainerStyle={sheet === 'category' ? styles.grid : undefined}>
              {sheet === 'account'
                ? accounts.map((a) => (
                    <Pressable
                      key={a.id}
                      onPress={() => {
                        setAccountId(a.id);
                        setSheet(null);
                      }}
                      style={({ pressed }) => [styles.sheetRow, pressed && styles.pressedRow]}
                      accessibilityRole="button"
                      accessibilityState={{ selected: a.id === accountId }}
                      accessibilityLabel={`账户${a.name}`}
                    >
                      <AccountIcon type={a.type} icon={a.icon} size={22} />
                      <Text style={styles.sheetName}>{a.name}</Text>
                      <Text style={styles.sheetMeta}>{currencySymbol(a.currency)}</Text>
                    </Pressable>
                  ))
                : choices.map((c) => (
                    <Pressable
                      key={c.id}
                      onPress={() => {
                        setCategoryId(c.id);
                        setSubcategoryId(null);
                        setSheet(null);
                      }}
                      style={({ pressed }) => [styles.cell, pressed && styles.pressedRow]}
                      accessibilityRole="button"
                      accessibilityState={{ selected: c.id === categoryId }}
                      accessibilityLabel={`分类${c.name}`}
                    >
                      <View style={[styles.cellDisc, c.id === categoryId && styles.cellDiscActive]}>
                        <CategoryIcon id={c.icon ?? undefined} name={c.name} size={30} />
                      </View>
                      <Text style={styles.cellName} numberOfLines={1}>
                        {c.name}
                      </Text>
                    </Pressable>
                  ))}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function Row({
  label,
  onPress,
  accessibilityValue,
  children,
}: {
  label: string;
  onPress: () => void;
  accessibilityValue?: string;
  children: ReactNode;
}) {
  const styles = useScaledStyles(baseStyles);
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.row, styles.rowRule, pressed && styles.pressedRow]}
      accessibilityRole="button"
      accessibilityLabel={`${label}，${accessibilityValue ?? '未选择'}`}
    >
      <Text style={styles.label}>{label}</Text>
      <View style={styles.valueBox}>{children}</View>
      <RichChevron tone="muted" />
    </Pressable>
  );
}

// Laid out at 393pt and scaled with the screen (useScaledStyles), like every screen.
const baseStyles = StyleSheet.create({
  container: { flex: 1, backgroundColor: PRIMARY_GREEN },
  flex: { flex: 1 },
  loading: { flex: 1, alignItems: 'center', paddingTop: 60, backgroundColor: '#F5F5F5' },
  loadText: { fontSize: 14, color: '#777777' },
  retry: { marginTop: 14, paddingHorizontal: 18, paddingVertical: 10, backgroundColor: TEXT_PRIMARY },
  retryText: { fontSize: 14, color: '#FFFFFF' },
  headerAction: { fontSize: 17, color: TEXT_PRIMARY },
  scroll: { flex: 1, backgroundColor: '#F5F5F5' },
  content: { paddingTop: 16 },
  tabs: { flexDirection: 'row', alignSelf: 'center', gap: 10, marginBottom: 14 },
  tab: { paddingHorizontal: 22, paddingVertical: 7, borderRadius: 16, backgroundColor: '#FFFFFF' },
  tabActive: { backgroundColor: TEXT_PRIMARY },
  tabText: { fontSize: 15, color: TEXT_PRIMARY },
  tabTextActive: { color: '#FFFFFF' },
  group: { marginHorizontal: 16, marginBottom: 14, backgroundColor: '#FFFFFF', borderRadius: 3, overflow: 'hidden' },
  row: { minHeight: 54, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16 },
  rowRule: { borderTopWidth: 1, borderTopColor: '#F5F5F5' },
  pressed: { opacity: 0.75 },
  pressedRow: { backgroundColor: '#F2F5F3' },
  label: { width: 72, fontSize: 15.5, color: TEXT_PRIMARY },
  symbol: { fontSize: 17, color: TEXT_PRIMARY },
  amountInput: { flex: 1, marginLeft: 4, fontSize: 20, color: TEXT_PRIMARY, paddingVertical: 8, outlineStyle: 'none' } as object,
  valueBox: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 8, marginRight: 6 },
  value: { fontSize: 15.5, color: TEXT_PRIMARY },
  subRow: { gap: 8, paddingHorizontal: 16, paddingBottom: 12 },
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 14, backgroundColor: '#F2F2F2' },
  chipActive: { backgroundColor: TEXT_PRIMARY },
  chipText: { fontSize: 13, color: TEXT_PRIMARY },
  chipTextActive: { color: '#FFFFFF' },
  freqs: { flex: 1, flexDirection: 'row', justifyContent: 'flex-end', gap: 8 },
  schedule: { paddingHorizontal: 16, paddingBottom: 14, fontSize: 12.5, color: '#777777' },
  noteInput: { flex: 1, fontSize: 15.5, color: TEXT_PRIMARY, paddingVertical: 8, outlineStyle: 'none' } as object,
  secondary: { marginHorizontal: 16, marginTop: 6, height: 48, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF' },
  secondaryText: { fontSize: 16, color: TEXT_PRIMARY },
  delete: { marginHorizontal: 16, marginTop: 12, height: 48, alignItems: 'center', justifyContent: 'center', backgroundColor: '#EC5E56' },
  deleteText: { fontSize: 16, color: '#FFFFFF' },
  hint: { marginTop: 12, marginHorizontal: 20, fontSize: 12, lineHeight: 17, color: '#999999' },
  overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.4)' },
  backdrop: { flex: 1 },
  sheet: { maxHeight: '70%', backgroundColor: '#FFFFFF' },
  sheetTitle: { paddingVertical: 14, textAlign: 'center', fontSize: 15.5, color: '#777777' },
  sheetRow: { height: 54, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, gap: 12 },
  sheetName: { flex: 1, fontSize: 15.5, color: TEXT_PRIMARY },
  sheetMeta: { fontSize: 14, color: '#999999' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 8, paddingBottom: 12 },
  cell: { width: '20%', alignItems: 'center', paddingVertical: 10 },
  cellDisc: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F7F7F7' },
  cellDiscActive: { borderWidth: 2, borderColor: TEXT_PRIMARY },
  cellName: { marginTop: 6, fontSize: 12.5, color: TEXT_PRIMARY },
});
