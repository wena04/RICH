import type { CurrencyCode } from './currency';
import type { AccountType } from './types';

/**
 * A kind of account in the 添加账户 lists; `icon` names its artwork. `currency` is the one it
 * starts in (the 统计货币 when left out, e.g. 现金 or 其他).
 */
export type AccountKind = { icon: string; name: string; type: AccountType; currency?: CurrencyCode };

export type AccountGroup = '资金账户' | '信用账户' | '储值账户';

/**
 * The original 添加资金账户 list, in its order (owner capture 16). The 信用 and 储值 lists use the
 * same page with their own artwork from the original bundle; their order is not captured.
 */
export const ACCOUNT_KINDS: Record<AccountGroup, AccountKind[]> = {
  资金账户: [
    { icon: 'yinhangka', name: '银行卡', type: 'bank' },
    { icon: 'vchat', name: '微信', type: 'cash', currency: 'CNY' },
    { icon: 'xianjin', name: '现金', type: 'cash' },
    { icon: 'alipay', name: '支付宝', type: 'cash', currency: 'CNY' },
    { icon: 'QQqianb', name: 'QQ钱包', type: 'cash', currency: 'CNY' },
    { icon: 'jdjinr', name: '京东金融', type: 'cash', currency: 'CNY' },
    { icon: 'gjj', name: '公积金', type: 'cash', currency: 'CNY' },
    { icon: 'baoxian', name: '保险账户', type: 'cash' },
    { icon: 'qtzijin', name: '其他', type: 'cash' },
  ],
  信用账户: [
    { icon: 'qtxinyongka', name: '信用卡', type: 'credit' },
    { icon: 'huabei', name: '花呗', type: 'credit', currency: 'CNY' },
    { icon: 'jdbaitiao', name: '京东白条', type: 'credit', currency: 'CNY' },
    { icon: 'jiebei', name: '借呗', type: 'credit', currency: 'CNY' },
    { icon: 'qtxinyong', name: '其他', type: 'credit' },
  ],
  储值账户: [
    { icon: 'gongjiaoka', name: '公交卡', type: 'stored_value', currency: 'CNY' },
    { icon: 'fanka', name: '饭卡', type: 'stored_value', currency: 'CNY' },
    { icon: 'vipka', name: '会员卡', type: 'stored_value' },
    { icon: 'yajin', name: '押金', type: 'stored_value' },
    { icon: 'gupiao', name: '股票', type: 'investment' },
    { icon: 'jijin', name: '基金', type: 'investment' },
    { icon: 'qtchuzhi', name: '其他', type: 'stored_value' },
  ],
};

/**
 * Banks with original artwork, in the order of the original 银行卡 sheet (owner capture 19 shows the
 * first seven; the rest are in our order).
 */
export const BANKS: AccountKind[] = [
  { icon: 'zgyh', name: '中国银行', type: 'bank', currency: 'CNY' },
  { icon: 'jsyh', name: '建设银行', type: 'bank', currency: 'CNY' },
  { icon: 'gsyh', name: '工商银行', type: 'bank', currency: 'CNY' },
  { icon: 'zsyh', name: '招商银行', type: 'bank', currency: 'CNY' },
  { icon: 'jtyh', name: '交通银行', type: 'bank', currency: 'CNY' },
  { icon: 'pfyh', name: '浦发银行', type: 'bank', currency: 'CNY' },
  { icon: 'nyyh', name: '农业银行', type: 'bank', currency: 'CNY' },
  { icon: 'ycyh', name: '邮储银行', type: 'bank', currency: 'CNY' },
  { icon: 'msyh', name: '民生银行', type: 'bank', currency: 'CNY' },
  { icon: 'gfyh', name: '广发银行', type: 'bank', currency: 'CNY' },
  { icon: 'gdyh', name: '光大银行', type: 'bank', currency: 'CNY' },
  { icon: 'hxyh', name: '华夏银行', type: 'bank', currency: 'CNY' },
  { icon: 'payh', name: '平安银行', type: 'bank', currency: 'CNY' },
  { icon: 'qtyinhangka', name: '其他银行卡', type: 'bank' },
];

/**
 * US accounts, in US dollars, listed under the original kinds. They have no original artwork, so
 * they're drawn as lettered discs (`components/rich/AccountIcon.tsx`), not the brands' logos.
 */
