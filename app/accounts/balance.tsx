import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { AccessibilityInfo } from 'react-native';

import { AmountKeypadPage } from '@/components/rich/AmountKeypadPage';
import { getDb } from '@/src/db/db';
import { createAccountWithBalance } from '@/src/db/repo/accounts';
import { accountGroupFrom } from '@/src/domain/accountKinds';
import { ACCOUNT_TYPES } from '@/src/domain/accounts';
import type { AccountType } from '@/src/domain/types';
import { isoDateToday } from '@/src/utils/date';
import { parseCurrencyToCents } from '@/src/utils/money';

const MAX_CENTS = 9_999_999_999;

/**
 * Adding an account, step 2: its balance today (a credit account's amount owed), on the green
 * keypad page. Not captured from the original; it follows 设置预算金额. A non-zero amount is
 * recorded as the account's first 余额更新.
 */
export default function NewAccountBalanceScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ group?: string; name?: string; type?: string; icon?: string }>();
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
      saving={saving}
      onBack={() => router.back()}
      onDone={(text) => void finish(text)}
      onEdit={() => setHint(null)}
    />
  );
}
