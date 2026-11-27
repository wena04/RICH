import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Image, Pressable, ScrollView, StatusBar, StyleSheet, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useCurrency } from '@/components/currency/CurrencyContext';
import { RichChevron } from '@/components/rich/RichChevron';
import { ScreenHeader } from '@/components/rich/ScreenHeader';
import { useScaledStyles } from '@/components/rich/useScaledStyles';
import { PRIMARY_GREEN, TEXT_PRIMARY, TEXT_SECONDARY } from '@/constants/Colors';
import { getDb } from '@/src/db/db';
import { type RatesStatus, getRatesStatus, listCurrenciesInUse, setDisplayCurrency, setRatesAuto } from '@/src/db/repo/currency';
import { RATES_SOURCE } from '@/src/features/currency/onlineRates';
import { formatIsoDateCN } from '@/src/utils/date';
import { BASE_CURRENCY, CURRENCIES, type CurrencyCode } from '@/src/domain/currency';
import { centsToYuan } from '@/src/utils/money';

const SELECTED = require('../assets/images/ui/btn_select.png');
const UNSELECTED = require('../assets/images/ui/btn_unselect.png');

/**
 * 货币与汇率 (设置): the 统计货币 that totals across accounts are shown in, and the rates used to
 * convert: the European Central Bank's daily reference rates, fetched automatically (the app's only
 * network request), or typed in by hand with 自动更新 off.
 */
