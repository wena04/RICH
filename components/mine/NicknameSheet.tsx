import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { ACCESSIBLE_GREEN, BORDER_COLOR, TEXT_MUTED, TEXT_PRIMARY, TEXT_SECONDARY } from '@/constants/Colors';
import { RICH_RADIUS, RICH_SIZE, RICH_SPACING, RICH_TYPE } from '@/constants/Design';

const MAX_LENGTH = 20;

type Props = {
  visible: boolean;
  nickname: string;
  onClose: () => void;
  /** Called with the trimmed name ('' clears it). */
  onSave: (nickname: string) => void;
};

/** Edits the nickname on 我的 (kept on this device; there is no sign-in). */
export function NicknameSheet({ visible, nickname, onClose, onSave }: Props) {
  const [value, setValue] = useState(nickname);

  useEffect(() => {
    if (visible) setValue(nickname);
  }, [visible, nickname]);

  const save = () => onSave(value.trim().slice(0, MAX_LENGTH));

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView style={styles.overlay} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable style={styles.backdrop} onPress={onClose} accessibilityRole="button" accessibilityLabel="关闭" />
        <View style={styles.sheet}>
          <View style={styles.header}>
            <Pressable accessibilityRole="button" accessibilityLabel="取消" style={styles.action} onPress={onClose}>
              <Text style={styles.cancel}>取消</Text>
            </Pressable>
            <Text style={styles.title}>昵称</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="保存昵称" style={styles.action} onPress={save}>
              <Text style={styles.save}>保存</Text>
            </Pressable>
          </View>
          <View style={styles.body}>
            <TextInput
              value={value}
              onChangeText={setValue}
              placeholder="输入昵称"
              placeholderTextColor={TEXT_MUTED}
              style={styles.input}
              maxLength={MAX_LENGTH}
              autoFocus
              returnKeyType="done"
              onSubmitEditing={save}
              accessibilityLabel="昵称"
            />
            <Text style={styles.note}>只保存在这台设备上</Text>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  backdrop: { flex: 1 },
  sheet: { backgroundColor: '#FFFFFF', borderTopLeftRadius: RICH_RADIUS.sheet, borderTopRightRadius: RICH_RADIUS.sheet, paddingBottom: 28 },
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
  body: { padding: RICH_SPACING.lg },
  input: {
    minHeight: 52,
    borderWidth: 1,
    borderColor: BORDER_COLOR,
    borderRadius: RICH_RADIUS.control,
    paddingHorizontal: RICH_SPACING.md,
    fontSize: 16,
    color: TEXT_PRIMARY,
  },
  note: { marginTop: RICH_SPACING.sm, fontSize: 13, color: TEXT_SECONDARY },
});
