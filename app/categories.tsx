import { useFocusEffect } from '@react-navigation/native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Image,
  Pressable,
  StyleSheet,
  TextInput,
  ScrollView,
  StatusBar,
  Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ScreenHeader } from '@/components/rich';
import { Text, View } from '@/components/Themed';
import { CategoryColorPicker } from '@/components/categories/CategoryColorPicker';
import { CategoryIcon } from '@/components/icons/CategoryIcon';
import { 
  PRIMARY_GREEN, 
  TEXT_PRIMARY, 
  TEXT_SECONDARY,
  EXPENSE_RED,
} from '@/constants/Colors';
import { getDb } from '@/src/db/db';
import {
  canDeleteCategory,
  canDeleteSubcategory,
  deleteCategory,
  deleteSubcategory,
  listCategoriesWithSubcategoryCounts,
  listSubcategories,
  setCategoryColor,
  updateCategory,
  updateSubcategory,
} from '@/src/db/repo/categories';
import type { Category, CategoryKind, Subcategory } from '@/src/domain/types';
import { sortCategoriesForDisplay } from '@/src/domain/categories';
import { useScaledStyles } from '@/components/rich/useScaledStyles';


export default function CategoriesScreen() {
  const styles = useScaledStyles(baseStyles);
  const router = useRouter();
  const { type: requestedType } = useLocalSearchParams<{ type?: string }>();
  const [categories, setCategories] = useState<Array<Category & { subcategoryCount: number }>>([]);
  const [filter, setFilter] = useState<'expense' | 'income'>(
    requestedType === 'income' ? 'income' : 'expense',
  );
  const [expandedCategoryId, setExpandedCategoryId] = useState<string | null>(null);
  const [subcategories, setSubcategories] = useState<Subcategory[]>([]);
  
  const [showEditModal, setShowEditModal] = useState(false);
  const [showSubEditModal, setShowSubEditModal] = useState(false);
  
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [editCategoryName, setEditCategoryName] = useState('');
  const [editCategoryKind, setEditCategoryKind] = useState<CategoryKind>('expense');
  const [editCategoryColor, setEditCategoryColor] = useState<string | null>(null);
  
  const [editingSubcategory, setEditingSubcategory] = useState<Subcategory | null>(null);
  const [editSubcategoryName, setEditSubcategoryName] = useState('');

  useEffect(() => {
    setFilter(requestedType === 'income' ? 'income' : 'expense');
    setExpandedCategoryId(null);
  }, [requestedType]);

  const visibleCategories = useMemo(
    () =>
      categories.filter(
        (category) =>
          category.kind === filter || category.kind === 'both',
      ),
    [categories, filter],
  );

  const refresh = useCallback(async () => {
    const db = await getDb();
    const cats = await listCategoriesWithSubcategoryCounts(db);
    setCategories(sortCategoriesForDisplay(cats));

    if (expandedCategoryId) {
      const subs = await listSubcategories(db, expandedCategoryId);
      setSubcategories(subs);
    } else {
      setSubcategories([]);
    }
  }, [expandedCategoryId]);

  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh])
  );

  async function toggleExpand(categoryId: string) {
    if (expandedCategoryId === categoryId) {
      setExpandedCategoryId(null);
      setSubcategories([]);
    } else {
      setExpandedCategoryId(categoryId);
      const db = await getDb();
      const subs = await listSubcategories(db, categoryId);
      setSubcategories(subs);
    }
  }

  function openEditCategory(category: Category) {
    setEditingCategory(category);
    setEditCategoryName(category.name);
    setEditCategoryKind(category.kind);
    setEditCategoryColor(category.color ?? null);
    setShowEditModal(true);
  }

  function openEditSubcategory(subcategory: Subcategory) {
    setEditingSubcategory(subcategory);
    setEditSubcategoryName(subcategory.name);
    setShowSubEditModal(true);
  }

  async function onSaveCategory() {
    if (!editingCategory) return;
    const name = editCategoryName.trim();
    if (!name) return;
    const db = await getDb();
    try {
      await updateCategory(db, { id: editingCategory.id, name, kind: editCategoryKind });
      if ((editingCategory.color ?? null) !== editCategoryColor) {
        await setCategoryColor(db, editingCategory.id, editCategoryColor);
      }
      setShowEditModal(false);
      setEditingCategory(null);
      await refresh();
    } catch (error) {
      Alert.alert('无法保存', error instanceof Error ? error.message : '分类名称可能已存在。');
    }
  }

  // Others in the same list (支出 or 收入) that picked the colour being chosen.
  const sharedColor = useMemo(() => {
    if (!editingCategory || editCategoryColor === null) return [];
    const lists = editCategoryKind === 'both' ? ['expense', 'income'] : [editCategoryKind];
    return sortCategoriesForDisplay(categories)
      .filter(
        (category) =>
          category.id !== editingCategory.id &&
          category.color === editCategoryColor &&
          (category.kind === 'both' || lists.includes(category.kind)),
      )
      .map((category) => category.name);
  }, [categories, editingCategory, editCategoryColor, editCategoryKind]);

  async function onDeleteCategory() {
    if (!editingCategory) return;
    const db = await getDb();
    const ok = await canDeleteCategory(db, editingCategory.id);
    if (!ok) {
      Alert.alert('无法删除', '该分类有子分类或已关联交易记录');
      return;
    }
    Alert.alert('删除分类?', '此操作无法撤销', [
      { text: '取消', style: 'cancel' },
      {
        text: '删除',
        style: 'destructive',
        onPress: async () => {
          const db2 = await getDb();
          await deleteCategory(db2, editingCategory.id);
          setShowEditModal(false);
          setEditingCategory(null);
          if (expandedCategoryId === editingCategory.id) {
            setExpandedCategoryId(null);
          }
          await refresh();
        },
      },
    ]);
  }


  async function onSaveSubcategory() {
    if (!editingSubcategory) return;
    const name = editSubcategoryName.trim();
    if (!name) return;
    const db = await getDb();
    await updateSubcategory(db, { id: editingSubcategory.id, name });
    setShowSubEditModal(false);
    setEditingSubcategory(null);
    await refresh();
  }

  async function onDeleteSubcategory() {
    if (!editingSubcategory) return;
    const db = await getDb();
    const ok = await canDeleteSubcategory(db, editingSubcategory.id);
    if (!ok) {
      Alert.alert('无法删除', '该子分类已关联交易记录');
      return;
    }
    Alert.alert('删除子分类?', '此操作无法撤销', [
      { text: '取消', style: 'cancel' },
      {
        text: '删除',
        style: 'destructive',
        onPress: async () => {
          const db2 = await getDb();
          await deleteSubcategory(db2, editingSubcategory.id);
          setShowSubEditModal(false);
          setEditingSubcategory(null);
          await refresh();
        },
      },
    ]);
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
      
      <ScreenHeader title="自定义" onBack={() => router.back()} borderBottom />

      <ScrollView
        style={styles.scrollContent}
        contentContainerStyle={styles.scrollBody}
        showsVerticalScrollIndicator={false}
      >
        {/* Category List */}
        {visibleCategories.map((category) => (
          <View key={category.id} style={styles.categorySection}>
            <View style={styles.categoryRow}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${expandedCategoryId === category.id ? '收起' : '展开'}${category.name}子分类`}
                accessibilityHint={`包含 ${category.subcategoryCount} 个子分类`}
                accessibilityState={{ expanded: expandedCategoryId === category.id }}
                style={({ pressed }) => [
                  styles.expandControl,
                  pressed && styles.expandControlPressed,
                ]}
                onPress={() => toggleExpand(category.id)}
              >
                <View style={styles.expandIndicator}>
                  <Image
                    source={
                      expandedCategoryId === category.id
                        ? require('../assets/images/ui/icon_menu_selected.png')
                        : require('../assets/images/ui/icon_menu_normal.png')
                    }
                    style={styles.expandArt}
                    accessible={false}
                  />
                </View>

                <View style={styles.categoryIcon}>
                  <CategoryIcon
                    id={category.icon ?? undefined}
                    name={category.name}
                    size={40}
                  />
                </View>

                <Text style={styles.categoryName}>{category.name}</Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`编辑${category.name}`}
                accessibilityHint="修改分类名称、用途、颜色或删除分类"
                style={({ pressed }) => [styles.menuButton, pressed && styles.menuButtonPressed]}
                onPress={() => openEditCategory(category)}
              >
                <Image
                  source={require('../assets/images/ui/icon_three_dot.png')}
                  style={styles.menuDots}
                  accessible={false}
                />
              </Pressable>
            </View>

            {/* Subcategories */}
            {expandedCategoryId === category.id && (
              // Original 自定义 layout: a row of subcategory icons ending with 添加子类.
              <View style={styles.subcategoryList}>
                {subcategories.map((sub) => (
                  <Pressable
                    key={sub.id}
                    style={styles.subcategoryItem}
                    onPress={() => openEditSubcategory(sub)}
                    accessibilityRole="button"
                    accessibilityLabel={`编辑子分类${sub.name}`}
                  >
                    <View style={styles.subcategoryIcon}>
                      <CategoryIcon id={sub.icon ?? undefined} name={sub.name} size={48} />
                    </View>
                    <Text style={styles.subcategoryName} numberOfLines={1}>
                      {sub.name}
                    </Text>
                  </Pressable>
                ))}
                <Pressable
                  style={styles.subcategoryItem}
                  onPress={() =>
                    router.push({
                      pathname: '/categories/add',
                      params: { parentId: category.id, parentName: category.name, type: filter },
                    })
                  }
                  accessibilityRole="button"
                  accessibilityLabel={`给${category.name}添加子类`}
                >
                  <Image
                    source={require('../assets/images/ui/icon_add_custom.png')}
                    style={styles.subcategoryIcon}
                    accessible={false}
                  />
                  <Text style={styles.subcategoryName}>添加子类</Text>
                </Pressable>
              </View>
            )}
          </View>
        ))}
      </ScrollView>

      {/* Non-overlapping footer action — opens the full icon picker */}
      <View style={styles.actionFooter}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="添加自定义分类"
          style={({ pressed }) => [styles.addButton, pressed && styles.addButtonPressed]}
          onPress={() =>
            router.push({ pathname: '/categories/add', params: { type: filter } })
          }
        >
          <Text style={styles.addButtonText}>+ 添加自定义</Text>
        </Pressable>
      </View>

      {/* Edit Category Modal */}
      <Modal
        visible={showEditModal}
        animationType="slide"
        transparent
        onRequestClose={() => setShowEditModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Pressable onPress={() => setShowEditModal(false)}>
                <Text style={styles.modalCancel}>取消</Text>
              </Pressable>
              <Text style={styles.modalTitle}>编辑分类</Text>
              <Pressable onPress={onSaveCategory}>
                <Text style={styles.modalSave}>保存</Text>
              </Pressable>
            </View>

            <View style={styles.modalBody}>
              <View style={styles.field}>
                <Text style={styles.fieldLabel}>分类名称</Text>
                <TextInput
                  value={editCategoryName}
                  onChangeText={setEditCategoryName}
                  style={styles.input}
                  placeholderTextColor={TEXT_SECONDARY}
                  maxLength={6}
                />
              </View>

              <View style={styles.field}>
                <Text style={styles.fieldLabel}>用于</Text>
                <View style={styles.kindToggle}>
                  {([
                    ['expense', '支出'],
                    ['income', '收入'],
                    ['both', '两者'],
                  ] as const).map(([value, label]) => (
                    <Pressable
                      key={value}
                      accessibilityRole="button"
                      accessibilityState={{ selected: editCategoryKind === value }}
                      onPress={() => setEditCategoryKind(value)}
                      style={[
                        styles.kindButton,
                        editCategoryKind === value && styles.kindButtonActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.kindText,
                          editCategoryKind === value && styles.kindTextActive,
                        ]}
                      >
                        {label}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>

              <View style={styles.field}>
                <Text style={styles.fieldLabel}>颜色</Text>
                <CategoryColorPicker
                  value={editCategoryColor}
                  onChange={setEditCategoryColor}
                  sharedWith={sharedColor}
                />
              </View>

              <Pressable style={styles.deleteButton} onPress={onDeleteCategory}>
                <Text style={styles.deleteButtonText}>删除该分类</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Edit Subcategory Modal */}
      <Modal
        visible={showSubEditModal}
        animationType="slide"
        transparent
        onRequestClose={() => setShowSubEditModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Pressable onPress={() => setShowSubEditModal(false)}>
                <Text style={styles.modalCancel}>取消</Text>
              </Pressable>
              <Text style={styles.modalTitle}>编辑子分类</Text>
              <Pressable onPress={onSaveSubcategory}>
                <Text style={styles.modalSave}>保存</Text>
              </Pressable>
            </View>

            <View style={styles.modalBody}>
              <View style={styles.field}>
                <Text style={styles.fieldLabel}>子分类名称</Text>
                <TextInput
                  value={editSubcategoryName}
                  onChangeText={setEditSubcategoryName}
                  style={styles.input}
                  placeholderTextColor={TEXT_SECONDARY}
                  maxLength={20}
                />
              </View>

              <Pressable style={styles.deleteButton} onPress={onDeleteSubcategory}>
                <Text style={styles.deleteButtonText}>删除该子分类</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const baseStyles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  scrollContent: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  scrollBody: {
    paddingBottom: 8,
  },
  categorySection: {
    borderBottomWidth: 1,
    borderBottomColor: '#F5F5F5',
    backgroundColor: '#FFFFFF',
  },
  categoryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 16,
    paddingRight: 10,
    backgroundColor: '#FFFFFF',
  },
  expandControl: {
    flex: 1,
    minHeight: 72,
    flexDirection: 'row',
    alignItems: 'center',
  },
  expandControlPressed: {
    backgroundColor: '#F7F8F7',
  },
  expandIndicator: {
    width: 24,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'transparent',
  },
  categoryIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#F7F7F7',
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 8,
    marginRight: 12,
  },
  categoryName: {
    flex: 1,
    fontSize: 16,
    fontWeight: '500',
    color: TEXT_PRIMARY,
  },
  menuButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
  },
  menuButtonPressed: {
    backgroundColor: '#F1F4F2',
  },
  subcategoryItem: { width: 78, alignItems: 'center', paddingVertical: 8 },
  expandArt: { width: 24, height: 24 },
  // icon_three_dot is drawn light grey for dark badges; tint it to the secondary text grey here.
  menuDots: { width: 24, height: 24, tintColor: '#777777' },
  subcategoryList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 40,
    paddingTop: 4,
    paddingBottom: 12,
    backgroundColor: '#FFFFFF',
  },
  subcategoryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  subcategoryIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#F7F7F7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  subcategoryIndent: {
    width: 72,
  },
  subcategoryName: {
    marginTop: 6,
    fontSize: 13,
    color: TEXT_PRIMARY,
    textAlign: 'center',
  },
  addSubcategoryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  addSubInput: {
    flex: 1,
    fontSize: 14,
    color: TEXT_PRIMARY,
    padding: 0,
  },
  addSubcategoryButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionFooter: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#E5E5E5',
  },
  addButton: {
    width: '70%',
    minHeight: 48,
    alignSelf: 'center',
    backgroundColor: '#1A1A1A',
    borderRadius: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addButtonPressed: {
    opacity: 0.82,
  },
  addButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingBottom: 40,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
    backgroundColor: 'transparent',
  },
  modalCancel: {
    fontSize: 16,
    color: TEXT_SECONDARY,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '600',
    color: TEXT_PRIMARY,
  },
  modalSave: {
    fontSize: 16,
    color: PRIMARY_GREEN,
    fontWeight: '600',
  },
  modalBody: {
    padding: 20,
    backgroundColor: 'transparent',
  },
  field: {
    marginBottom: 24,
    backgroundColor: 'transparent',
  },
  fieldLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: TEXT_PRIMARY,
    marginBottom: 12,
  },
  input: {
    borderWidth: 1,
    borderColor: '#E5E5E5',
    borderRadius: 12,
    padding: 14,
    fontSize: 16,
    color: TEXT_PRIMARY,
  },
  deleteButton: {
    backgroundColor: EXPENSE_RED,
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  deleteButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  kindToggle: { flexDirection: 'row', backgroundColor: '#F1F3F2', padding: 3, borderRadius: 999 },
  kindButton: { flex: 1, alignItems: 'center', paddingVertical: 9, borderRadius: 999 },
  kindButtonActive: { backgroundColor: '#101A17' },
  kindText: { fontSize: 12, color: TEXT_SECONDARY },
  kindTextActive: { color: '#FFFFFF', fontWeight: '600' },
});
