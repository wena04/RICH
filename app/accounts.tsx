import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  RefreshControl,
  StyleSheet,
  ScrollView,
  StatusBar,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { AccountIcon, AssetGoalIllustration, ScreenHeader } from '@/components/rich';
import { RICH_NUMERAL_FONT } from '@/constants/Design';
import { Text, View } from '@/components/Themed';
import {
  ACCESSIBLE_GREEN,
  ACTION_BACKGROUND,
  ACTION_FOREGROUND,
  CARD_BACKGROUND,
  CONTROL_BACKGROUND,
  CONTROL_PRESSED_BACKGROUND,
  DESTRUCTIVE_CORAL,
  DESTRUCTIVE_TEXT,
  PRIMARY_GREEN,
  TEXT_PRIMARY,
  TEXT_SECONDARY,
} from '@/constants/Colors';
import { RICH_SIZE, RICH_SPACING, RICH_TYPE } from '@/constants/Design';
import { getDb } from '@/src/db/db';
import {
  listAccountsWithBalances,
  type AccountWithBalance,
} from '@/src/db/repo/accounts';
import { ACCOUNT_GROUP } from '@/src/domain/accounts';
import { getMeta } from '@/src/db/repo/meta';
import { centsToYuan } from '@/src/utils/money';
import { useScaledStyles } from '@/components/rich/useScaledStyles';
import { useCurrency } from '@/components/currency/CurrencyContext';
import { GOAL_CURRENCY_KEY } from '@/src/db/repo/currency';
import { type CurrencyCode, currencyFrom, currencySymbol, formatMoney } from '@/src/domain/currency';
import { fitFontSize } from '@/src/utils/fitText';
import { layoutScale } from '@/src/utils/layoutScale';
import { MoneySymbol } from '@/components/currency/MoneySymbol';
import { useDataChanged } from '@/src/platform/dataEvents';

type LoadState = 'loading' | 'refreshing' | 'ready' | 'error';



