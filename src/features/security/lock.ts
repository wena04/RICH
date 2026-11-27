import type { AppDb } from '@/src/db/db';
import { getMeta } from '@/src/db/repo/meta';

/** App lock (安全): asks for Face ID / Touch ID / the passcode on opening and after time away. */
export const LOCK_KEY = 'app_lock';
export const LOCK_AFTER_KEY = 'app_lock_after';

export const LOCK_AFTER_CHOICES = [
  { seconds: 0, label: '立即' },
  { seconds: 60, label: '1 分钟' },
  { seconds: 300, label: '5 分钟' },
] as const;

export type LockSettings = { enabled: boolean; afterSeconds: number };

export function parseLockSettings(enabled: string | null, after: string | null): LockSettings {
  const seconds = Number(after);
  return {
    enabled: enabled === '1',
    afterSeconds: LOCK_AFTER_CHOICES.some((c) => c.seconds === seconds) ? seconds : 0,
  };
}

/**
 * Whether to lock: only when it's on and the phone can still verify the person (otherwise the app
 * would lock them out). `awayMs` is time spent in the background, `null` for a fresh launch.
 */
export function shouldLock(settings: LockSettings, canVerify: boolean, awayMs: number | null): boolean {
  if (!settings.enabled || !canVerify) return false;
  if (awayMs == null) return true;
  return awayMs > 0 && awayMs >= settings.afterSeconds * 1000;
}

/** The stored settings (the gate and 安全 read them the same way). */
export async function readLockSettings(db: AppDb): Promise<LockSettings> {
  const [enabled, after] = await Promise.all([getMeta(db, LOCK_KEY), getMeta(db, LOCK_AFTER_KEY)]);
  return parseLockSettings(enabled, after);
}
