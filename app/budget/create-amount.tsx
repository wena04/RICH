import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { AccessibilityInfo } from 'react-native';

import { useCurrency } from '@/components/currency/CurrencyContext';
import { AmountKeypadPage } from '@/components/rich/AmountKeypadPage';
import { currencyUnit } from '@/src/domain/currency';
import { getDb } from '@/src/db/db';
import { createEnvelope } from '@/src/db/repo/envelopes';
import type { BudgetEnvelopeKind } from '@/src/domain/types';
import { validateEnvelopeForm } from '@/src/features/budgets/envelopeForm';
import { currentMonth } from '@/src/utils/month';

/** Creating a budget, step 3 of 3 (original 设置预算金额): the amount on a green keypad. */
export default function CreateBudgetAmountScreen() {
  const { display, displaySymbol } = useCurrency();
  const router = useRouter();
  const params = useLocalSearchParams<{ kind: BudgetEnvelopeKind; name: string; icon: string }>();
  const kind: BudgetEnvelopeKind = params.kind === 'special' ? 'special' : 'monthly';
  const [saving, setSaving] = useState(false);
  const [hint, setHint] = useState<string | null>(null);

  async function finish(amountText: string) {
    if (saving) return;
    const result = validateEnvelopeForm(kind, {
      name: params.name ?? '',
      icon: params.icon ?? null,
      amountText,
      description: '',
    });
    if (!result.ok) {
      setHint(result.message);
      AccessibilityInfo.announceForAccessibility?.(result.message);
      return;
    }
    setSaving(true);
    try {
      const db = await getDb();
      await createEnvelope(db, {
        kind,
        name: result.value.name,
        icon: result.value.icon,
        description: null,
        amountCents: result.value.amountCents,
        startPeriod: currentMonth(),
      });
      // Close the three wizard steps and land back where 创建预算 was tapped.
      router.dismiss(3);
    } catch (error) {
      console.error('Failed to create budget:', error);
      setHint('预算没有保存，请稍后再试');
      setSaving(false);
    }
  }

  return (
    <AmountKeypadPage
      // New budgets are kept in the 统计货币.
      symbol={displaySymbol}
      unit={currencyUnit(display)}
      title="设置预算金额"
      prompt={kind === 'special' ? '请输入专项预算金额' : '请输入月度预算金额'}
      hint={hint}
      saving={saving}
      onBack={() => router.back()}
      onDone={(text) => void finish(text)}
      onEdit={() => setHint(null)}
    />
  );
}
