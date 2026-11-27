import { type CurrencyCode, currencyFrom } from '@/src/domain/currency';
import type { Account, AccountType } from '@/src/domain/types';
import { newId } from '@/src/utils/id';

import type { AppDb } from '../db';
import { getMeta, setMeta } from './meta';

const LAST_USED_ACCOUNT_KEY = 'last_used_account_id';

export async function listAccounts(db: AppDb): Promise<Account[]> {
  const rows = await db.getAllAsync<{ id: string; name: string; type: AccountType; icon: string | null; currency: string }>(
    'SELECT id, name, type, icon, currency FROM accounts ORDER BY name ASC'
  );
  return rows.map((r) => ({ id: r.id, name: r.name, type: r.type, icon: r.icon, currency: currencyFrom(r.currency) }));
}

export type AccountWithBalance = Account & { balanceCents: number };

const BALANCE_CASE_SQL = `
  CASE t.type
    WHEN 'income' THEN t.amount_cents
    WHEN 'expense' THEN -t.amount_cents
    WHEN 'balance_adjustment' THEN t.amount_cents
    ELSE 0
  END
`;

export async function getAccountBalance(db: AppDb, accountId: string): Promise<number> {
  const row = await db.getFirstAsync<{ balance_cents: number | null }>(
    `SELECT COALESCE(SUM(${BALANCE_CASE_SQL}), 0) AS balance_cents
     FROM transactions t
     WHERE t.account_id = ?`,
    [accountId]
  );
  return row?.balance_cents ?? 0;
}

export async function listAccountsWithBalances(db: AppDb): Promise<AccountWithBalance[]> {
  const rows = await db.getAllAsync<{
    id: string;
    name: string;
    type: AccountType;
    icon: string | null;
    currency: string;
    balance_cents: number | null;
  }>(
    `SELECT a.id, a.name, a.type, a.icon, a.currency,
       COALESCE(SUM(${BALANCE_CASE_SQL}), 0) AS balance_cents
     FROM accounts a
     LEFT JOIN transactions t ON t.account_id = a.id
     GROUP BY a.id, a.name, a.type, a.icon, a.currency
     ORDER BY a.name ASC`
  );
  // Each balance is in its account's currency.
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    type: r.type,
    icon: r.icon,
    currency: currencyFrom(r.currency),
    balanceCents: r.balance_cents ?? 0,
  }));
}

export async function createAccount(
  db: AppDb,
  input: { name: string; type: AccountType; icon?: string | null; currency?: CurrencyCode }
): Promise<Account> {
  const now = new Date().toISOString();
  const id = newId('acc');
  const icon = input.icon ?? null;
  const currency = input.currency ?? 'CNY';
  await db.runAsync(
    `
    INSERT INTO accounts (id, name, type, icon, currency, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    `,
    [id, input.name.trim(), input.type, icon, currency, now, now]
  );
  return { id, name: input.name.trim(), type: input.type, icon, currency };
}

/**
 * A new account and, when `openingCents` isn't 0, its first 余额更新 dated `date`, written together
 * so a failure leaves neither behind.
 */
export async function createAccountWithBalance(
  db: AppDb,
  input: { name: string; type: AccountType; icon?: string | null; currency?: CurrencyCode; openingCents: number; date: string }
): Promise<Account> {
  let account: Account | null = null;
  await db.withTransactionAsync(async () => {
    account = await createAccount(db, input);
    if (input.openingCents !== 0) {
      const now = new Date().toISOString();
      await db.runAsync(
        `INSERT INTO transactions (
           id, type, amount_cents, date, account_id, category_id, subcategory_id, note, created_at, updated_at
         ) VALUES (?, 'balance_adjustment', ?, ?, ?, NULL, NULL, NULL, ?, ?)`,
        [newId('txn'), input.openingCents, input.date, account.id, now, now]
      );
    }
  });
  return account!;
}

export async function updateAccount(
  db: AppDb,
  input: { id: string; name: string; type: AccountType; icon?: string | null; currency?: CurrencyCode }
): Promise<void> {
  const now = new Date().toISOString();
  // Leaving `icon` out keeps the account's artwork; null clears it (drawn by type again). Leaving
  // `currency` out keeps it; a new one relabels the records' amounts (they aren't converted).
  await db.runAsync(
    `
    UPDATE accounts
    SET name = ?, type = ?, icon = CASE WHEN ? THEN ? ELSE icon END,
        currency = COALESCE(?, currency), updated_at = ?
    WHERE id = ?
    `,
    [input.name.trim(), input.type, input.icon !== undefined ? 1 : 0, input.icon ?? null, input.currency ?? null, now, input.id]
  );
}

export async function canDeleteAccount(db: AppDb, id: string): Promise<boolean> {
  // Records and 周期记账 rules both keep an account in use.
  const row = await db.getFirstAsync<{ cnt: number }>(
    `SELECT (SELECT COUNT(1) FROM transactions WHERE account_id = ?)
          + (SELECT COUNT(1) FROM recurring_rules WHERE account_id = ?) AS cnt`,
    [id, id]
  );
  return (row?.cnt ?? 0) === 0;
}

export async function deleteAccount(db: AppDb, id: string): Promise<void> {
  await db.runAsync('DELETE FROM accounts WHERE id = ?', [id]);
}

export async function ensureAtLeastOneAccount(db: AppDb): Promise<Account> {
  const existing = await listAccounts(db);
  if (existing.length > 0) return existing[0];

  const created = await createAccount(db, { name: '现金', type: 'cash' });
  await setMeta(db, LAST_USED_ACCOUNT_KEY, created.id);
  return created;
}

export async function getLastUsedAccountId(db: AppDb): Promise<string | null> {
  return await getMeta(db, LAST_USED_ACCOUNT_KEY);
}

export async function setLastUsedAccountId(db: AppDb, accountId: string): Promise<void> {
  await setMeta(db, LAST_USED_ACCOUNT_KEY, accountId);
}
