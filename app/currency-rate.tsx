import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert } from 'react-native';

import { useCurrency } from '@/components/currency/CurrencyContext';
import { AmountKeypadPage } from '@/components/rich/AmountKeypadPage';
import { getDb } from '@/src/db/db';
import { setRate, setRatesAuto } from '@/src/db/repo/currency';
import { currencyFrom, currencyInfo } from '@/src/domain/currency';
import { centsToYuan, parseCurrencyToCents } from '@/src/utils/money';

/**
 * One rate on the green keypad page, typed as 人民币 per 100 units (two decimals there give the
 * rate four).
 */
export default function CurrencyRateScreen() {
  const router = useRouter();
  const { code: codeParam } = useLocalSearchParams<{ code?: string }>();
  const code = currencyFrom(codeParam);
  const info = currencyInfo(code);
  const { rates, reload } = useCurrency();
  const [hint, setHint] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function save(text: string) {
    const cents = parseCurrencyToCents(text || '0');
    if (cents == null || cents <= 0) {
      setHint('请输入大于 0 的汇率');
      return;
    }
    setSaving(true);
    try {
      const db = await getDb();
      await setRate(db, code, cents / 10000);
      // A rate typed in by hand stays: automatic updates turn off.
      await setRatesAuto(db, false);
      await reload();
      router.back();
    } catch {
      setSaving(false);
      Alert.alert('汇率没有保存', '请稍后重试。');
    }
  }

  return (
    <AmountKeypadPage
      title={`${info.name}汇率`}
      prompt={`100 ${info.name}（${code}）可以换多少人民币`}
      hint={hint}
      footnote="保存后改为手动汇率，自动更新会关闭"
      initialAmount={centsToYuan(Math.round(rates[code] * 10000))}
      saving={saving}
      onBack={() => router.back()}
      onDone={(text) => void save(text)}
      onEdit={() => setHint(null)}
    />
  );
}
