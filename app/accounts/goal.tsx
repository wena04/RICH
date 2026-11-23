import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert } from 'react-native';

import { AmountKeypadPage } from '@/components/rich/AmountKeypadPage';
import { getDb } from '@/src/db/db';
import { listAccountsWithBalances } from '@/src/db/repo/accounts';
import { getMeta, setMeta } from '@/src/db/repo/meta';
import { centsToYuan, parseCurrencyToCents } from '@/src/utils/money';

const GOAL_MAX_CENTS = 9_999_999_999; // ¥99,999,999.99

/** The original 设置目标资产 page, opened from 目标资产 on 资产管理. */
export default function AssetGoalScreen() {
  const router = useRouter();
  const [goal, setGoal] = useState<string | undefined>(undefined);
  const [totalCents, setTotalCents] = useState<number | null>(null);
  const [hint, setHint] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    (async () => {
      const db = await getDb();
      const [stored, accounts] = await Promise.all([getMeta(db, 'asset_goal_cents'), listAccountsWithBalances(db)]);
      const cents = stored != null ? parseInt(stored, 10) || 0 : 1_000_000;
      setGoal(centsToYuan(cents));
      setTotalCents(accounts.reduce((sum, a) => sum + a.balanceCents, 0));
    })().catch((error) => console.error('Failed to load the asset goal:', error));
  }, []);

  async function save(text: string) {
    const cents = parseCurrencyToCents(text || '0');
    if (cents == null || cents < 0 || cents > GOAL_MAX_CENTS) {
      setHint('请输入有效的金额');
      return;
    }
    setSaving(true);
    try {
      const db = await getDb();
      await setMeta(db, 'asset_goal_cents', String(cents));
      router.back();
    } catch {
      setSaving(false);
      Alert.alert('目标没有保存', '请稍后重试。');
    }
  }

  return (
    <AmountKeypadPage
      title="设置目标资产"
      prompt="请输入你希望达到的资产里程碑"
      hint={hint}
      footnote={totalCents == null ? null : `现有资产 ¥ ${centsToYuan(totalCents).replace('-', '−')}`}
      initialAmount={goal}
      saving={saving}
      onBack={() => router.back()}
      onDone={(text) => void save(text)}
      onEdit={() => setHint(null)}
    />
  );
}
