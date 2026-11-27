import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { migrateDb } from '../db/migrate';
import { applyOnlineRates, getCurrencySettings, getRatesStatus, setRatesAuto } from '../db/repo/currency';
import { REFRESH_AFTER_MS, fetchOnlineRates, parseOnlineRates, ratesAreStale } from '../features/currency/onlineRates';
import { createTestDb } from './helpers/sqljsDb';

const reply = { amount: 1, base: 'CNY', date: '2026-11-26', rates: { CAD: 0.21365, EUR: 0.13681, GBP: 0.11458, HKD: 1.1767, USD: 0.15015 } };

describe('online exchange rates', () => {
  it('turns units per 人民币 into 人民币 per unit, and rejects anything unexpected', () => {
    const parsed = parseOnlineRates(reply)!;
    assert.equal(parsed.date, '2026-11-26');
    assert.ok(Math.abs(parsed.rates.USD! - 6.66) < 0.01);
    assert.ok(Math.abs(parsed.rates.HKD! - 0.8498) < 0.001);
    assert.equal(parseOnlineRates({ ...reply, base: 'USD' }), null);
    assert.equal(parseOnlineRates({ ...reply, date: 'today' }), null);
    assert.equal(parseOnlineRates({ ...reply, rates: { USD: -1, EUR: 'x' } }), null);
    assert.equal(parseOnlineRates(null), null);
    assert.deepEqual(Object.keys(parseOnlineRates({ ...reply, rates: { USD: 0.15, XYZ: 2 } })!.rates), ['USD']);
  });

  it('fetches with a timeout and gives null when offline or refused', async () => {
    const ok = (async () => ({ ok: true, json: async () => reply })) as unknown as typeof fetch;
    const down = (async () => ({ ok: false, json: async () => ({}) })) as unknown as typeof fetch;
    const offline = (async () => { throw new Error('offline'); }) as unknown as typeof fetch;
    assert.equal((await fetchOnlineRates(ok))?.date, '2026-11-26');
    assert.equal(await fetchOnlineRates(down), null);
    assert.equal(await fetchOnlineRates(offline), null);
  });

  it('refreshes only when auto-update is on and the last fetch is old enough', () => {
    const now = Date.parse('2026-11-26T12:00:00Z');
    assert.equal(ratesAreStale(true, null, now), true);
    assert.equal(ratesAreStale(true, new Date(now - REFRESH_AFTER_MS + 1000).toISOString(), now), false);
    assert.equal(ratesAreStale(true, new Date(now - REFRESH_AFTER_MS).toISOString(), now), true);
    assert.equal(ratesAreStale(false, null, now), false);
  });

  it('stores fetched rates and when, and remembers the auto-update switch', async () => {
    const db = await createTestDb();
    await migrateDb(db);
    assert.deepEqual(await getRatesStatus(db), { auto: true, fetchedAt: null, date: null });
    await applyOnlineRates(db, parseOnlineRates(reply)!, '2026-11-26T12:00:00.000Z');
    const { rates } = await getCurrencySettings(db);
    assert.ok(Math.abs(rates.USD - 6.66) < 0.01);
    assert.equal(rates.CNY, 1);
    assert.deepEqual(await getRatesStatus(db), { auto: true, fetchedAt: '2026-11-26T12:00:00.000Z', date: '2026-11-26' });
    await setRatesAuto(db, false);
    assert.equal((await getRatesStatus(db)).auto, false);
  });
});
