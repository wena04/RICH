import { centsToCurrencyString } from '@/src/utils/money';

/**
 * Currencies an account (or a budget, or the asset goal) can be kept in. Every one has two decimal
 * places, so amounts stay integer cents. Rates are fetched daily (src/features/currency/onlineRates.ts)
 * or typed in; these defaults are rough November 2026 rates used until the first fetch.
 */
export const CURRENCIES = [
  { code: 'CNY', symbol: '¥', name: '人民币', defaultRate: 1 },
  { code: 'USD', symbol: '$', name: '美元', defaultRate: 7.1 },
  { code: 'HKD', symbol: 'HK$', name: '港币', defaultRate: 0.91 },
  { code: 'EUR', symbol: '€', name: '欧元', defaultRate: 8.3 },
  { code: 'GBP', symbol: '£', name: '英镑', defaultRate: 9.5 },
  { code: 'CAD', symbol: 'C$', name: '加元', defaultRate: 5.1 },
] as const;

export type CurrencyCode = (typeof CURRENCIES)[number]['code'];

/** Rates are kept against 人民币, the app's original currency. */
export const BASE_CURRENCY: CurrencyCode = 'CNY';

/** 人民币 per one unit of each currency (CNY is always 1). */
export type Rates = Record<CurrencyCode, number>;

export const CURRENCY_CODES: readonly CurrencyCode[] = CURRENCIES.map((c) => c.code);

export const DEFAULT_RATES: Rates = Object.fromEntries(CURRENCIES.map((c) => [c.code, c.defaultRate])) as Rates;

export function isCurrency(value: unknown): value is CurrencyCode {
  return typeof value === 'string' && (CURRENCY_CODES as readonly string[]).includes(value);
}

/** A stored or typed value as a known currency, else 人民币. */
export function currencyFrom(value: unknown): CurrencyCode {
  return isCurrency(value) ? value : BASE_CURRENCY;
}

export function currencyInfo(code: CurrencyCode) {
  return CURRENCIES.find((c) => c.code === code) ?? CURRENCIES[0];
}

export function currencySymbol(code: CurrencyCode): string {
  return currencyInfo(code).symbol;
}

/**
 * `cents` in `from` as cents of `to`, rounded half away from zero. The arithmetic (cents × rate
 * millionths ÷ rate millionths) and rounding match SQLite's ROUND in `sumCents`, so a total worked
 * out on screen equals the same total from the database.
 */
export function convertCents(cents: number, from: CurrencyCode, to: CurrencyCode, rates: Rates): number {
  if (from === to || cents === 0) return cents;
  const exact = (cents * rateToMicros(rates[from])) / rateToMicros(rates[to]);
  return Math.sign(exact) * Math.round(Math.abs(exact));
}

/** The spoken unit for amounts: 元 for 人民币, else the currency's name (美元, 港币 …). */
export function currencyUnit(code: CurrencyCode): string {
  return code === 'CNY' ? '元' : currencyInfo(code).name;
}

/** ¥12.30 / $12.30 / -HK$5.00 (`space` puts a space after the symbol: ¥ 12.30). */
export function formatMoney(cents: number, code: CurrencyCode, opts: { space?: boolean; sign?: '−' | '-' } = {}): string {
  const sign = cents < 0 ? (opts.sign ?? '-') : '';
  return `${sign}${currencySymbol(code)}${opts.space ? ' ' : ''}${centsToCurrencyString(Math.abs(cents))}`;
}

/** Rates are stored as 人民币 millionths per unit (integers), e.g. 7.1 → 7100000. */
export function rateToMicros(rate: number): number {
  return Math.round(rate * 1_000_000);
}

export function microsToRate(micros: number): number {
  return micros / 1_000_000;
}
