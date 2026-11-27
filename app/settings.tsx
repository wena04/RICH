import { useRouter } from 'expo-router';
import { type ReactNode, isValidElement, useEffect, useState } from 'react';
import {
  Image,
  type ImageSourcePropType,
  StyleSheet,
  Pressable,
  StatusBar,
  ScrollView,
  Switch,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { RichBrandName, ScreenHeader } from '@/components/rich';
import { Text, View } from '@/components/Themed';
import { PRIMARY_GREEN, TEXT_PRIMARY, TEXT_SECONDARY } from '@/constants/Colors';
import { RichChevron } from '@/components/rich/RichChevron';
import { RepeatGlyph } from '@/components/rich/RepeatGlyph';
import { LockGlyph } from '@/components/security/LockGlyph';
import { getDb } from '@/src/db/db';
import { getMeta, setMeta } from '@/src/db/repo/meta';
import { BUDGET_ALERTS_KEY } from '@/src/features/budgets/alerts';
import { useScaledStyles } from '@/components/rich/useScaledStyles';

interface MenuItemProps {
  /** Original artwork, or a drawn glyph for a tool the original didn't have. */
  icon: ImageSourcePropType | ReactNode;
  /** The artwork's own size in points (its 3x PNG width ÷ 3), so every glyph keeps its drawn scale. */
  size: 24 | 28;
  label: string;
  onPress: () => void;
}

function MenuItem({ icon, size, label, onPress }: MenuItemProps) {
  const styles = useScaledStyles(baseStyles);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.menuItem, pressed && styles.menuItemPressed]}
      onPress={onPress}
    >
      <View style={styles.menuIconSlot}>
        {isValidElement(icon) ? icon : <Image source={icon as ImageSourcePropType} style={{ width: size, height: size }} accessible={false} />}
      </View>
      <Text style={styles.menuLabel}>{label}</Text>
      <RichChevron tone="muted" />
    </Pressable>
  );
}

/**
 * 设置 (the gear on 我的): the record, account and category managers, data import/export, and the
 * app's own pages. Not captured from the original, whose 设置 dealt with its sign-in.
 */
export default function SettingsScreen() {
  const styles = useScaledStyles(baseStyles);
  const router = useRouter();
  // 预算提醒: on unless turned off.
  const [budgetAlerts, setBudgetAlerts] = useState(true);
  useEffect(() => {
    void getDb()
      .then((db) => getMeta(db, BUDGET_ALERTS_KEY))
      .then((value) => setBudgetAlerts(value !== '0'))
      .catch(() => undefined);
  }, []);
  async function toggleBudgetAlerts(next: boolean) {
    setBudgetAlerts(next);
    try {
      await setMeta(await getDb(), BUDGET_ALERTS_KEY, next ? '1' : '0');
    } catch {
      setBudgetAlerts(!next);
    }
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor={PRIMARY_GREEN} />
      
      <ScreenHeader title="设置" onBack={() => router.back()} backgroundColor={PRIMARY_GREEN} />

      <ScrollView style={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Settings Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>管理</Text>
          
          <View style={styles.menuGroup}>
            <MenuItem
              icon={require('../assets/images/ui/icon_slices.png')}
              size={28}
              label="全部账单"
              onPress={() => router.push('/transactions')}
            />
            <MenuItem 
              icon={require('../assets/images/ui/icon_asset_management.png')}
              size={24}
              label="账户管理" 
              onPress={() => router.push('/accounts')} 
            />
            <MenuItem 
              icon={require('../assets/images/ui/icon_sort.png')}
              size={24}
              label="分类管理" 
              onPress={() => router.push('/categories')} 
            />
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>记账</Text>
          <View style={styles.menuGroup}>
            <MenuItem
              icon={<RepeatGlyph size={24} />}
              size={24}
              label="周期记账"
              onPress={() => router.push('/recurring')}
            />
            <View style={styles.menuItem}>
              <View style={styles.menuIconSlot}>
                <Image source={require('../assets/images/ui/icon_mine_money.png')} style={{ width: 28, height: 28 }} accessible={false} />
              </View>
              <View style={styles.switchCopy}>
                <Text style={styles.switchLabel}>预算提醒</Text>
                <Text style={styles.switchHint}>支出让预算用到 80% 或超支时提醒</Text>
              </View>
              <Switch
                value={budgetAlerts}
                onValueChange={(value) => void toggleBudgetAlerts(value)}
                trackColor={{ false: '#E5E5EA', true: PRIMARY_GREEN }}
                accessibilityLabel="预算提醒"
              />
            </View>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>安全</Text>
          <View style={styles.menuGroup}>
            <MenuItem icon={<LockGlyph size={24} />} size={24} label="解锁保护" onPress={() => router.push('/security')} />
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>货币</Text>
          <View style={styles.menuGroup}>
            <MenuItem
              icon={require('../assets/images/ui/icon_change_money.png')}
              size={28}
              label="货币与汇率"
              onPress={() => router.push('/currency')}
            />
          </View>
        </View>

        {/* Data Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>数据</Text>
          
          <View style={styles.menuGroup}>
            {/* One screen (数据管理) holds both export and import. */}
            <MenuItem
              icon={require('../assets/images/ui/icon_data_export.png')}
              size={28}
              label="导入与导出"
              onPress={() => router.push('/import-export')}
            />
          </View>
        </View>

        {/* About Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>关于</Text>
          
          <View style={styles.menuGroup}>
            <MenuItem 
              icon={require('../assets/images/ui/icon_help_center.png')}
              size={28}
              label="关于应用" 
              onPress={() => router.push('/about')}
            />
            <MenuItem 
              icon={require('../assets/images/ui/icon_agreement.png')}
              size={24}
              label="隐私政策" 
              onPress={() => router.push('/privacy')}
            />
          </View>
        </View>

        {/* App Info */}
        <View style={styles.appInfo}>
          <RichBrandName size={16} />
          <Text style={styles.appVersion}>本地存储 · 隐私优先</Text>
        </View>

        <View style={{ height: 100 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const baseStyles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: PRIMARY_GREEN,
  },
  scrollContent: {
    flex: 1,
    backgroundColor: '#F5F5F5',
    paddingTop: 24,
  },
  section: {
    marginBottom: 24,
    backgroundColor: 'transparent',
  },
  sectionTitle: {
    fontSize: 13,
    color: TEXT_SECONDARY,
    paddingHorizontal: 20,
    marginBottom: 8,
  },
  menuGroup: {
    backgroundColor: '#FFFFFF',
    marginHorizontal: 16,
    borderRadius: 3,
    overflow: 'hidden',
  },
  menuItem: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F5F5F5',
  },
  menuItemPressed: { backgroundColor: '#F2F5F3' },
  // A 28pt slot: 24pt and 28pt originals centre on the same axis.
  menuIconSlot: {
    width: 28,
    height: 28,
    marginRight: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
  },
  menuLabel: {
    flex: 1,
    fontSize: 16,
    color: TEXT_PRIMARY,
  },
  switchCopy: { flex: 1, backgroundColor: 'transparent' },
  switchLabel: { fontSize: 16, color: TEXT_PRIMARY },
  switchHint: { marginTop: 2, fontSize: 12, color: TEXT_SECONDARY },
  appInfo: {
    alignItems: 'center',
    paddingVertical: 32,
    backgroundColor: 'transparent',
  },
  appVersion: {
    fontSize: 12,
    color: TEXT_SECONDARY,
    marginTop: 4,
  },
});
