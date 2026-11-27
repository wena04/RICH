import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, StatusBar, StyleSheet, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ScreenHeader } from '@/components/rich/ScreenHeader';
import { useScaledStyles } from '@/components/rich/useScaledStyles';
import { PRIMARY_GREEN, TEXT_PRIMARY, TEXT_SECONDARY } from '@/constants/Colors';
import { getDb } from '@/src/db/db';
import { setMeta } from '@/src/db/repo/meta';
import { LOCK_AFTER_CHOICES, LOCK_AFTER_KEY, LOCK_KEY, readLockSettings } from '@/src/features/security/lock';
import { notifyDataChanged } from '@/src/platform/dataEvents';
import { type LockCapability, getLockCapability, lockSupported, verifyOwner } from '@/src/platform/appLock';

/** 安全 (设置): lock the app with Face ID / Touch ID / the passcode. Not in the original app. */
export default function SecurityScreen() {
  const router = useRouter();
  const styles = useScaledStyles(baseStyles);
  const [capability, setCapability] = useState<LockCapability | null>(null);
  const [enabled, setEnabled] = useState(false);
  const [after, setAfter] = useState(0);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    (async () => {
      const [settings, cap] = await Promise.all([readLockSettings(await getDb()), getLockCapability()]);
      setEnabled(settings.enabled);
      setAfter(settings.afterSeconds);
      setCapability(cap);
    })().catch((error) => console.error('Failed to load lock settings:', error));
  }, []);

  async function toggle(next: boolean) {
    if (busy) return;
    setBusy(true);
    try {
      // Turning it on (or off) asks for Face ID first, so it can't be set by someone else or
      // turned on when the phone can't verify the owner.
      if (!(await verifyOwner(next ? '开启 Rich记账 解锁保护' : '关闭 Rich记账 解锁保护'))) return;
      await setMeta(await getDb(), LOCK_KEY, next ? '1' : '');
      setEnabled(next);
      notifyDataChanged('lock');
    } catch {
      Alert.alert('没有保存', '请稍后重试。');
    } finally {
      setBusy(false);
    }
  }

  async function choose(seconds: number) {
    try {
      await setMeta(await getDb(), LOCK_AFTER_KEY, String(seconds));
      setAfter(seconds); // shown only once it's stored
      notifyDataChanged('lock');
    } catch {
      Alert.alert('没有保存', '请稍后重试。');
    }
  }

  const label = capability?.label || '面容 ID';
  const available = lockSupported && !!capability?.canVerify;
  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <StatusBar barStyle="dark-content" backgroundColor={PRIMARY_GREEN} />
      <ScreenHeader title="安全" onBack={() => router.back()} backgroundColor={PRIMARY_GREEN} />
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        <View style={styles.group}>
          <View style={styles.row}>
            <Text style={styles.label}>使用{label}解锁</Text>
            <Switch
              value={enabled}
              disabled={!available || busy}
              onValueChange={(value) => void toggle(value)}
              trackColor={{ false: '#E5E5EA', true: PRIMARY_GREEN }}
              accessibilityLabel={`使用${label}解锁`}
            />
          </View>
          {enabled ? (
            <View style={[styles.row, styles.rowRule]}>
              <Text style={styles.label}>离开后多久需要解锁</Text>
              <View style={styles.chips} accessibilityRole="radiogroup">
                {LOCK_AFTER_CHOICES.map((c) => (
                  <Pressable
                    key={c.seconds}
                    onPress={() => void choose(c.seconds)}
                    style={[styles.chip, after === c.seconds && styles.chipActive]}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: after === c.seconds }}
                    aria-checked={after === c.seconds}
                  >
                    <Text style={[styles.chipText, after === c.seconds && styles.chipTextActive]}>{c.label}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          ) : null}
        </View>
        <Text style={styles.note}>
          {!lockSupported
            ? '网页预览无法使用解锁保护；在手机上打开 Rich记账 即可设置。'
            : capability && !capability.canVerify
              ? '这台手机还没有设置密码或面容 ID，先在系统设置里设置后才能开启。'
              : `打开 Rich记账 时需要用${label}验证（也可以用手机密码）。离开 App 时会遮住内容，多任务界面里看不到你的账目。验证由手机完成，Rich记账 拿不到你的面容、指纹或密码。`}
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const baseStyles = StyleSheet.create({
  container: { flex: 1, backgroundColor: PRIMARY_GREEN },
  scroll: { flex: 1, backgroundColor: '#F5F5F5' },
  content: { paddingTop: 24, paddingBottom: 40 },
  group: { marginHorizontal: 16, backgroundColor: '#FFFFFF', borderRadius: 3, overflow: 'hidden' },
  row: { minHeight: 56, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16 },
  rowRule: { borderTopWidth: 1, borderTopColor: '#F5F5F5', flexWrap: 'wrap', paddingVertical: 10, gap: 8 },
  label: { flex: 1, fontSize: 16, color: TEXT_PRIMARY },
  chips: { flexDirection: 'row', gap: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 14, backgroundColor: '#F2F2F2' },
  chipActive: { backgroundColor: TEXT_PRIMARY },
  chipText: { fontSize: 13, color: TEXT_PRIMARY },
  chipTextActive: { color: '#FFFFFF' },
  note: { marginTop: 12, marginHorizontal: 20, fontSize: 13, lineHeight: 19, color: TEXT_SECONDARY },
});
