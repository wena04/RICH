import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { RichBrandName } from '@/components/rich/RichBrandName';
import { LockGlyph } from '@/components/security/LockGlyph';
import { PRIMARY_GREEN, TEXT_PRIMARY } from '@/constants/Colors';
import { getDb } from '@/src/db/db';
import { readLockSettings, shouldLock } from '@/src/features/security/lock';
import { getLockCapability, lockSupported, verificationInProgress, verifyOwner } from '@/src/platform/appLock';
import { useDataChanged } from '@/src/platform/dataEvents';

/**
 * - `checking`: covered while deciding (launch, coming back), so nothing shows before the lock does.
 * - `locked`: covered until the person is verified.
 * - `open`: the app.
 */
type Gate = 'checking' | 'locked' | 'open';

/** Reads the settings and what the phone can verify, retrying briefly (the database may be busy). */
async function decide(awayMs: number | null): Promise<{ lock: boolean; enabled: boolean; label: string }> {
  let lastError: unknown;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const [settings, capability] = await Promise.all([readLockSettings(await getDb()), getLockCapability()]);
      return { lock: shouldLock(settings, capability.canVerify, awayMs), enabled: settings.enabled, label: capability.label || '密码' };
    } catch (error) {
      lastError = error;
      await new Promise((resolve) => setTimeout(resolve, 400));
    }
  }
  throw lastError;
}

/**
 * 解锁保护 (安全): covers the app until the person is verified, on launch and after time away, and
 * whenever the app isn't active (so the app switcher shows no records). If the check itself
 * fails, it stays locked (failing closed); verifying still works without the settings.
 */
export function AppLockGate({ children }: { children: ReactNode }) {
  const [gate, setGate] = useState<Gate>(lockSupported ? 'checking' : 'open');
  const [covered, setCovered] = useState(false);
  const [label, setLabel] = useState('密码');
  const [failed, setFailed] = useState(false);
  const enabled = useRef(false);
  const backgroundAt = useRef<number | null>(null);
  const prompting = useRef(false);

  const unlock = useCallback(async () => {
    if (prompting.current) return;
    prompting.current = true;
    try {
      if (await verifyOwner()) {
        setFailed(false);
        setGate('open');
      }
    } catch (error) {
      console.error('Unlock failed:', error);
      setFailed(true);
    } finally {
      prompting.current = false;
    }
  }, []);

  const check = useCallback(
    async (awayMs: number | null) => {
      try {
        const result = await decide(awayMs);
        enabled.current = result.enabled;
        setLabel(result.label);
        if (result.lock) {
          setGate('locked');
          void unlock();
        } else {
          setGate('open');
        }
      } catch (error) {
        console.error('Lock check failed; staying locked:', error);
        setGate('locked');
        void unlock();
      } finally {
        setCovered(false);
      }
    },
    [unlock],
  );

  // 安全 (or a restored backup) changed the settings: the next trip away follows them.
  useDataChanged(() => {
    void getDb()
      .then(readLockSettings)
      .then((settings) => {
        enabled.current = settings.enabled;
      })
      .catch(() => undefined);
  }, 'lock');

  useEffect(() => {
    if (!lockSupported) return;
    void check(null);
    const subscription = AppState.addEventListener('change', (state) => {
      // The system prompt's own state changes (iOS inactive, Android passcode screen) aren't time away.
      if (verificationInProgress()) return;
      if (state === 'background' || state === 'inactive') {
        // Cover as soon as it goes inactive: iOS takes the app-switcher snapshot then.
        if (enabled.current) setCovered(true);
        if (state === 'background' && backgroundAt.current == null) backgroundAt.current = Date.now();
        return;
      }
      if (state === 'active') {
        const away = backgroundAt.current == null ? 0 : Date.now() - backgroundAt.current;
        backgroundAt.current = null;
        // Keep the cover until the decision is made, so nothing shows in between.
        if (away > 0 && enabled.current) {
          setGate((current) => (current === 'open' ? 'checking' : current));
          void check(away);
        } else {
          setCovered(false);
        }
      }
    });
    return () => subscription.remove();
  }, [check]);

  const showCover = gate !== 'open' || covered;
  return (
    <>
      {children}
      <Modal visible={showCover} animationType="none" onRequestClose={() => undefined} statusBarTranslucent>
        <View style={styles.screen} accessibilityViewIsModal>
          <RichBrandName size={40} />
          <View style={styles.lock}>
            <LockGlyph size={44} />
          </View>
          {gate === 'locked' ? (
            <>
              <Text style={styles.title}>Rich记账 已锁定</Text>
              <Pressable onPress={() => void unlock()} style={({ pressed }) => [styles.button, pressed && styles.pressed]} accessibilityRole="button">
                <Text style={styles.buttonText}>使用{label}解锁</Text>
              </Pressable>
              {failed ? <Text style={styles.note}>暂时无法验证，请稍后再试或重新打开 Rich记账。</Text> : null}
            </>
          ) : null}
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: PRIMARY_GREEN },
  lock: { marginTop: 36, width: 84, height: 84, borderRadius: 42, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF' },
  title: { marginTop: 22, fontSize: 16, color: TEXT_PRIMARY },
  button: { marginTop: 26, paddingHorizontal: 26, paddingVertical: 13, backgroundColor: TEXT_PRIMARY },
  pressed: { opacity: 0.8 },
  buttonText: { fontSize: 16, color: '#FFFFFF' },
  note: { marginTop: 14, marginHorizontal: 40, fontSize: 13, lineHeight: 19, color: TEXT_PRIMARY, textAlign: 'center' },
});
