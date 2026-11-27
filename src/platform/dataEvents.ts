import { useEffect, useRef } from 'react';

/**
 * Changes made behind a screen's back. `records`: e.g. 周期记账 made records when the app came back
 * to the foreground, where no screen gets a focus event. `lock`: 解锁保护 settings changed (安全, or
 * a restored backup).
 */
export type DataChannel = 'records' | 'lock';

const listeners: Record<DataChannel, Set<() => void>> = { records: new Set(), lock: new Set() };

export function notifyDataChanged(channel: DataChannel = 'records'): void {
  for (const listener of listeners[channel]) listener();
}

/** Calls `reload` (the latest one) whenever `notifyDataChanged(channel)` fires. */
export function useDataChanged(reload: () => void, channel: DataChannel = 'records'): void {
  const latest = useRef(reload);
  latest.current = reload;
  useEffect(() => {
    const listener = () => latest.current();
    listeners[channel].add(listener);
    return () => {
      listeners[channel].delete(listener);
    };
  }, [channel]);
}
