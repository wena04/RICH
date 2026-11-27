import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  Alert,
  StyleSheet,
  StatusBar,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { MoneyNumpad, ScreenHeader } from "@/components/rich";
import { Text, View } from "@/components/Themed";
import {
  ACCESSIBLE_GREEN,
  BORDER_COLOR,
  CARD_BACKGROUND,
  KEYPAD_BACKGROUND,
  PRIMARY_GREEN,
  TEXT_PRIMARY,
  TEXT_SECONDARY,
} from "@/constants/Colors";
import { RICH_SPACING, RICH_TYPE } from "@/constants/Design";
import { getDb } from "@/src/db/db";
import { getAccountBalance, listAccounts } from "@/src/db/repo/accounts";
import { createTransaction } from "@/src/db/repo/transactions";
import { isoDateToday } from "@/src/utils/date";
import { newId } from "@/src/utils/id";
import { centsToYuan, parseCurrencyToCents } from "@/src/utils/money";
import { currencySymbol, currencyUnit } from "@/src/domain/currency";
import { useScaledStyles } from '@/components/rich/useScaledStyles';

export default function AdjustBalanceScreen() {
  const styles = useScaledStyles(baseStyles, { keep: FIXED });
  const router = useRouter();
  const params = useLocalSearchParams<{ accountId: string; accountName?: string }>();
  const accountId = params.accountId;
  const accountName = params.accountName ?? "";

  const [currentCents, setCurrentCents] = useState<number | null>(null);
  const [targetStr, setTargetStr] = useState("0");
  // The current balance is shown to start; the first digit typed begins a new amount.
  const [touched, setTouched] = useState(false);
  // A credit account (花呗, a credit card) owes money, so a new amount typed for it stays negative.
  const [credit, setCredit] = useState(false);
  // Amounts are in the account's currency.
  const [symbol, setSymbol] = useState("¥");
  const [unit, setUnit] = useState("元");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    (async () => {
      if (!accountId) return;
      try {
        const db = await getDb();
        const [bal, accounts] = await Promise.all([getAccountBalance(db, accountId), listAccounts(db)]);
        const account = accounts.find((a) => a.id === accountId);
        setCredit(account?.type === "credit");
        setSymbol(currencySymbol(account?.currency ?? "CNY"));
        setUnit(currencyUnit(account?.currency ?? "CNY"));
        setCurrentCents(bal);
        setTargetStr(centsToYuan(bal));
      } catch (error) {
        Alert.alert("无法读取余额", error instanceof Error ? error.message : "请稍后重试。");
      }
    })();
  }, [accountId]);

  const handleNumPress = (num: string) => {
    // A new amount for a credit account that owes money stays negative; ± flips it.
    const base = touched ? targetStr : credit && targetStr.startsWith("-") ? "-0" : "0";
    setTouched(true);
    const negative = base.startsWith("-");
    const digits = negative ? base.slice(1) : base;
    let next: string;
    if (digits === "0" && num !== ".") next = num;
    else if (num === "." && digits.includes(".")) next = digits;
    else if (digits.includes(".") && digits.split(".")[1]?.length >= 2) next = digits;
    else next = digits + num;
    setTargetStr(negative ? `-${next}` : next);
  };

  const handleBackspace = () => {
    setTouched(true);
    if (targetStr.length <= 1) {
      setTargetStr("0");
    } else {
      setTargetStr(targetStr.slice(0, -1));
    }
  };

  const handleToggleSign = () => {
    if (targetStr === "0") return;
    setTouched(true);
    setTargetStr(targetStr.startsWith("-") ? targetStr.slice(1) : `-${targetStr}`);
  };

  const targetCents = parseCurrencyToCents(targetStr);
  const deltaCents = targetCents != null && currentCents != null ? targetCents - currentCents : null;
  const canSave =
    !!accountId &&
    targetCents != null &&
    currentCents != null &&
    deltaCents !== 0 &&
    !saving;

  async function onSave() {
    if (!canSave || deltaCents == null) return;
    setSaving(true);
    try {
      const db = await getDb();
      await createTransaction(db, {
        id: newId("txn"),
        type: "balance_adjustment",
        amountCents: deltaCents,
        date: isoDateToday(),
        accountId,
        categoryId: null,
        subcategoryId: null,
        note: null,
      });
      router.back();
    } catch (error) {
      Alert.alert("余额没有保存", error instanceof Error ? error.message : "请稍后重试。");
    } finally {
      setSaving(false);
    }
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor={PRIMARY_GREEN} />
      <ScreenHeader
        title="调整余额"
        subtitle="只修正账户余额，不计入收支"
        onBack={() => router.back()}
        backgroundColor={PRIMARY_GREEN}
      />

      <View style={styles.body}>
        <Text numberOfLines={1} style={styles.accountLabel}>{accountName || "账户"}</Text>

        <View style={styles.row}>
          <Text style={styles.rowLabel}>当前余额</Text>
          <Text
            accessibilityLabel={`当前余额 ${currentCents == null ? "正在读取" : `${centsToYuan(currentCents)} ${unit}`}`}
            adjustsFontSizeToFit
            minimumFontScale={0.7}
            numberOfLines={1}
            style={styles.rowValue}
          >
            {symbol}{currentCents == null ? "..." : centsToYuan(currentCents)}
          </Text>
        </View>

        <View style={styles.row}>
          <Text style={styles.rowLabel}>调整后余额</Text>
          <Text
            accessibilityLabel={`调整后余额 ${targetStr} ${unit}`}
            adjustsFontSizeToFit
            minimumFontScale={0.7}
            numberOfLines={1}
            style={[styles.rowValue, styles.targetValue]}
          >
            {symbol}{targetStr}
            <Text style={styles.cursor}>|</Text>
          </Text>
        </View>

        {deltaCents != null && deltaCents !== 0 && (
          <Text style={styles.delta}>
            {deltaCents > 0 ? "余额将增加" : "余额将减少"} {symbol}
            {centsToYuan(Math.abs(deltaCents))}
          </Text>
        )}
      </View>

      <View style={styles.numpad}>
        <View style={styles.numpadInner}>
          <MoneyNumpad
            onDigit={handleNumPress}
            onBackspace={handleBackspace}
            operators={[{ label: "±", accessibilityLabel: "切换正负", onPress: handleToggleSign }]}
            onConfirm={onSave}
            confirmDisabled={!canSave}
            confirmLabel={saving ? "保存中" : "确定"}
            keyHeight={56}
          />
        </View>
      </View>
    </SafeAreaView>
  );
}