export default function AccountsScreen() {
  const styles = useScaledStyles(baseStyles);
  const router = useRouter();
  const { width } = useWindowDimensions();
  const compact = width < 360;
  const insets = useSafeAreaInsets();
  // Original hero art is about 150 × 186pt on a 393pt-wide screen, scaled with the width.
  const illustrationWidth = Math.round(150 * layoutScale(width));
  const illustrationHeight = Math.round(illustrationWidth * (186 / 150));
  // Width of the info column, so a large total shrinks instead of being cut off.
  const [infoWidth, setInfoWidth] = useState(0);
  const [accounts, setAccounts] = useState<AccountWithBalance[]>([]);
  const [loadState, setLoadState] = useState<LoadState>('loading');
  const [loadError, setLoadError] = useState('');
  const loadRequestRef = useRef(0);
  const hasLoadedRef = useRef(false);



  // Savings goal (目标资产), persisted in app_meta in the currency it was set in.
  const [goalCents, setGoalCents] = useState(1000000);
  const [goalCurrency, setGoalCurrency] = useState<CurrencyCode>('CNY');
  // Totals across accounts are in the 统计货币; each row keeps its account's currency.
  const { display, displaySymbol, toDisplay, convert } = useCurrency();

  // Group accounts by category
  const groupedAccounts = useMemo(() => {
    const groups: Record<string, AccountWithBalance[]> = {
      '资金账户': [],
      '信用账户': [],
      '储值账户': [],
    };

    accounts.forEach(acc => {
      const groupName = ACCOUNT_GROUP[acc.type];
      if (groups[groupName]) {
        groups[groupName].push(acc);
      }
    });

    return groups;
  }, [accounts]);

  const groupTotals = useMemo(() => {
    const totals: Record<string, number> = {};
    Object.entries(groupedAccounts).forEach(([group, accs]) => {
      totals[group] = accs.reduce((sum, a) => sum + toDisplay(a.balanceCents, a.currency), 0);
    });
    return totals;
  }, [groupedAccounts, toDisplay]);

  const totalAssets = useMemo(() => {
    return accounts.reduce((sum, a) => sum + toDisplay(a.balanceCents, a.currency), 0);
  }, [accounts, toDisplay]);
  const totalText = formatMoney(totalAssets, display).replace(/\s/g, '');
  const totalFont = fitFontSize(totalText, 31, infoWidth);

  const goalPct =
    goalCents > 0 ? Math.min(100, Math.round((convert(totalAssets, display, goalCurrency) / goalCents) * 100)) : 0;

  function onEditGoal() {
    router.push('/accounts/goal');
  }

  function onTransfer() {
    router.push('/transaction/transfer');
  }

  const refresh = useCallback(async () => {
    const requestId = ++loadRequestRef.current;
    setLoadState(hasLoadedRef.current ? 'refreshing' : 'loading');
    setLoadError('');

    try {
      const db = await getDb();
      const rows = await listAccountsWithBalances(db);
      const g = await getMeta(db, 'asset_goal_cents');
      const gc = await getMeta(db, GOAL_CURRENCY_KEY);
      if (requestId !== loadRequestRef.current) return;

      setAccounts(rows);
      if (g != null) setGoalCents(parseInt(g, 10) || 0);
      setGoalCurrency(currencyFrom(gc));
      hasLoadedRef.current = true;
      setLoadState('ready');
    } catch {
      if (requestId !== loadRequestRef.current) return;
      setLoadError('账户数据暂时无法读取，请重新加载。');
      setLoadState('error');
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void refresh();
      return () => {
        loadRequestRef.current += 1;
      };
    }, [refresh])
  );
  // 周期记账 records made when the app came back to the foreground.
  useDataChanged(() => void refresh());



  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor={PRIMARY_GREEN} />
      
      <ScreenHeader title="资产管理" onBack={() => router.back()} backgroundColor={PRIMARY_GREEN} />

      <View style={[styles.assetSummary, compact && styles.assetSummaryCompact]}>
        <AssetGoalIllustration
          progress={goalPct}
          width={illustrationWidth}
          height={illustrationHeight}
        />
        <View style={styles.assetInfo} onLayout={(event) => setInfoWidth(event.nativeEvent.layout.width)}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`编辑目标资产，当前${formatMoney(goalCents, goalCurrency)}`}
            style={({ pressed }) => [styles.goalRow, pressed && styles.controlPressed]}
            onPress={onEditGoal}
          >
            <View style={styles.goalLeader} />
            <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={styles.goalLabel}>
              目标资产 {currencySymbol(goalCurrency)}{centsToYuan(goalCents)}
            </Text>
            <Image
              source={require('../assets/images/ui/icon_edit_black.png')}
              style={styles.goalEdit}
              accessible={false}
            />
          </Pressable>
          <Text style={styles.totalLabel}>已有总资产</Text>
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.5}
            style={[styles.totalValue, { fontSize: totalFont, lineHeight: Math.max(totalFont + 5, 24) }]}
          >
            {totalAssets < 0 ? '-' : ''}
            <MoneySymbol symbol={displaySymbol} />
            {centsToYuan(Math.abs(totalAssets))}
          </Text>
        </View>
      </View>

      <ScrollView
        style={styles.scrollContent}
        contentContainerStyle={styles.scrollBody}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={loadState === 'refreshing'}
            onRefresh={() => void refresh()}
            tintColor={TEXT_PRIMARY}
          />
        }
      >
        {loadState === 'loading' ? (
          <View style={styles.statePanel}>
            <ActivityIndicator color={ACCESSIBLE_GREEN} />
            <Text style={styles.stateTitle}>正在读取账户</Text>
            <Text style={styles.stateBody}>正在核对余额与目标资产</Text>
          </View>
        ) : loadState === 'error' && !accounts.length ? (
          <View style={styles.statePanel}>
            <Image source={require('../assets/images/ui/icon_warning.png')} style={styles.stateMark} accessible={false} />
            <Text style={styles.stateTitle}>账户暂时没有载入</Text>
            <Text style={styles.stateBody}>{loadError}</Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => void refresh()}
              style={({ pressed }) => [styles.retryButton, pressed && styles.controlPressed]}
            >
              <Text style={styles.retryText}>重新载入</Text>
            </Pressable>
          </View>
        ) : (
          <>
            {loadState === 'error' ? (
              <View accessibilityRole="alert" style={styles.errorBanner}>
                <Text style={styles.errorBannerText}>{loadError}</Text>
                <Pressable accessibilityRole="button" onPress={() => void refresh()} style={styles.errorRetry}>
                  <Text style={styles.errorRetryText}>重试</Text>
                </Pressable>
              </View>
            ) : null}

            {Object.entries(groupedAccounts).map(([groupName, groupAccounts]) => (
              <View key={groupName} style={styles.accountGroup}>
                <View style={styles.groupHeader}>
                  <View style={styles.groupCopy}>
                    <Text style={styles.groupName}>{groupName}</Text>
                    <Text numberOfLines={1} style={styles.groupTotal}>
                      {displaySymbol} {centsToYuan(groupTotals[groupName] ?? 0)}
                    </Text>
                  </View>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`向${groupName}添加账户`}
                    style={({ pressed }) => [styles.addGroupButton, pressed && styles.controlPressed]}
                    onPress={() => router.push({ pathname: '/accounts/add', params: { group: groupName } })}
                  >
                    <Image
                      source={require('../assets/images/ui/create_item.png')}
                      style={styles.addGroupImage}
                      accessible={false}
                    />
                  </Pressable>
                </View>

                {groupAccounts.length ? (
                  groupAccounts.map((account) => (
                    <Pressable
                      key={account.id}
                      accessibilityRole="button"
                      accessibilityLabel={`${account.name}，余额${formatMoney(account.balanceCents, account.currency)}`}
                      style={({ pressed }) => [styles.accountRow, pressed && styles.rowPressed]}
                      onPress={() => router.push(`/accounts/${account.id}`)}
                    >
                      <View style={styles.accountIcon}>
                        <AccountIcon type={account.type} icon={account.icon} size={20} />
                      </View>
                      <View style={styles.accountCopy}>
                        <Text numberOfLines={1} style={styles.accountName}>{account.name}</Text>
                      </View>
                      {/* Original rows show the bare balance (no ¥); another currency shows its symbol. */}
                      <Text numberOfLines={1} style={styles.accountBalance}>
                        {account.currency === display ? centsToYuan(account.balanceCents) : formatMoney(account.balanceCents, account.currency)}
                      </Text>
                      <Image
                        source={require('../assets/images/ui/icon_right_unfold.png')}
                        style={styles.accountChevron}
                        accessible={false}
                      />
                      <View style={styles.accountRule} />
                    </Pressable>
                  ))
                ) : null}
              </View>
            ))}

          </>
        )}
      </ScrollView>
      {loadState !== 'loading' ? (
        <Pressable
          accessibilityRole="button"
          style={({ pressed }) => [
            styles.xferButton,
            { bottom: insets.bottom + 16 },
            pressed && styles.primaryPressed,
          ]}
          onPress={onTransfer}
        >
          <Text style={styles.xferButtonText}>账户转账</Text>
        </Pressable>
      ) : null}



    </SafeAreaView>
  );
}

