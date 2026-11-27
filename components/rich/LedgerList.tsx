import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { CategoryIcon } from '@/components/icons/CategoryIcon';
import { DashedDivider } from '@/components/rich/DashedDivider';
import { useLayoutScale, useScaledStyles } from '@/components/rich/useScaledStyles';
import { INCOME_TEXT_GREEN, PRIMARY_GREEN, TEXT_PRIMARY } from '@/constants/Colors';
import { useCurrency } from '@/components/currency/CurrencyContext';
import type { TransactionListItem } from '@/src/db/repo/transactions';
import { type CurrencyCode, currencyInfo, currencySymbol, currencyUnit } from '@/src/domain/currency';
import { centsToYuan } from '@/src/utils/money';

export type LedgerDay = {
  date: string;
  txs: TransactionListItem[];
  /** Expense total for the day, in cents (of the 统计货币, unless `toDisplay` was left out). */
  exp: number;
  /** Income total for the day, in cents. */
  inc: number;
};

/**
 * Groups records by day, newest day first, keeping each day's record order. With
 * `countAdjustments` (an account's page) balance updates count toward the day's − / + totals too.
 * `toDisplay` converts each record from its account's currency for the totals (left out on an
 * account's page, whose records share one currency).
 */
export function groupLedgerByDay(
  transactions: readonly TransactionListItem[],
  {
    countAdjustments = false,
    toDisplay = (cents) => cents,
  }: { countAdjustments?: boolean; toDisplay?: (cents: number, from: CurrencyCode) => number } = {},
): LedgerDay[] {
  const map = new Map<string, TransactionListItem[]>();
  for (const t of transactions) {
    const day = map.get(t.date) ?? [];
    day.push(t);
    map.set(t.date, day);
  }
  return [...map.keys()]
    .sort((a, b) => (a < b ? 1 : -1))
    .map((date) => {
      const txs = map.get(date)!;
      let exp = 0;
      let inc = 0;
      for (const t of txs) {
        const cents = toDisplay(t.amountCents, t.account.currency);
        if (t.type === 'expense') exp += cents;
        else if (t.type === 'income') inc += cents;
        else if (countAdjustments && cents < 0) exp -= cents;
        else if (countAdjustments) inc += cents;
      }
      return { date, txs, exp, inc };
    });
}

/** 11月3日, or 2025年1月8日 with `withYear` (an account's records span years). */
export function ledgerDateLabel(date: string, withYear = false): string {
  const [y, m, d] = date.split('-');
  return `${withYear ? `${y}年` : ''}${parseInt(m, 10)}月${parseInt(d, 10)}日`;
}

const BALANCE_UPDATE_ART = require('../../assets/images/ui/icon_change_money.png');

const DATE_RULE = { dashWidth: 5.5, gap: 4.5, thickness: 2 / 3, color: '#D8D8D8' } as const;

/** The original day header: date on the left, the day's − / + totals stacked on the right. */
export function LedgerDayHeader({ day, withYear = false, currency }: { day: LedgerDay; withYear?: boolean; currency?: CurrencyCode }) {
  const styles = useScaledStyles(baseStyles);
  const k = useLayoutScale();
  const { display } = useCurrency();
  const sym = currencySymbol(currency ?? display);
  return (
    <>
      <View style={styles.dateHeader}>
        <Text style={styles.dateLabel}>{ledgerDateLabel(day.date, withYear)}</Text>
        <View style={styles.dayTotals}>
          <Text style={styles.dayExpense}>– {sym} {centsToYuan(day.exp)}</Text>
          <Text style={styles.dayIncome}>+ {sym} {centsToYuan(day.inc)}</Text>
        </View>
      </View>
      <DashedDivider style={styles.dateDivider} {...DATE_RULE} dashWidth={DATE_RULE.dashWidth * k} gap={DATE_RULE.gap * k} />
    </>
  );
}

/**
 * One record row as Home draws it: category art, note (or category), path, signed amount. A balance
 * update (not a transfer) is drawn as the original 余额更新 row: the update art, and the account's
 * name under the amount. Amounts in the list's currency (`listCurrency`, the day totals'; the
 * 统计货币 by default) are bare, as in the original; others carry their symbol ($12.00).
 */
