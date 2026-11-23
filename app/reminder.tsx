import { useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, AppState, Linking, Modal, Pressable, ScrollView, StatusBar, StyleSheet, Switch, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { RichChevron } from '@/components/rich/RichChevron';
import { ScreenHeader } from '@/components/rich/ScreenHeader';
import { useScaledStyles } from '@/components/rich/useScaledStyles';
import { WHEEL_HEIGHT, WheelPicker } from '@/components/rich/WheelPicker';
import { PRIMARY_GREEN, TEXT_PRIMARY, TEXT_SECONDARY } from '@/constants/Colors';
import { getDb } from '@/src/db/db';
import { getMeta, setMeta } from '@/src/db/repo/meta';
import { DEFAULT_REMINDER, REMINDER_KEY, type ReminderTime, formatReminderTime, parseReminderTime } from '@/src/features/reminder/time';
import {
  type ReminderPermission,
  cancelDailyReminder,
  getReminderPermission,
  remindersSupported,
  scheduleDailyReminder,
  syncDailyReminder,
} from '@/src/platform/reminders';

const HOURS = Array.from({ length: 24 }, (_, h) => `${String(h).padStart(2, '0')}时`);
const MINUTES = Array.from({ length: 60 }, (_, m) => `${String(m).padStart(2, '0')}分`);

/**
 * 设置记账提醒 (the clock on 我的): one daily local notification at a chosen time; tapping it opens
 * 记一笔. Not captured from the original; it uses the app's list rows and the 选择时间 wheels. If
 * the phone has notifications for RICH turned off, the page says so and links to 设置.
 */
export default function ReminderScreen() {
  const router = useRouter();
  const styles = useScaledStyles(baseStyles);
  const [on, setOn] = useState(false);
  const [time, setTime] = useState<ReminderTime>(DEFAULT_REMINDER);
  const [picking, setPicking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [permission, setPermission] = useState<ReminderPermission>('undetermined');

  // Notifications can be turned off (or back on) in the phone's 设置 while RICH is away; check again
  // whenever it comes back, and schedule the reminder if it's allowed again.
  const refreshPermission = useCallback(async () => {
    setPermission(await getReminderPermission());
    await syncDailyReminder();
  }, []);
  useEffect(() => {
    refreshPermission().catch(() => undefined);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') refreshPermission().catch(() => undefined);
    });
    return () => subscription.remove();
  }, [refreshPermission]);

  useEffect(() => {
    void getDb()
      .then(async (db) => {
        const stored = parseReminderTime(await getMeta(db, REMINDER_KEY));
        const last = parseReminderTime(await getMeta(db, `${REMINDER_KEY}_last`));
        setOn(!!stored);
        setTime(stored ?? last ?? DEFAULT_REMINDER);
      })
      .catch((error) => console.error('Failed to load the reminder:', error));
  }, []);

  async function apply(nextOn: boolean, nextTime: ReminderTime) {
    if (busy) return;
    setBusy(true);
    try {
      const db = await getDb();
      if (nextOn) {
        if (!(await scheduleDailyReminder(nextTime))) {
          setPermission(await getReminderPermission());
          Alert.alert('无法提醒', remindersSupported ? '请在系统设置中允许 Rich记账 发送通知。' : '网页预览无法发送通知，请在手机上设置。', [
            { text: '好', style: 'cancel' },
            ...(remindersSupported ? [{ text: '去设置', onPress: () => void Linking.openSettings() }] : []),
          ]);
          return;
        }
      } else {
        await cancelDailyReminder();
      }
      await setMeta(db, REMINDER_KEY, nextOn ? formatReminderTime(nextTime) : '');
      await setMeta(db, `${REMINDER_KEY}_last`, formatReminderTime(nextTime));
      setOn(nextOn);
      setTime(nextTime);
      setPermission(await getReminderPermission());
    } catch (error) {
      console.error('Failed to set the reminder:', error);
      Alert.alert('提醒没有设置', '请稍后重试。');
    } finally {
      setBusy(false);
    }
  }

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <StatusBar barStyle="dark-content" backgroundColor={PRIMARY_GREEN} />
      <ScreenHeader title="设置记账提醒" onBack={() => router.back()} backgroundColor={PRIMARY_GREEN} />
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        <View style={styles.group}>
          <View style={styles.row}>
            <Text style={styles.label}>每日记账提醒</Text>
            <Switch
              value={on}
              disabled={busy}
              onValueChange={(value) => void apply(value, time)}
              trackColor={{ false: '#E5E5EA', true: PRIMARY_GREEN }}
              accessibilityLabel="每日记账提醒"
            />
          </View>
          <View style={styles.rule} />
          <Pressable
            onPress={() => setPicking(true)}
            disabled={busy}
            style={({ pressed }) => [styles.row, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel={`提醒时间，${formatReminderTime(time)}`}
          >
            <Text style={styles.label}>提醒时间</Text>
            <Text style={styles.value}>{formatReminderTime(time)}</Text>
            <RichChevron tone="muted" />
          </Pressable>
        </View>
        {on && remindersSupported && permission !== 'granted' ? (
          <View style={styles.warning} accessibilityRole="alert">
            <Text style={styles.warningText}>系统已关闭 Rich记账 的通知，提醒不会出现。</Text>
            <Pressable
              onPress={() => void Linking.openSettings()}
              style={({ pressed }) => [styles.warningButton, pressed && styles.pressed]}
              accessibilityRole="button"
            >
              <Text style={styles.warningButtonText}>去设置</Text>
            </Pressable>
          </View>
        ) : null}
        <Text style={styles.note}>
          {remindersSupported
            ? '打开后，每天到这个时间会收到一条记账提醒。提醒由手机在本地发出，不需要联网。'
            : '网页预览无法发送通知；在手机上打开 Rich记账 即可设置。'}
        </Text>
      </ScrollView>

      <TimeSheet
        visible={picking}
        time={time}
        onClose={() => setPicking(false)}
        onSelect={(next) => {
          setPicking(false);
          if (on) void apply(true, next);
          else setTime(next);
        }}
      />
    </SafeAreaView>
  );
}

/** Hour and minute wheels in the 选择时间 sheet's frame. */
function TimeSheet({
  visible,
  time,
  onClose,
  onSelect,
}: {
  visible: boolean;
  time: ReminderTime;
  onClose: () => void;
  onSelect: (time: ReminderTime) => void;
}) {
  const insets = useSafeAreaInsets();
  const [hour, setHour] = useState(time.hour);
  const [minute, setMinute] = useState(time.minute);
  useEffect(() => {
    if (!visible) return;
    setHour(time.hour);
    setMinute(time.minute);
  }, [visible, time]);
  const sheetStyle = useMemo(() => [sheet.sheet, { paddingBottom: insets.bottom + 6 }], [insets.bottom]);

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={sheet.overlay}>
        <Pressable style={sheet.backdrop} onPress={onClose} accessibilityRole="button" accessibilityLabel="取消" />
        <View style={sheetStyle}>
          <View style={sheet.bar}>
            <Pressable onPress={onClose} hitSlop={10} style={[sheet.barButton, sheet.barLeft]} accessibilityRole="button">
              <Text style={sheet.cancel}>取消</Text>
            </Pressable>
            <Text style={sheet.title} accessibilityRole="header">
              提醒时间
            </Text>
            <Pressable onPress={() => onSelect({ hour, minute })} hitSlop={10} style={[sheet.barButton, sheet.barRight]} accessibilityRole="button">
              <Text style={sheet.ok}>确定</Text>
            </Pressable>
          </View>
          {visible ? (
            <View style={sheet.wheels}>
              <View pointerEvents="none" style={sheet.band} />
              <WheelPicker items={HOURS} selectedIndex={hour} onChange={setHour} accessibilityLabel="小时" side="left" />
              <WheelPicker items={MINUTES} selectedIndex={minute} onChange={setMinute} accessibilityLabel="分钟" side="right" />
            </View>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

const baseStyles = StyleSheet.create({
  container: { flex: 1, backgroundColor: PRIMARY_GREEN },
  scroll: { flex: 1, backgroundColor: '#F5F5F5' },
  content: { paddingTop: 24, paddingBottom: 40 },
  group: { marginHorizontal: 16, backgroundColor: '#FFFFFF', borderRadius: 3, overflow: 'hidden' },
  row: { minHeight: 56, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16 },
  pressed: { backgroundColor: '#F2F5F3' },
  rule: { height: 1, marginLeft: 16, backgroundColor: '#F5F5F5' },
  label: { flex: 1, fontSize: 16, color: TEXT_PRIMARY },
  value: { marginRight: 6, fontSize: 16, color: TEXT_PRIMARY, fontVariant: ['tabular-nums'] },
  note: { marginTop: 12, marginHorizontal: 20, fontSize: 13, lineHeight: 19, color: TEXT_SECONDARY },
  warning: { marginTop: 12, marginHorizontal: 16, padding: 14, flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFF4F3', borderRadius: 3 },
  warningText: { flex: 1, fontSize: 13, lineHeight: 19, color: '#C0392B' },
  warningButton: { marginLeft: 12, paddingHorizontal: 14, paddingVertical: 7, backgroundColor: TEXT_PRIMARY },
  warningButtonText: { fontSize: 13, color: '#FFFFFF' },
});

// The frame of the 选择时间 sheet (MonthPickerSheet).
const sheet = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.2)' },
  backdrop: { flex: 1 },
  sheet: { backgroundColor: '#FFFFFF', borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: '#C6C6C8' },
  bar: { height: 45, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  barButton: { position: 'absolute', top: 0, bottom: 0, justifyContent: 'center' },
  barLeft: { left: 0, paddingLeft: 10, paddingRight: 12 },
  barRight: { right: 0, paddingLeft: 12, paddingRight: 24.7 },
  cancel: { fontSize: 16.5, color: TEXT_PRIMARY },
  title: { fontSize: 15.5, color: TEXT_SECONDARY },
  ok: { fontSize: 16.5, color: PRIMARY_GREEN },
  wheels: { marginTop: 3.5, marginHorizontal: 10.7, height: WHEEL_HEIGHT, flexDirection: 'row' },
  band: { position: 'absolute', left: 0, right: 0, top: (WHEEL_HEIGHT - 37.7) / 2, height: 37.7, borderRadius: 5.5, backgroundColor: '#F4F4F5' },
});