/** The keypad stays fixed, as on the add screen. */
const FIXED = { numpad: true, numpadInner: true } as const;

const baseStyles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: CARD_BACKGROUND,
  },
  body: {
    flex: 1,
    width: "100%",
    maxWidth: 430,
    alignSelf: "center",
    paddingHorizontal: RICH_SPACING.md,
    paddingTop: RICH_SPACING.xl,
  },
  accountLabel: {
    ...RICH_TYPE.sectionTitle,
    color: TEXT_SECONDARY,
    marginBottom: RICH_SPACING.md,
  },
  row: {
    minHeight: 64,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: RICH_SPACING.sm,
    paddingVertical: RICH_SPACING.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: BORDER_COLOR,
  },
  rowLabel: {
    flexShrink: 0,
    fontSize: 15,
    color: TEXT_PRIMARY,
  },
  rowValue: {
    ...RICH_TYPE.amount,
    maxWidth: "64%",
    flexShrink: 1,
    fontSize: 18,
    color: TEXT_PRIMARY,
    textAlign: "right",
  },
  targetValue: {
    color: ACCESSIBLE_GREEN,
    fontWeight: "600",
  },
  cursor: {
    color: PRIMARY_GREEN,
    fontWeight: "300",
  },
  delta: {
    ...RICH_TYPE.body,
    marginTop: RICH_SPACING.md,
    color: TEXT_SECONDARY,
    textAlign: "right",
    fontVariant: ["tabular-nums"],
  },
  numpad: {
    backgroundColor: KEYPAD_BACKGROUND,
  },
  numpadInner: { width: "100%", maxWidth: 430, alignSelf: "center" },
});
