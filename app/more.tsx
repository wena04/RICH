import { useFocusEffect, useRouter, type Href } from 'expo-router';
import { type ReactNode, useCallback, useState } from 'react';
import { Alert, Image, type ImageSourcePropType, Pressable, ScrollView, StatusBar, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { NicknameSheet } from '@/components/mine/NicknameSheet';
import { RichChevron } from '@/components/rich/RichChevron';
import { AnnualGlyph } from '@/components/rich/AnnualGlyph';
import { RepeatGlyph } from '@/components/rich/RepeatGlyph';
import { SearchGlyph } from '@/components/rich/SearchGlyph';
import { ScreenHeader } from '@/components/rich/ScreenHeader';
import { useScaledStyles } from '@/components/rich/useScaledStyles';
import { PRIMARY_GREEN } from '@/constants/Colors';
import { getDb } from '@/src/db/db';
import { setMeta } from '@/src/db/repo/meta';
import { NICKNAME_KEY, type MineSummary, getMineSummary, getNickname } from '@/src/features/mine/summary';
import { isoDateToday } from '@/src/utils/date';
import { currentMonth } from '@/src/utils/month';

type Tool = {
  label: string;
  /** Original artwork, or `null` for a tool the original didn't have (drawn by `glyph`). */
  icon: ImageSourcePropType | null;
  glyph?: 'search' | 'repeat' | 'annual';
  /** The artwork's canvas in points (its 3x PNG width ÷ 3). */
  canvas: 24 | 28;
  href: Href;
};

// The original 常用功能 grid, in its order.
const TOOLS: Tool[] = [
  { label: '资产里程碑', icon: require('../assets/images/ui/icon_asset_management.png'), canvas: 24, href: '/accounts/goal' },
  // iOS breaks 设置记账提醒 before the word 提醒; the break is written in so every platform agrees.
  { label: '设置记账\n提醒', icon: require('../assets/images/ui/icon_clock.png'), canvas: 24, href: '/reminder' },
  { label: '导出数据', icon: require('../assets/images/ui/icon_data_export.png'), canvas: 28, href: '/import-export' },
  { label: '帮助中心', icon: require('../assets/images/ui/icon_help_center.png'), canvas: 28, href: '/about' },
  { label: '隐私协议', icon: require('../assets/images/ui/icon_agreement.png'), canvas: 24, href: '/privacy' },
  // Added after the original's tools, in the free space of the second row.
  { label: '搜索记录', icon: null, glyph: 'search', canvas: 24, href: '/search' },
  { label: '周期记账', icon: null, glyph: 'repeat', canvas: 24, href: '/recurring' },
  { label: '全部账单', icon: require('../assets/images/ui/icon_slices.png'), canvas: 24, href: '/transactions' },
  { label: '年度账单', icon: null, glyph: 'annual', canvas: 24, href: '/annual' },
];

/**
 * The original 我的 page (owner capture 22): the profile card on green, the 计划 and 预算 rows, and
 * the 常用功能 grid. There is no sign-in, so the name is a nickname kept on this device and the
 * avatar is a plain placeholder; the original's 成为Rich会员 band (a paid membership) is left out.
 */
export default function MineScreen() {
  const styles = useScaledStyles(baseStyles, { measuredAt: 402, keep: FIXED });
  const router = useRouter();
  const [summary, setSummary] = useState<MineSummary | null>(null);
  const [nickname, setNickname] = useState('');
  const [editingName, setEditingName] = useState(false);

  const load = useCallback(async () => {
    const db = await getDb();
    const [next, name] = await Promise.all([getMineSummary(db, currentMonth(), isoDateToday()), getNickname(db)]);
    setSummary(next);
    setNickname(name);
  }, []);

  useFocusEffect(
    useCallback(() => {
      load().catch((error) => console.error('Failed to load 我的:', error));
    }, [load]),
  );

  async function saveNickname(value: string) {
    try {
      await setMeta(await getDb(), NICKNAME_KEY, value);
      setNickname(value);
      setEditingName(false);
    } catch {
      Alert.alert('昵称没有保存', '请稍后重试。');
    }
  }

  const days = summary?.days ?? 1;
  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <StatusBar barStyle="dark-content" backgroundColor={PRIMARY_GREEN} />
      <ScreenHeader title="我的" titleStyle={styles.navTitle} onBack={() => router.back()} backgroundColor={PRIMARY_GREEN} />

      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.band}>
          <View style={styles.card}>
            <Pressable
              onPress={() => setEditingName(true)}
              style={({ pressed }) => [styles.profile, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel={`${nickname || '点击设置昵称'}，您已在Rich记账${days}天`}
              accessibilityHint="修改昵称"
            >
              <View style={styles.avatar}>
                <Image source={require('../assets/images/ui/icon_me_button.png')} style={styles.avatarArt} accessible={false} />
              </View>
              <View style={styles.profileText}>
                <Text style={styles.name} numberOfLines={1}>
                  {nickname || '点击设置昵称'}
                </Text>
                <Text style={styles.days} numberOfLines={1}>
                  您已在Rich记账{days}天
                </Text>
              </View>
            </Pressable>
            <Pressable
              onPress={() => router.push('/settings')}
              hitSlop={8}
              style={({ pressed }) => [styles.gearSlot, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel="设置"
            >
              <Image source={require('../assets/images/ui/icon_setting.png')} style={styles.gear} accessible={false} />
            </Pressable>
          </View>
        </View>

        <SummaryRow
          styles={styles}
          icon={require('../assets/images/ui/icon_clipboard_list.png')}
          title="计划"
          detail={`已有${summary?.plansCompleted ?? 0}个计划完成储蓄`}
          count={summary?.planCount ?? 0}
          onPress={() => router.push('/budget/plans')}
        />
        <SummaryRow
          styles={styles}
          icon={require('../assets/images/ui/icon_mine_money.png')}
          title="预算"
          detail={
            <>
              本月未超支率<Text style={styles.rate}>{summary?.withinBudgetPercent ?? 0}%</Text>
            </>
          }
          detailLabel={`本月未超支率${summary?.withinBudgetPercent ?? 0}%`}
          count={summary?.budgetCount ?? 0}
          onPress={() => router.navigate('/charts')}
        />
        <View style={styles.gap} />

        <Text style={styles.sectionTitle} accessibilityRole="header">
          常用功能
        </Text>
        <View style={styles.grid}>
          {TOOLS.map((tool) => (
            <Pressable
              key={tool.label}
              onPress={() => router.push(tool.href)}
              style={({ pressed }) => [styles.tool, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel={tool.label.replace('\n', '')}
            >
              {/* The original draws every tool 25pt tall and 1.042× its canvas wide. */}
              {tool.icon ? (
                <Image source={tool.icon} style={[styles.toolArt, tool.canvas === 28 && styles.toolArtWide]} resizeMode="stretch" accessible={false} />
              ) : tool.glyph === 'repeat' ? (
                <RepeatGlyph size={25} />
              ) : tool.glyph === 'annual' ? (
                <AnnualGlyph size={25} />
              ) : (
                <SearchGlyph size={25} />
              )}
              <Text style={styles.toolLabel}>{tool.label}</Text>
            </Pressable>
          ))}
        </View>
      </ScrollView>

      <NicknameSheet visible={editingName} nickname={nickname} onClose={() => setEditingName(false)} onSave={(v) => void saveNickname(v)} />
    </SafeAreaView>
  );
}

function SummaryRow({
  styles,
  icon,
  title,
  detail,
  detailLabel,
  count,
  onPress,
}: {
  styles: typeof baseStyles;
  icon: ImageSourcePropType;
  title: string;
  detail: ReactNode;
  detailLabel?: string;
  count: number;
  onPress: () => void;
}) {
  return (
    <>
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
        accessibilityRole="button"
        accessibilityLabel={`${title}，${detailLabel ?? detail}，${count}个`}
      >
        <Image source={icon} style={styles.rowArt} accessible={false} />
        <View style={styles.rowText}>
          <Text style={styles.rowTitle}>{title}</Text>
          <Text style={styles.rowDetail} numberOfLines={1}>
            {detail}
          </Text>
        </View>
        <Text style={styles.count}>{count}</Text>
        <RichChevron />
      </Pressable>
      <View style={styles.rule} />
    </>
  );
}

/** Nav-bar text keeps the system size. */
const FIXED = { navTitle: true } as const;

// Measured from the original capture (402pt iPhone, 3x), from the nav bar's bottom: a white 98pt
// card 12.3pt down with 24.7pt margins, the green ending 40.4pt below it (the membership band that
// sat between is left out). In the card: a 56.7pt avatar 10.3pt in, the name (20pt) and 您已在…天
// (11.6pt #777) 9pt after it, and the 31pt gear 5.3pt from the right. Then two 88.6pt rows, each with
// a 29.2pt icon 28.3pt in, its title (17pt) and detail (11.6pt) at 64pt, the count and a chevron 24.7pt from
// the right, and a 2px #EAEAEA rule from 63.7pt; a 10.3pt #F7F7F7 gap; 常用功能 (15pt #777); four
// 100.5pt columns of 25pt icons and 14pt names on a 92.65pt pitch.
const baseStyles = StyleSheet.create({
  container: { flex: 1, backgroundColor: PRIMARY_GREEN },
  navTitle: { fontSize: 18 },
  scroll: { flex: 1, backgroundColor: '#FFFFFF' },
  scrollContent: { paddingBottom: 40 },
  band: { paddingTop: 12.3, paddingBottom: 40.4, paddingHorizontal: 24.7, backgroundColor: PRIMARY_GREEN },
  card: { height: 98, flexDirection: 'row', alignItems: 'center', paddingLeft: 10.3, paddingRight: 5.3, backgroundColor: '#FFFFFF' },
  profile: { flex: 1, alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center' },
  pressed: { opacity: 0.7 },
  avatar: { width: 56.7, height: 56.7, borderRadius: 28.35, alignItems: 'center', justifyContent: 'center', backgroundColor: '#EEF1F3' },
  // Home's profile button art (a white disc and person); the original showed the sign-in avatar.
  avatarArt: { width: 46, height: 46 },
  profileText: { flex: 1, marginLeft: 8.6, paddingBottom: 2 },
  name: { fontSize: 20, lineHeight: 26, fontWeight: '600', color: '#333333' },
  days: { marginTop: 4, fontSize: 11.6, lineHeight: 16, color: '#777777' },
  gearSlot: { marginLeft: 8, alignItems: 'center', justifyContent: 'center' },
  gear: { width: 31, height: 31 },
  row: { height: 88.6, flexDirection: 'row', alignItems: 'center', paddingLeft: 28.3, paddingRight: 24.7, backgroundColor: '#FFFFFF' },
  rowPressed: { backgroundColor: '#F7F7F7' },
  rowArt: { width: 29.2, height: 29.2 },
  rowText: { flex: 1, marginLeft: 6.5, paddingTop: 1.2 },
  rowTitle: { fontSize: 17, lineHeight: 22, fontWeight: '600', color: '#333333' },
  rowDetail: { marginTop: 1.2, fontSize: 11.6, lineHeight: 16, color: '#777777' },
  rate: { color: PRIMARY_GREEN },
  count: { marginRight: 16, fontSize: 14.7, color: '#333333', fontVariant: ['tabular-nums'] },
  rule: { height: 0.7, marginLeft: 63.7, backgroundColor: '#EAEAEA' },
  gap: { height: 10.3, backgroundColor: '#F7F7F7' },
  sectionTitle: { marginTop: 25.5, marginLeft: 25.7, fontSize: 15, lineHeight: 21, color: '#777777' },
  grid: { marginTop: 23, flexDirection: 'row', flexWrap: 'wrap' },
  tool: { width: '25%', height: 92.65, alignItems: 'center' },
  toolArt: { width: 25, height: 25 },
  toolArtWide: { width: 29.2 },
  toolLabel: { marginTop: 10.4, fontSize: 14, lineHeight: 19.3, color: '#333333', textAlign: 'center' },
});
