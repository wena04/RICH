import { type ReactNode, createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { getDb } from '@/src/db/db';
import { applyOnlineRates, getCurrencySettings, getRatesStatus } from '@/src/db/repo/currency';
import { fetchOnlineRates, ratesAreStale } from '@/src/features/currency/onlineRates';
import { notifyDataChanged } from '@/src/platform/dataEvents';
import { type CurrencyCode, DEFAULT_RATES, type Rates, convertCents, currencySymbol } from '@/src/domain/currency';

type CurrencyContextValue = {
  /** The 统计货币: totals across accounts are shown in it. */
  display: CurrencyCode;
  displaySymbol: string;
  rates: Rates;
  /** `cents` of `from` in the 统计货币. */
  toDisplay: (cents: number, from: CurrencyCode) => number;
  convert: (cents: number, from: CurrencyCode, to: CurrencyCode) => number;
  /** Re-read after the 统计货币 or a rate changes. */
  reload: () => Promise<void>;
  /** Fetch today's rates now; false when offline or the reply was unusable. */
  refreshRates: () => Promise<boolean>;
};

const fallback: CurrencyContextValue = {
  display: 'CNY',
  displaySymbol: '¥',
  rates: DEFAULT_RATES,
  toDisplay: (cents) => cents,
  convert: (cents, from, to) => convertCents(cents, from, to, DEFAULT_RATES),
  reload: async () => undefined,
  refreshRates: async () => false,
};

const CurrencyContext = createContext<CurrencyContextValue>(fallback);

export function CurrencyProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<{ display: CurrencyCode; rates: Rates }>({ display: 'CNY', rates: DEFAULT_RATES });

  const reload = useCallback(async () => {
    setSettings(await getCurrencySettings(await getDb()));
  }, []);

  const refreshRates = useCallback(async () => {
    const online = await fetchOnlineRates();
    if (!online) return false;
    await applyOnlineRates(await getDb(), online, new Date().toISOString());
    await reload();
    // Totals across currencies change with the rates.
    notifyDataChanged('records');
    return true;
  }, [reload]);

  useEffect(() => {
    (async () => {
      await reload();
      // 自动更新汇率: at most every 12 hours, in the background; offline just keeps the last rates.
      const status = await getRatesStatus(await getDb());
      if (ratesAreStale(status.auto, status.fetchedAt, Date.now())) await refreshRates();
    })().catch((error) => console.error('Failed to load currencies:', error));
  }, [reload, refreshRates]);

  const value = useMemo<CurrencyContextValue>(
    () => ({
      display: settings.display,
      displaySymbol: currencySymbol(settings.display),
      rates: settings.rates,
      toDisplay: (cents, from) => convertCents(cents, from, settings.display, settings.rates),
      convert: (cents, from, to) => convertCents(cents, from, to, settings.rates),
      reload,
      refreshRates,
    }),
    [settings, reload, refreshRates],
  );
  return <CurrencyContext.Provider value={value}>{children}</CurrencyContext.Provider>;
}

export function useCurrency(): CurrencyContextValue {
  return useContext(CurrencyContext);
}