export default function CurrencyScreen() {
  const router = useRouter();
  const styles = useScaledStyles(baseStyles);
  const { display, rates, reload, refreshRates } = useCurrency();
  const [inUse, setInUse] = useState<CurrencyCode[]>([]);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<RatesStatus | null>(null);
  const [updating, setUpdating] = useState(false);
  const [updateFailed, setUpdateFailed] = useState(false);

  const readStatus = useCallback(async () => {
    const db = await getDb();
    const [used, next] = await Promise.all([listCurrenciesInUse(db), getRatesStatus(db)]);
    setInUse(used);
    setStatus(next);
  }, []);
  useFocusEffect(
    useCallback(() => {
      readStatus().catch(() => undefined);
    }, [readStatus]),
  );

  async function updateNow() {
    if (updating) return;
    setUpdating(true);
    setUpdateFailed(false);
    try {
      setUpdateFailed(!(await refreshRates()));
      await readStatus();
    } finally {
      setUpdating(false);
    }
  }

  async function toggleAuto(next: boolean) {
    try {
      await setRatesAuto(await getDb(), next);
      await readStatus();
      if (next) void updateNow();
    } catch {
      Alert.alert('没有保存', '请稍后重试。');
    }
  }

  async function choose(code: CurrencyCode) {
    if (busy || code === display) return;
    setBusy(true);
    try {
      await setDisplayCurrency(await getDb(), code);
      await reload();
    } catch {
      Alert.alert('没有保存', '请稍后重试。');
    } finally {
      setBusy(false);
    }
  }

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <StatusBar barStyle="dark-content" backgroundColor={PRIMARY_GREEN} />
      <ScreenHeader title="货币与汇率" onBack={() => router.back()} backgroundColor={PRIMARY_GREEN} />
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        <Text style={styles.sectionTitle}>统计货币</Text>
        <Text style={styles.sectionNote}>总资产、收支合计、结余和趋势图都换算成它显示。每个账户仍按自己的币种记账。</Text>
        <View style={styles.group}>
          {CURRENCIES.map((c, index) => {
            const active = c.code === display;
            return (
              <Pressable
                key={c.code}
                onPress={() => void choose(c.code)}
                disabled={busy}
                style={({ pressed }) => [styles.row, index > 0 && styles.rowRule, pressed && styles.pressed]}
                accessibilityRole="radio"
                accessibilityState={{ checked: active, disabled: busy }}
                aria-checked={active}
                accessibilityLabel={`统计货币${c.name}`}
              >
                <Text style={styles.symbol}>{c.symbol}</Text>
                <Text style={styles.label}>
                  {c.name} <Text style={styles.code}>{c.code}</Text>
                </Text>
                <Image source={active ? SELECTED : UNSELECTED} style={styles.radio} accessible={false} />
              </Pressable>
            );
          })}
        </View>

        <Text style={[styles.sectionTitle, styles.sectionGap]}>汇率</Text>
        <View style={[styles.group, styles.autoGroup]}>
          <View style={styles.row}>
            <Text style={styles.label}>自动更新汇率</Text>
            <Switch
              value={status?.auto ?? true}
              onValueChange={(value) => void toggleAuto(value)}
              trackColor={{ false: '#E5E5EA', true: PRIMARY_GREEN }}
              accessibilityLabel="自动更新汇率"
            />
          </View>
          {status?.auto ? (
            <View style={[styles.row, styles.rowRule]}>
              <Text style={styles.statusText} accessibilityLiveRegion="polite">
                {updating
                  ? '正在更新…'
                  : updateFailed
                    ? '没能更新（可能没有联网），正在使用上次的汇率'
                    : status.date
                      ? `${formatIsoDateCN(status.date, true)}的汇率`
                      : '还没有更新过'}
              </Text>
              <Pressable onPress={() => void updateNow()} disabled={updating} hitSlop={8} accessibilityRole="button" style={styles.updateButton}>
                <Text style={styles.updateText}>立即更新</Text>
              </Pressable>
            </View>
          ) : null}
        </View>
        <Text style={styles.sectionNote}>
          {status?.auto
            ? `来自${RATES_SOURCE}，每天自动更新。只会联网获取公开汇率，不会发送你的任何数据。点下面的汇率可以改为手动填写。`
            : '已改为手动填写，汇率不会自动更新。打开“自动更新汇率”可恢复。'}
        </Text>
        <View style={styles.group}>
          {CURRENCIES.filter((c) => c.code !== BASE_CURRENCY).map((c, index) => (
            <Pressable
              key={c.code}
              onPress={() => router.push({ pathname: '/currency-rate', params: { code: c.code } })}
              style={({ pressed }) => [styles.row, index > 0 && styles.rowRule, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel={`100${c.name}等于${centsToYuan(Math.round(rates[c.code] * 10000))}人民币，修改汇率`}
            >
              <Text style={styles.label}>
                100 {c.name}
                {inUse.includes(c.code) ? <Text style={styles.inUse}>  使用中</Text> : null}
              </Text>
              <Text style={styles.value}>= ¥{centsToYuan(Math.round(rates[c.code] * 10000))}</Text>
              <RichChevron tone="muted" />
            </Pressable>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const baseStyles = StyleSheet.create({
  container: { flex: 1, backgroundColor: PRIMARY_GREEN },
  scroll: { flex: 1, backgroundColor: '#F5F5F5' },
  content: { paddingTop: 20, paddingBottom: 40 },
  sectionTitle: { marginHorizontal: 20, fontSize: 13, color: TEXT_SECONDARY },
  sectionGap: { marginTop: 24 },
  sectionNote: { marginHorizontal: 20, marginTop: 4, marginBottom: 8, fontSize: 12, lineHeight: 17, color: '#999999' },
  group: { marginHorizontal: 16, backgroundColor: '#FFFFFF', borderRadius: 3, overflow: 'hidden' },
  row: { minHeight: 52, flexDirection: 'row', alignItems: 'center', paddingLeft: 16, paddingRight: 12 },
  rowRule: { borderTopWidth: 1, borderTopColor: '#F5F5F5' },
  pressed: { backgroundColor: '#F2F5F3' },
  symbol: { width: 40, fontSize: 16, fontWeight: '600', color: TEXT_PRIMARY },
  label: { flex: 1, fontSize: 15.5, color: TEXT_PRIMARY },
  code: { fontSize: 13, color: '#999999' },
  inUse: { fontSize: 12, color: PRIMARY_GREEN },
  value: { marginRight: 6, fontSize: 15.5, color: TEXT_PRIMARY, fontVariant: ['tabular-nums'] },
  autoGroup: { marginBottom: 8 },
  statusText: { flex: 1, fontSize: 13, color: TEXT_SECONDARY },
  updateButton: { paddingHorizontal: 12, paddingVertical: 6, backgroundColor: TEXT_PRIMARY },
  updateText: { fontSize: 13, color: '#FFFFFF' },
  radio: { width: 29.75, height: 29.75 },
});