export function LedgerRow({ t, onPress, listCurrency }: { t: TransactionListItem; onPress: () => void; listCurrency?: CurrencyCode }) {
  const { display } = useCurrency();
  const currency = currencyInfo(t.account.currency);
  const foreign = t.account.currency !== (listCurrency ?? display) ? currency.symbol : '';
  const unit = currencyUnit(t.account.currency);
  const balanceUpdate = t.type === 'balance_adjustment' && !t.transferGroupId;
  const path = t.subcategory?.name
    ? `${t.category?.name ?? '分类'} › ${t.subcategory.name}`
    : (t.category?.name ?? '');
  const sign = t.type === 'expense' || t.amountCents < 0 ? '−' : '+';
  const amount = centsToYuan(Math.abs(t.amountCents));
  const styles = useScaledStyles(baseStyles);
  const k = useLayoutScale();
  return (
    <Pressable
      style={styles.txRow}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={
        balanceUpdate
          ? `${t.note || '余额更新'}，${t.account.name}，${sign === '−' ? '减少' : '增加'} ${amount} ${unit}`
          : `${t.note || t.category?.name || '记录'}，${path}，${sign === '−' ? '支出' : '收入'} ${amount} ${unit}`
      }
    >
      <View style={styles.txIcon}>
        {balanceUpdate ? (
          <Image source={BALANCE_UPDATE_ART} style={{ width: 34 * k, height: 34 * k }} accessible={false} />
        ) : (
          <CategoryIcon id={t.category?.icon ?? undefined} name={t.category?.name} size={Math.round(34 * k * 100) / 100} />
        )}
      </View>
      <View style={[styles.txInfo, balanceUpdate && styles.txInfoSingle]}>
        <Text style={styles.txTitle} numberOfLines={1}>
          {balanceUpdate ? t.note || '余额更新' : t.note || t.category?.name || '记录'}
        </Text>
        {balanceUpdate ? null : <Text style={styles.txSub}>{path}</Text>}
      </View>
      <View style={styles.txAmtCol}>
        <Text style={[styles.txAmt, t.type === 'income' && { color: INCOME_TEXT_GREEN }]}>
          {sign}
          {foreign}
          {amount}
        </Text>
        {balanceUpdate ? <Text style={styles.txAccount}>{t.account.name}</Text> : null}
      </View>
    </Pressable>
  );
}

/** Day groups separated by the original 10pt #F7F7F7 band. */
export function LedgerDays({
  days,
  onOpen,
  withYear = false,
  currency,
}: {
  days: readonly LedgerDay[];
  onOpen: (t: TransactionListItem) => void;
  /** Date headers with the year (2025年1月8日), for lists that span years. */
  withYear?: boolean;
  /** The day totals' currency (a budget's or an account's); the 统计货币 when left out. */
  currency?: CurrencyCode;
}) {
  const styles = useScaledStyles(baseStyles);
  return (
    <>
      {days.map((day, index) => (
        <View key={day.date}>
          {index > 0 && <View style={styles.gapBand} />}
          <LedgerDayHeader day={day} withYear={withYear} currency={currency} />
          {day.txs.map((t) => (
            <LedgerRow key={t.id} t={t} listCurrency={currency} onPress={() => onOpen(t)} />
          ))}
        </View>
      ))}
    </>
  );
}

const baseStyles = StyleSheet.create({
  gapBand: { height: 10, backgroundColor: '#F7F7F7' },
  // List geometry measured from the original at 3x (393pt; scaled with the width, as the 402pt
  // capture's rule and dashes show): totals 18pt under the band, 72.6pt rows, icon circle at 21pt,
  // amounts 22pt from the edge.
  dateHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingLeft: 24.7,
    paddingRight: 24.3,
    paddingTop: 14,
    paddingBottom: 7,
  },
  dateDivider: {
    marginLeft: 20,
    marginRight: 24.7, // the original rule ends under the day totals
    marginBottom: 1,
  },
  dateLabel: { fontSize: 13.5, color: '#777777' },
  dayTotals: { alignItems: 'flex-end' },
  dayExpense: { fontSize: 10.3, lineHeight: 16, color: '#777777', fontVariant: ['tabular-nums'] },
  dayIncome: { fontSize: 10.3, lineHeight: 16, color: PRIMARY_GREEN, fontVariant: ['tabular-nums'] },
  txRow: {
    minHeight: 72.6,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 21,
    paddingRight: 22,
  },
  txIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#F7F7F7',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 11.3,
  },
  txInfo: { flex: 1, paddingTop: 4 },
  txInfoSingle: { paddingTop: 0 },
  txTitle: { fontSize: 14, lineHeight: 20, color: TEXT_PRIMARY },
  txSub: { fontSize: 12, lineHeight: 16, color: '#777777', marginTop: 6.65 },
  txAmtCol: { alignItems: 'flex-end' },
  txAmt: { fontSize: 16, color: TEXT_PRIMARY, fontVariant: ['tabular-nums'] },
  txAccount: { marginTop: 9, fontSize: 11.5, color: TEXT_PRIMARY },
});
