import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { AccessibilityInfo, Pressable, StyleSheet, Text } from 'react-native';

import { useCurrency } from '@/components/currency/CurrencyContext';
import { CurrencyPickerSheet } from '@/components/currency/CurrencyPickerSheet';

import { AmountKeypadPage } from '@/components/rich/AmountKeypadPage';
import { getDb } from '@/src/db/db';
import { createAccountWithBalance } from '@/src/db/repo/accounts';
import { accountGroupFrom } from '@/src/domain/accountKinds';
import { ACCOUNT_TYPES } from '@/src/domain/accounts';
import { type CurrencyCode, currencyInfo, currencyUnit, isCurrency } from '@/src/domain/currency';
import type { AccountType } from '@/src/domain/types';
import { isoDateToday } from '@/src/utils/date';
import { parseCurrencyToCents } from '@/src/utils/money';

const MAX_CENTS = 9_999_999_999;

/**
 * Adding an account, step 2: its balance today (a credit account's amount owed), on the green
 * keypad page. Not captured from the original; it follows 设置预算金额. A non-zero amount is
 * recorded as the account's first 余额更新. The 币种 chip sets the account's currency.
 */
export default function NewAccountBalanceScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ group?: string; name?: string; type?: string; icon?: string; currency?: string }>();
  // The kind's currency (美元 for a US account), else the 统计货币; changeable here.
  const { display } = useCurrency();
  const [currency, setCurrency] = useState<CurrencyCode>(isCurrency(params.currency) ? params.currency : display);
  const [picking, setPicking] = useState(false);
  const group = accountGroupFrom(params.group);
  const credit = group === '信用账户';
  const type: AccountType = ACCOUNT_TYPES.includes(params.type as AccountType) ? (params.type as AccountType) : 'cash';
  const [hint, setHint] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function finish(text: string) {
    const cents = parseCurrencyToCents(text || '0');
    if (cents == null || cents < 0 || cents > MAX_CENTS) {
      setHint('请输入有效的金额');
      return;
    }
    setSaving(true);
    try {
      const db = await getDb();
      await createAccountWithBalance(db, {
        name: params.name ?? '',
        type,
        icon: params.icon ?? null,
        currency,
        openingCents: credit ? -cents : cents,
        date: isoDateToday(),
      });
      // Close both steps and land back on 资产管理.
      router.dismiss(2);
    } catch (error) {
      console.error('Failed to add the account:', error);
      const message = /UNIQUE/i.test(String(error)) ? '已有同名账户，返回换个名字吧' : '账户没有添加，请稍后再试';
      setHint(message);
      AccessibilityInfo.announceForAccessibility?.(message);
      setSaving(false);
    }
  }

  return (
    <AmountKeypadPage
      title={credit ? '设置当前欠款' : '设置账户余额'}
      prompt={credit ? `请输入${params.name ?? '账户'}当前欠款` : `请输入${params.name ?? '账户'}当前余额`}
      hint={hint}
      symbol={currencyInfo(currency).symbol}
      unit={currencyUnit(currency)}
      accessory={
        <>
          <Pressable
            onPress={() => setPicking(true)}
            hitSlop={8}
            style={({ pressed }) => [styles.currencyChip, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel={`币种，${currencyInfo(currency).name}`}
            accessibilityHint="更换这个账户的币种"
          >
            <Text style={styles.currencyText}>
              币种：{currencyInfo(currency).name} {currency} ▾
            </Text>
          </Pressable>
          <CurrencyPickerSheet
            visible={picking}
            title="账户币种"
            selected={currency}
            onSelect={(code) => {
              setCurrency(code);
              setPicking(false);
            }}
            onClose={() => setPicking(false)}
          />
        </>
      }
      saving={saving}
      onBack={() => router.back()}
      onDone={(text) => void finish(text)}
      onEdit={() => setHint(null)}
    />
  );
}

const styles = StyleSheet.create({
  currencyChip: { marginTop: 18, paddingHorizontal: 14, paddingVertical: 7, borderRadius: 16, backgroundColor: 'rgba(0,0,0,0.08)' },
  pressed: { opacity: 0.7 },
  currencyText: { fontSize: 14, color: '#333333' },
});