export const US_ACCOUNT_KINDS: Record<AccountGroup, AccountKind[]> = {
  资金账户: [
    { icon: 'us_bank', name: '美国银行卡', type: 'bank', currency: 'USD' },
    { icon: 'us_venmo', name: 'Venmo', type: 'cash', currency: 'USD' },
    { icon: 'us_paypal', name: 'PayPal', type: 'cash', currency: 'USD' },
    { icon: 'us_cashapp', name: 'Cash App', type: 'cash', currency: 'USD' },
    { icon: 'us_applecash', name: 'Apple Cash', type: 'cash', currency: 'USD' },
    { icon: 'us_cash', name: '美元现金', type: 'cash', currency: 'USD' },
  ],
  信用账户: [
    { icon: 'us_card', name: '美国信用卡', type: 'credit', currency: 'USD' },
    { icon: 'us_affirm', name: 'Affirm', type: 'credit', currency: 'USD' },
    { icon: 'us_klarna', name: 'Klarna', type: 'credit', currency: 'USD' },
  ],
  储值账户: [
    { icon: 'us_giftcard', name: '礼品卡', type: 'stored_value', currency: 'USD' },
    { icon: 'us_robinhood', name: 'Robinhood', type: 'investment', currency: 'USD' },
    { icon: 'us_fidelity', name: 'Fidelity', type: 'investment', currency: 'USD' },
    { icon: 'us_schwab', name: 'Charles Schwab', type: 'investment', currency: 'USD' },
  ],
};

/** 美国银行卡 opens this list. */
export const US_BANKS: AccountKind[] = [
  { icon: 'us_chase', name: 'Chase', type: 'bank', currency: 'USD' },
  { icon: 'us_boa', name: 'Bank of America', type: 'bank', currency: 'USD' },
  { icon: 'us_wells', name: 'Wells Fargo', type: 'bank', currency: 'USD' },
  { icon: 'us_citi', name: 'Citi', type: 'bank', currency: 'USD' },
  { icon: 'us_capone', name: 'Capital One', type: 'bank', currency: 'USD' },
  { icon: 'us_usbank', name: 'U.S. Bank', type: 'bank', currency: 'USD' },
  { icon: 'us_pnc', name: 'PNC', type: 'bank', currency: 'USD' },
  { icon: 'us_td', name: 'TD Bank', type: 'bank', currency: 'USD' },
  { icon: 'us_discover', name: 'Discover', type: 'bank', currency: 'USD' },
  { icon: 'us_ally', name: 'Ally', type: 'bank', currency: 'USD' },
  { icon: 'us_sofi', name: 'SoFi', type: 'bank', currency: 'USD' },
  { icon: 'us_chime', name: 'Chime', type: 'bank', currency: 'USD' },
  { icon: 'us_otherbank', name: '其他美国银行卡', type: 'bank', currency: 'USD' },
];

/** 美国信用卡 opens this list. */
export const US_CARDS: AccountKind[] = [
  { icon: 'us_chase', name: 'Chase 信用卡', type: 'credit', currency: 'USD' },
  { icon: 'us_amex', name: 'American Express', type: 'credit', currency: 'USD' },
  { icon: 'us_capone', name: 'Capital One 信用卡', type: 'credit', currency: 'USD' },
  { icon: 'us_citi', name: 'Citi 信用卡', type: 'credit', currency: 'USD' },
  { icon: 'us_discover', name: 'Discover 信用卡', type: 'credit', currency: 'USD' },
  { icon: 'us_boa', name: 'Bank of America 信用卡', type: 'credit', currency: 'USD' },
  { icon: 'us_wells', name: 'Wells Fargo 信用卡', type: 'credit', currency: 'USD' },
  { icon: 'us_applecard', name: 'Apple Card', type: 'credit', currency: 'USD' },
  { icon: 'us_othercard', name: '其他美国信用卡', type: 'credit', currency: 'USD' },
];

/** Rows that open a sheet of choices instead of being picked themselves. */
export const KIND_SHEETS: Record<string, AccountKind[]> = {
  yinhangka: BANKS,
  us_bank: US_BANKS,
  us_card: US_CARDS,
};

/** For a group's 添加 button: the group from its name, defaulting to 资金账户. */
export function accountGroupFrom(value: string | undefined): AccountGroup {
  return value === '信用账户' || value === '储值账户' ? value : '资金账户';
}

/**
 * The name a new account gets when the person doesn't type one: the kind's name, numbered if an
 * account already has it (微信, 微信 2, …), since names are unique.
 */
export function defaultAccountName(kindName: string, existing: readonly string[]): string {
  const taken = new Set(existing);
  if (!taken.has(kindName)) return kindName;
  for (let n = 2; ; n++) if (!taken.has(`${kindName} ${n}`)) return `${kindName} ${n}`;
}
