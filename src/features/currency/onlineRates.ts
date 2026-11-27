import { BASE_CURRENCY, CURRENCY_CODES, type CurrencyCode, type Rates } from '@/src/domain/currency';

/**
 * Exchange rates from the European Central Bank's daily reference rates, served by Frankfurter
 * (frankfurter.dev: free, no key, no account). This is the app's only network request: it sends no
 * personal data, and 货币与汇率 can turn it off. Rates come as units per 1 人民币 and are kept as
 * 人民币 per unit.
 */
export const RATES_SOURCE = '欧洲央行参考汇率（Frankfurter）';

const OTHERS = CURRENCY_CODES.filter((c) => c !== BASE_CURRENCY);
export const RATES_URL = `https://api.frankfurter.dev/v1/latest?base=${BASE_CURRENCY}&symbols=${OTHERS.join(',')}`;

/** Refresh at most this often (the bank publishes once a working day). */
export const REFRESH_AFTER_MS = 12 * 60 * 60 * 1000;

export type OnlineRates = { date: string; rates: Partial<Rates> };

/** The feed's reply as 人民币 per unit, or null if it isn't what's expected. */
export function parseOnlineRates(reply: unknown): OnlineRates | null {
  if (!reply || typeof reply !== 'object') return null;
  const { base, date, rates } = reply as { base?: unknown; date?: unknown; rates?: unknown };
  if (base !== BASE_CURRENCY || typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  if (!rates || typeof rates !== 'object') return null;
  const out: Partial<Rates> = {};
  for (const code of OTHERS) {
    const perCny = (rates as Record<string, unknown>)[code];
    if (typeof perCny === 'number' && Number.isFinite(perCny) && perCny > 0) out[code as CurrencyCode] = 1 / perCny;
  }
  return Object.keys(out).length ? { date, rates: out } : null;
}

/** Fetches today's rates; null when offline, slow (10 s) or the reply is unusable. */
export async function fetchOnlineRates(fetchImpl: typeof fetch = fetch): Promise<OnlineRates | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10_000);
  try {
    const response = await fetchImpl(RATES_URL, { signal: controller.signal, headers: { Accept: 'application/json' } });
    if (!response.ok) return null;
    return parseOnlineRates(await response.json());
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** Whether it's time to fetch again: auto-update on, and never fetched or fetched long enough ago. */
export function ratesAreStale(auto: boolean, fetchedAt: string | null, now: number): boolean {
  if (!auto) return false;
  const last = fetchedAt ? Date.parse(fetchedAt) : NaN;
  return !Number.isFinite(last) || now - last >= REFRESH_AFTER_MS;
}
