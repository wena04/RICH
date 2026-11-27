import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { migrateDb } from '../db/migrate';
import { createAccount, listAccounts, listAccountsWithBalances, updateAccount } from '../db/repo/accounts';
import { ACCOUNT_KINDS, BANKS, KIND_SHEETS, US_ACCOUNT_KINDS, US_BANKS, US_CARDS, accountGroupFrom, defaultAccountName } from '../domain/accountKinds';
import { ACCOUNT_GROUP } from '../domain/accounts';
import { createTestDb } from './helpers/sqljsDb';

describe('account kinds', () => {
  it('keeps the original 添加资金账户 order', () => {
    assert.deepEqual(
      ACCOUNT_KINDS['资金账户'].map((k) => k.name),
      ['银行卡', '微信', '现金', '支付宝', 'QQ钱包', '京东金融', '公积金', '保险账户', '其他'],
    );
  });

  it('starts the bank sheet in the original order', () => {
    assert.deepEqual(
      BANKS.slice(0, 7).map((k) => k.name),
      ['中国银行', '建设银行', '工商银行', '招商银行', '交通银行', '浦发银行', '农业银行'],
    );
  });

  it('files every kind under the group it is added from', () => {
    for (const [group, kinds] of Object.entries(ACCOUNT_KINDS)) {
      for (const kind of kinds) assert.equal(ACCOUNT_GROUP[kind.type], group, kind.name);
    }
    for (const bank of BANKS) assert.equal(bank.type, 'bank');
  });

  it('lists US accounts in dollars under each group, with their bank and card sheets', () => {
    for (const [group, kinds] of Object.entries(US_ACCOUNT_KINDS)) {
      for (const kind of kinds) {
        assert.equal(ACCOUNT_GROUP[kind.type], group, kind.name);
        assert.equal(kind.currency, 'USD', kind.name);
      }
    }
    for (const bank of US_BANKS) assert.equal(bank.type, 'bank');
    for (const card of US_CARDS) assert.equal(card.type, 'credit');
    assert.equal(KIND_SHEETS.us_bank, US_BANKS);
    assert.equal(KIND_SHEETS.us_card, US_CARDS);
    // Chinese banks and apps start in 人民币; generic kinds (现金, 其他) follow the 统计货币.
    assert.ok(BANKS.slice(0, -1).every((b) => b.currency === 'CNY'));
    assert.equal(ACCOUNT_KINDS['资金账户'].find((k) => k.name === '现金')?.currency, undefined);
  });

  it('numbers a name that is already taken', () => {
    assert.equal(defaultAccountName('微信', ['现金']), '微信');
    assert.equal(defaultAccountName('微信', ['微信', '微信 2']), '微信 3');
  });

  it('reads the group from the route, defaulting to 资金账户', () => {
    assert.equal(accountGroupFrom('信用账户'), '信用账户');
    assert.equal(accountGroupFrom(undefined), '资金账户');
    assert.equal(accountGroupFrom('nonsense'), '资金账户');
  });

  it('stores the kind artwork, keeps it on rename, and clears it on request', async () => {
    const db = await createTestDb();
    await migrateDb(db);
    const wechat = await createAccount(db, { name: '微信', type: 'cash', icon: 'vchat' });
    const plain = await createAccount(db, { name: '旧账户', type: 'bank' });
    assert.deepEqual(
      (await listAccounts(db)).map((a) => [a.name, a.icon]),
      [['微信', 'vchat'], ['旧账户', null]].sort((a, b) => String(a[0]).localeCompare(String(b[0]))),
    );
    await updateAccount(db, { id: wechat.id, name: '我的微信', type: 'cash' });
    assert.equal((await listAccountsWithBalances(db)).find((a) => a.id === wechat.id)?.icon, 'vchat');
    await updateAccount(db, { id: wechat.id, name: '我的微信', type: 'credit', icon: null });
    assert.equal((await listAccountsWithBalances(db)).find((a) => a.id === wechat.id)?.icon, null);
    assert.equal((await listAccountsWithBalances(db)).find((a) => a.id === plain.id)?.icon, null);
  });
});

describe('adding an account with its balance', () => {
  it('writes the account and its first 余额更新 together, or neither', async () => {
    const { createAccountWithBalance } = await import('../db/repo/accounts');
    const db = await createTestDb();
    await migrateDb(db);
    const wallet = await createAccountWithBalance(db, { name: '花呗', type: 'credit', icon: 'huabei', openingCents: -50000, date: '2026-11-20' });
    assert.equal((await listAccountsWithBalances(db)).find((a) => a.id === wallet.id)?.balanceCents, -50000);
    // A taken name fails before anything is written.
    await assert.rejects(createAccountWithBalance(db, { name: '花呗', type: 'credit', openingCents: 100, date: '2026-11-20' }));
    // A bad opening row (date NULL breaks NOT NULL) rolls the new account back too.
    await assert.rejects(
      createAccountWithBalance(db, { name: '饭卡', type: 'stored_value', openingCents: 100, date: null as unknown as string }),
    );
    assert.equal((await listAccounts(db)).some((a) => a.name === '饭卡'), false);
  });
});
