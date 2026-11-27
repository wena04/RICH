import { useEffect, useState } from 'react';
import { Alert, KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { AccountIcon } from '@/components/rich/AccountIcon';
import {
  ACCESSIBLE_GREEN,
  BORDER_COLOR,
  CARD_BACKGROUND,
  CONTROL_PRESSED_BACKGROUND,
  DESTRUCTIVE_CORAL,
  TEXT_MUTED,
  TEXT_PRIMARY,
  TEXT_SECONDARY,
} from '@/constants/Colors';
import { RICH_RADIUS, RICH_SIZE, RICH_SPACING, RICH_TYPE } from '@/constants/Design';
import { getDb } from '@/src/db/db';
import { canDeleteAccount, deleteAccount, updateAccount } from '@/src/db/repo/accounts';
import { ACCOUNT_TYPES, ACCOUNT_TYPE_CN } from '@/src/domain/accounts';
import { CURRENCIES, type CurrencyCode, currencyInfo } from '@/src/domain/currency';
import type { Account, AccountType } from '@/src/domain/types';

type Props = {
  account: Account | null;
  visible: boolean;
  onClose: () => void;
  onSaved: () => void;
  onDeleted: () => void;
};

/**
 * 更多 on an account's page: rename it, change its type or currency, or delete it (only when it has
 * no records). A new currency relabels the account's amounts; they aren't converted.
 */
export function AccountEditSheet({ account, visible, onClose, onSaved, onDeleted }: Props) {
  const [name, setName] = useState('');
  const [type, setType] = useState<AccountType>('cash');
  const [currency, setCurrency] = useState<CurrencyCode>('CNY');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!visible || !account) return;
    setName(account.name);
    setType(account.type);
    setCurrency(account.currency);
  }, [visible, account]);

  async function save() {
    const trimmed = name.trim();
    if (!account || !trimmed || saving) return;
    setSaving(true);
    try {
      const db = await getDb();
      // A new type no longer matches the kind's artwork (微信, 招商银行 …), so it is drawn by type.
      await updateAccount(db, { id: account.id, name: trimmed, type, currency, ...(type !== account.type ? { icon: null } : {}) });
      onSaved();
    } catch {
      Alert.alert('账户没有保存', '请检查名称后重试。');
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    if (!account) return;
    try {
      const db = await getDb();
      if (!(await canDeleteAccount(db, account.id))) {
        Alert.alert('无法删除', '该账户已关联交易记录');
        return;
      }
      Alert.alert('删除账户？', '此操作无法撤销', [
        { text: '取消', style: 'cancel' },
        {
          text: '删除',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteAccount(await getDb(), account.id);
              onDeleted();
            } catch {
              Alert.alert('账户没有删除', '请稍后重试。');
            }
          },
        },
      ]);
    } catch {
      Alert.alert('暂时无法检查账户', '请稍后重试。');
    }
  }

  const canSave = !!name.trim() && !saving;
  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView style={styles.overlay} behavior="padding">
        <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="关闭" />
        <View style={styles.sheet}>
          <View style={styles.header}>
            <Pressable accessibilityRole="button" accessibilityLabel="取消编辑账户" style={styles.action} onPress={onClose}>
              <Text style={styles.cancel}>取消</Text>
            </Pressable>
            <Text style={styles.title}>编辑账户</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="保存账户"
              accessibilityState={{ disabled: !canSave }}
              disabled={!canSave}
              style={styles.action}
              onPress={() => void save()}
            >
              <Text style={[styles.save, !canSave && styles.saveOff]}>{saving ? '保存中' : '保存'}</Text>
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
            <Text style={styles.label}>账户名称</Text>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="输入账户名称"
              style={styles.input}
              placeholderTextColor={TEXT_SECONDARY}
              maxLength={30}
              returnKeyType="done"
            />
            <Text style={[styles.label, styles.labelGap]}>账户类型</Text>
            <View style={styles.typeGrid}>
              {ACCOUNT_TYPES.map((t) => (
                <Pressable
                  key={t}
                  accessibilityRole="button"
                  accessibilityLabel={`账户类型${ACCOUNT_TYPE_CN[t]}`}
                  accessibilityState={{ selected: t === type }}
                  onPress={() => setType(t)}
                  style={({ pressed }) => [styles.typeItem, pressed && styles.pressed]}
                >
                  <View style={[styles.typeIcon, t === type && styles.typeIconActive]}>
                    <AccountIcon type={t} size={28} />
                  </View>
                  <Text style={[styles.typeName, t === type && styles.typeNameActive]}>{ACCOUNT_TYPE_CN[t]}</Text>
                </Pressable>
              ))}
            </View>
            <Text style={[styles.label, styles.labelGap]}>币种</Text>
            <View style={styles.currencyRow}>
              {CURRENCIES.map((c) => (
                <Pressable
                  key={c.code}
                  accessibilityRole="radio"
                  accessibilityLabel={`币种${c.name}`}
                  accessibilityState={{ checked: c.code === currency }}
                  aria-checked={c.code === currency}
                  onPress={() => setCurrency(c.code)}
                  style={({ pressed }) => [styles.currencyChip, c.code === currency && styles.currencyChipActive, pressed && styles.pressed]}
                >
                  <Text style={[styles.currencyChipText, c.code === currency && styles.currencyChipTextActive]}>
                    {c.symbol} {c.name}
                  </Text>
                </Pressable>
              ))}
            </View>
            {account && currency !== account.currency ? (
              <Text style={styles.currencyNote}>已有记录的金额不会换算，只是改为按{currencyInfo(currency).name}记账。</Text>
            ) : null}
            <Pressable accessibilityRole="button" style={({ pressed }) => [styles.delete, pressed && styles.deletePressed]} onPress={() => void remove()}>
              <Text style={styles.deleteText}>删除该账户</Text>
            </Pressable>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  backdrop: { flex: 1 },
  sheet: {
    maxHeight: '88%',
    backgroundColor: CARD_BACKGROUND,
    borderTopLeftRadius: RICH_RADIUS.sheet,
    borderTopRightRadius: RICH_RADIUS.sheet,
    paddingBottom: 28,
  },
  header: {
    minHeight: 60,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: RICH_SPACING.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: BORDER_COLOR,
  },
  action: { minWidth: 64, height: RICH_SIZE.minimumTouchTarget, alignItems: 'center', justifyContent: 'center' },
  cancel: { ...RICH_TYPE.body, color: TEXT_SECONDARY },
  title: { ...RICH_TYPE.screenTitle, color: TEXT_PRIMARY },
  save: { ...RICH_TYPE.body, color: ACCESSIBLE_GREEN, fontWeight: '700' },
  saveOff: { color: TEXT_MUTED },
  body: { padding: RICH_SPACING.lg },
  label: { ...RICH_TYPE.sectionTitle, color: TEXT_PRIMARY, marginBottom: RICH_SPACING.sm },
  labelGap: { marginTop: RICH_SPACING.lg },
  input: {
    minHeight: 52,
    borderWidth: 1,
    borderColor: BORDER_COLOR,
    borderRadius: RICH_RADIUS.control,
    paddingHorizontal: RICH_SPACING.md,
    fontSize: 16,
    color: TEXT_PRIMARY,
  },
  typeGrid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -4 },
  typeItem: {
    width: '20%',
    minHeight: 82,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    borderRadius: RICH_RADIUS.control,
  },
  pressed: { backgroundColor: CONTROL_PRESSED_BACKGROUND },
  typeIcon: { width: 44, height: 44, borderRadius: 22, justifyContent: 'center', alignItems: 'center', marginBottom: RICH_SPACING.xs },
  typeIconActive: { borderWidth: 2, borderColor: TEXT_PRIMARY },
  typeName: { fontSize: 12, color: TEXT_SECONDARY },
  typeNameActive: { color: TEXT_PRIMARY, fontWeight: '700' },
  delete: {
    minHeight: 48,
    backgroundColor: DESTRUCTIVE_CORAL,
    borderRadius: RICH_RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: RICH_SPACING.lg,
  },
  deletePressed: { opacity: 0.82 },
  currencyRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  currencyChip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 16, borderWidth: 1, borderColor: BORDER_COLOR },
  currencyChipActive: { borderColor: TEXT_PRIMARY, backgroundColor: TEXT_PRIMARY },
  currencyChipText: { fontSize: 13, color: TEXT_SECONDARY },
  currencyChipTextActive: { color: '#FFFFFF' },
  currencyNote: { marginTop: 8, fontSize: 12, color: TEXT_SECONDARY },
  deleteText: { color: '#FFFFFF', fontSize: 16, fontWeight: '600' },
});
