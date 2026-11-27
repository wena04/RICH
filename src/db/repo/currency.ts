import {
  BASE_CURRENCY,
  CURRENCIES,
  type CurrencyCode,
  DEFAULT_RATES,
  type Rates,
  currencyFrom,
  isCurrency,
  microsToRate,
  rateToMicros,
} from '@/src/domain/currency';

import type { AppDb } from '../db';
import { getMeta, setMeta } from './meta';

/** The 统计货币: totals across accounts, charts and 结余 are shown in it. */
export const DISPLAY_CURRENCY_KEY = 'display_currency';

/** The 目标资产 is kept in the currency it was set in (asset_goal_cents is in it). */
export const GOAL_CURRENCY_KEY = 'asset_goal_currency';

export type CurrencySettings = { display: CurrencyCode; rates: Rates };

export async function getRates(db: AppDb): Promise<Rates> {
  const rows = await db.getAllAsync<{ code: string; cny_micros: number }>('SELECT code, cny_micros FROM currency_rates');
  const rates: Rates = { ...DEFAULT_RATES };
  for (const row of rows) if (isCurrency(row.code)) rates[row.code] = microsToRate(row.cny_micros);
  rates[BASE_CURRENCY] = 1;
  return rates;
}

export async function getCurrencySettings(db: AppDb): Promise<CurrencySettings> {
  const [display, rates] = await Promise.all([getMeta(db, DISPLAY_CURRENCY_KEY), getRates(db)]);
  return { display: currencyFrom(display), rates };
}

export async function setDisplayCurrency(db: AppDb, code: CurrencyCode): Promise<void> {
  await setMeta(db, DISPLAY_CURRENCY_KEY, code);
}

/** `rate` is 人民币 per one unit of `code`; 人民币 itself stays 1. */
export async function setRate(db: AppDb, code: CurrencyCode, rate: number): Promise<void> {
  if (code === BASE_CURRENCY) return;
  const micros = rateToMicros(rate);
  if (!Number.isSafeInteger(micros) || micros <= 0) throw new Error('rate_invalid');
  await db.runAsync(
    `INSERT INTO currency_rates (code, cny_micros, updated_at) VALUES (?, ?, ?)
     ON CONFLICT(code) DO UPDATE SET cny_micros = excluded.cny_micros, updated_at = excluded.updated_at`,
    [code, micros, new Date().toISOString()],
  );
}

/** 自动更新汇率: on unless '0'. */
export const RATES_AUTO_KEY = 'rates_auto';
/** When the rates were last fetched (ISO time) and the bank's date for them (YYYY-MM-DD). */
export const RATES_FETCHED_AT_KEY = 'rates_fetched_at';
export const RATES_DATE_KEY = 'rates_date';

export type RatesStatus = { auto: boolean; fetchedAt: string | null; date: string | null };

export async function getRatesStatus(db: AppDb): Promise<RatesStatus> {
  const [auto, fetchedAt, date] = await Promise.all([
    getMeta(db, RATES_AUTO_KEY),
    getMeta(db, RATES_FETCHED_AT_KEY),
    getMeta(db, RATES_DATE_KEY),
  ]);
  return { auto: auto !== '0', fetchedAt, date };
}

export async function setRatesAuto(db: AppDb, auto: boolean): Promise<void> {
  await setMeta(db, RATES_AUTO_KEY, auto ? '1' : '0');
}

/** Stores fetched rates (人民币 per unit) and when; one transaction, so a partial write can't happen. */
export async function applyOnlineRates(
  db: AppDb,
  online: { date: string; rates: Partial<Rates> },
  fetchedAt: string,
): Promise<void> {
  await db.withTransactionAsync(async () => {
    for (const [code, rate] of Object.entries(online.rates)) {
      if (isCurrency(code) && rate) await setRate(db, code, rate);
    }
    await setMeta(db, RATES_FETCHED_AT_KEY, fetchedAt);
    await setMeta(db, RATES_DATE_KEY, online.date);
  });
}

/** Currencies that accounts or budgets use (the ones whose rates matter). */
export async function listCurrenciesInUse(db: AppDb): Promise<CurrencyCode[]> {
  const rows = await db.getAllAsync<{ currency: string }>(
    `SELECT currency FROM accounts UNION SELECT currency FROM budget_envelopes`,
  );
  const used = new Set(rows.map((r) => r.currency));
  return CURRENCIES.map((c) => c.code).filter((code) => used.has(code));
}

/**
 * SQL summing a per-record converted amount (REAL) as whole cents, 0 for no rows. Each record is
 * rounded on its own, exactly as `convertCents` does in the UI, so SQL and on-screen totals agree.
 */
export function sumCents(perRecord: string): string {
  return `CAST(COALESCE(SUM(ROUND(${perRecord})), 0) AS INTEGER)`;
}

/**
 * SQL for a `transactions_converted` row's amount in the currency whose rate (人民币 millionths per
 * unit) is `targetMicros`, e.g. a joined budget's rate.
 */
export function amountAtRate(alias: string, targetMicros: string): string {
  return `(${alias}.amount_cents * ${alias}.rate_micros * 1.0 / COALESCE(${targetMicros}, 1000000))`;
}

/** SQL for the rate of the currency bound to the next `?` (for `amountAtRate`). */
export const BOUND_CURRENCY_RATE = '(SELECT cny_micros FROM currency_rates WHERE code = ?)';