const baseStyles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: PRIMARY_GREEN,
  },
  // Measured from the original at 3x: art 2.3pt under the nav bar, info column 30pt to its
  // right, goal line centred 16.9pt down, cards 20.4pt below the art.
  assetSummary: {
    flexDirection: 'row',
    marginHorizontal: RICH_SPACING.lg,
    marginTop: 2.3,
    marginBottom: 20.4,
    gap: 30,
    backgroundColor: 'transparent',
  },
  assetSummaryCompact: { marginHorizontal: RICH_SPACING.md, gap: RICH_SPACING.sm },
  assetInfo: {
    flex: 1,
    minWidth: 0,
    backgroundColor: 'transparent',
  },
  goalRow: {
    height: 24,
    marginTop: 4.9,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'transparent',
  },
  goalLeader: {
    width: 29.3,
    height: StyleSheet.hairlineWidth,
    marginLeft: -33.3,
    marginRight: 4,
    backgroundColor: '#000000',
  },
  goalEdit: { width: 24, height: 24, marginLeft: 6 },
  goalLabel: { flexShrink: 1, fontSize: 13, color: '#000000' },
  totalLabel: {
    marginTop: 64.65,
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '600',
    color: '#000000',
  },
  totalValue: {
    marginTop: 14.6,
    fontFamily: RICH_NUMERAL_FONT,
    fontSize: 31,
    lineHeight: 36,
    color: '#000000',
  },
  scrollContent: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  scrollBody: { flexGrow: 1, paddingTop: 0, paddingBottom: 96 },
  controlPressed: { backgroundColor: CONTROL_PRESSED_BACKGROUND },
  primaryPressed: { opacity: 0.82 },
  statePanel: {
    alignItems: 'center',
    marginHorizontal: RICH_SPACING.md,
    paddingHorizontal: RICH_SPACING.xl,
    paddingVertical: RICH_SPACING.xxl,
    backgroundColor: CARD_BACKGROUND,
    borderLeftWidth: 3,
    borderLeftColor: PRIMARY_GREEN,
  },
  // Original icon_warning art.
  stateMark: { width: 32, height: 32 },
  stateTitle: { marginTop: 12, fontSize: 15, fontWeight: '700', color: TEXT_PRIMARY },
  stateBody: { marginTop: 5, fontSize: 11.5, lineHeight: 18, color: TEXT_SECONDARY, textAlign: 'center' },
  retryButton: {
    minWidth: 112,
    minHeight: RICH_SIZE.minimumTouchTarget,
    marginTop: RICH_SPACING.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: ACTION_BACKGROUND,
  },
  retryText: { ...RICH_TYPE.body, fontWeight: '700', color: ACTION_FOREGROUND },
  errorBanner: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: RICH_SPACING.md,
    marginBottom: RICH_SPACING.sm,
    paddingLeft: RICH_SPACING.md,
    backgroundColor: CARD_BACKGROUND,
    borderLeftWidth: 3,
    borderLeftColor: DESTRUCTIVE_CORAL,
  },
  errorBannerText: { flex: 1, ...RICH_TYPE.label, color: DESTRUCTIVE_TEXT },
  errorRetry: { minWidth: 64, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  errorRetryText: { ...RICH_TYPE.label, fontWeight: '700', color: DESTRUCTIVE_TEXT },
  accountGroup: {
    marginHorizontal: 20,
    marginBottom: 20,
    backgroundColor: CARD_BACKGROUND,
    overflow: 'hidden',
  },
  groupHeader: {
    minHeight: 60.7,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 13,
    paddingRight: 13,
    backgroundColor: 'transparent',
  },
  groupCopy: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'baseline', backgroundColor: 'transparent' },
  groupName: { fontSize: 13, color: '#777777' },
  groupTotal: {
    minWidth: 0,
    flexShrink: 1,
    marginLeft: 6.5,
    fontSize: 13,
    color: '#777777',
    fontVariant: ['tabular-nums'],
  },
  addGroupButton: { width: 62, height: 40 },
  addGroupImage: { width: 62, height: 40 },
  accountRow: {
    minHeight: 60.3,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 12.3,
    paddingRight: 1.5,
  },
  accountChevron: { width: 30, height: 30 },
  accountRule: {
    position: 'absolute',
    left: 42.3,
    right: 0,
    bottom: 0,
    height: StyleSheet.hairlineWidth,
    backgroundColor: '#EAEAEA',
  },
  rowPressed: { backgroundColor: CONTROL_BACKGROUND },
  accountIcon: {
    width: 20,
    height: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10.7,
  },
  accountCopy: { flex: 1, minWidth: 0, backgroundColor: 'transparent' },
  accountName: { fontSize: 15, color: TEXT_PRIMARY },
  accountBalance: {
    maxWidth: 140,
    fontSize: 15,
    color: '#333333',
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
  xferButton: {
    position: 'absolute',
    alignSelf: 'center',
    width: 272.4,
    height: 42.3,
    backgroundColor: ACTION_BACKGROUND,
    alignItems: 'center',
    justifyContent: 'center',
  },
  xferButtonText: { color: ACTION_FOREGROUND, fontSize: 16 },
});
