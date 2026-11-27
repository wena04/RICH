import * as LocalAuthentication from 'expo-local-authentication';
import { Platform } from 'react-native';

/** The phone verifies the person; RICH never sees a face, fingerprint or passcode. */
export const lockSupported = Platform.OS === 'ios' || Platform.OS === 'android';

export type LockCapability = {
  /** The phone has a passcode (and maybe biometrics), so the person can always get back in. */
  canVerify: boolean;
  /** 面容 ID / 触控 ID / 指纹 / 密码 — what the prompt will use. */
  label: string;
};

export async function getLockCapability(): Promise<LockCapability> {
  if (!lockSupported) return { canVerify: false, label: '' };
  const level = await LocalAuthentication.getEnrolledLevelAsync();
  if (level === LocalAuthentication.SecurityLevel.NONE) return { canVerify: false, label: '' };
  const [enrolled, types] = await Promise.all([
    LocalAuthentication.isEnrolledAsync(),
    LocalAuthentication.supportedAuthenticationTypesAsync(),
  ]);
  const ios = Platform.OS === 'ios';
  let label = '密码';
  if (enrolled && types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION)) label = ios ? '面容 ID' : '人脸';
  else if (enrolled && types.includes(LocalAuthentication.AuthenticationType.FINGERPRINT)) label = ios ? '触控 ID' : '指纹';
  return { canVerify: true, label };
}

// The system prompt changes the app's state itself: on iOS it goes inactive; on Android the
// passcode screen sends it to the background. Those aren't time away.
let verifying = 0;
let verifiedAt = 0;

/** True while a prompt is up, or for a moment after (its app-state change may arrive late). */
export function verificationInProgress(): boolean {
  return verifying > 0 || Date.now() - verifiedAt < 2000;
}

/** Shows the system prompt (falling back to the passcode); true if the person was verified. */
export async function verifyOwner(reason = '解锁 Rich记账'): Promise<boolean> {
  if (!lockSupported) return false;
  verifying++;
  try {
    const result = await LocalAuthentication.authenticateAsync({
      promptMessage: reason,
      cancelLabel: '取消',
      fallbackLabel: '使用密码',
      disableDeviceFallback: false,
    });
    return result.success;
  } finally {
    verifying--;
    verifiedAt = Date.now();
  }
}
