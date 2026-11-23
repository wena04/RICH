import type { AccountType } from './types';

/** A kind of account in the original 添加账户 lists; `icon` names its artwork. */
export type AccountKind = { icon: string; name: string; type: AccountType };

export type AccountGroup = '资金账户' | '信用账户' | '储值账户';

/**
 * The original 添加资金账户 list, in its order (owner capture 16). The 信用 and 储值 lists use the
 * same page with their own artwork from the original bundle; their order is not captured.
 */
export const ACCOUNT_KINDS: Record<AccountGroup, AccountKind[]> = {
  资金账户: [
    { icon: 'yinhangka', name: '银行卡', type: 'bank' },
    { icon: 'vchat', name: '微信', type: 'cash' },
    { icon: 'xianjin', name: '现金', type: 'cash' },
    { icon: 'alipay', name: '支付宝', type: 'cash' },
    { icon: 'QQqianb', name: 'QQ钱包', type: 'cash' },
    { icon: 'jdjinr', name: '京东金融', type: 'cash' },
    { icon: 'gjj', name: '公积金', type: 'cash' },
    { icon: 'baoxian', name: '保险账户', type: 'cash' },
    { icon: 'qtzijin', name: '其他', type: 'cash' },
  ],
  信用账户: [
    { icon: 'qtxinyongka', name: '信用卡', type: 'credit' },
    { icon: 'huabei', name: '花呗', type: 'credit' },
    { icon: 'jdbaitiao', name: '京东白条', type: 'credit' },
    { icon: 'jiebei', name: '借呗', type: 'credit' },
    { icon: 'qtxinyong', name: '其他', type: 'credit' },
  ],
  储值账户: [
    { icon: 'gongjiaoka', name: '公交卡', type: 'stored_value' },
    { icon: 'fanka', name: '饭卡', type: 'stored_value' },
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
  { icon: 'zgyh', name: '中国银行', type: 'bank' },
  { icon: 'jsyh', name: '建设银行', type: 'bank' },
  { icon: 'gsyh', name: '工商银行', type: 'bank' },
  { icon: 'zsyh', name: '招商银行', type: 'bank' },
  { icon: 'jtyh', name: '交通银行', type: 'bank' },
  { icon: 'pfyh', name: '浦发银行', type: 'bank' },
  { icon: 'nyyh', name: '农业银行', type: 'bank' },
  { icon: 'ycyh', name: '邮储银行', type: 'bank' },
  { icon: 'msyh', name: '民生银行', type: 'bank' },
  { icon: 'gfyh', name: '广发银行', type: 'bank' },
  { icon: 'gdyh', name: '光大银行', type: 'bank' },
  { icon: 'hxyh', name: '华夏银行', type: 'bank' },
  { icon: 'payh', name: '平安银行', type: 'bank' },
  { icon: 'qtyinhangka', name: '其他银行卡', type: 'bank' },
];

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
