import type { AccountGroup } from './accountKinds';
import type { AccountType } from './types';

/** Which 资产管理 group an account type sits in. */
export const ACCOUNT_GROUP: Record<AccountType, AccountGroup> = {
  cash: '资金账户',
  bank: '资金账户',
  credit: '信用账户',
  stored_value: '储值账户',
  investment: '储值账户',
};

export const ACCOUNT_TYPE_CN: Record<AccountType, string> = {
  cash: '现金',
  bank: '银行卡',
  credit: '信用卡',
  stored_value: '储值卡',
  investment: '投资',
};

export const ACCOUNT_TYPES: AccountType[] = ['cash', 'bank', 'credit', 'stored_value', 'investment'];
