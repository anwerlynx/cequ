import React, { useState } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Pressable,
} from 'react-native';
import { theme } from '../theme/theme';
import {
  AVAILABLE_ICON_DETAILS,
  renderCourseIcon,
} from '../services/iconService';
import { Search, X, Check } from 'lucide-react-native';

interface IconPickerModalProps {
  isOpen: boolean;
  currentIcon?: string;
  courseTitle?: string;
  onSelectIcon: (iconName: string) => void;
  onClose: () => void;
}

export function IconPickerModal({
  isOpen,
  currentIcon,
  courseTitle,
  onSelectIcon,
  onClose,
}: IconPickerModalProps) {
  const [search, setSearch] = useState('');

  if (!isOpen) return null;

  const filteredIcons = AVAILABLE_ICON_DETAILS.filter(item => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      item.name.toLowerCase().includes(q) ||
      item.label.toLowerCase().includes(q) ||
      item.labelAr.toLowerCase().includes(q)
    );
  });

  return (
    <Modal
      visible={isOpen}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.card} onPress={e => e.stopPropagation()}>
          {/* Header */}
          <View style={styles.header}>
            <TouchableOpacity
              onPress={onClose}
              style={styles.closeBtn}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <X size={16} color={theme.colors.textMuted} />
            </TouchableOpacity>

            <View style={styles.headerTitleWrap}>
              <Text style={styles.headerTitle}>اختر أيقونة المادة</Text>
              {courseTitle ? (
                <Text style={styles.courseTitle} numberOfLines={1}>
                  {courseTitle}
                </Text>
              ) : null}
            </View>
          </View>

          {/* Search bar */}
          <View style={styles.searchBar}>
            <TextInput
              style={styles.searchInput}
              placeholder="بحث عن أيقونة (مثال: Brain, Code, Cpu)..."
              placeholderTextColor={theme.colors.textDisabled}
              value={search}
              onChangeText={setSearch}
            />
            <Search size={14} color={theme.colors.textSubtle} />
          </View>

          {/* Icons Grid */}
          <ScrollView
            style={styles.scrollArea}
            contentContainerStyle={styles.gridContent}
            showsVerticalScrollIndicator={false}
          >
            {filteredIcons.map(item => {
              const isSelected = currentIcon === item.name;

              return (
                <TouchableOpacity
                  key={item.name}
                  onPress={() => {
                    onSelectIcon(item.name);
                    onClose();
                  }}
                  style={[
                    styles.iconBox,
                    isSelected && styles.iconBoxActive,
                  ]}
                  activeOpacity={0.7}
                >
                  <View style={styles.iconVisualWrap}>
                    {renderCourseIcon(
                      item.name,
                      22,
                      isSelected ? '#ffffff' : theme.colors.textSecondary
                    )}
                    {isSelected && (
                      <View style={styles.checkBadge}>
                        <Check size={10} color="#ffffff" />
                      </View>
                    )}
                  </View>
                  <Text
                    style={[
                      styles.iconName,
                      isSelected && styles.iconNameActive,
                    ]}
                    numberOfLines={1}
                  >
                    {item.name}
                  </Text>
                  <Text
                    style={[
                      styles.iconLabelAr,
                      isSelected && styles.iconLabelArActive,
                    ]}
                    numberOfLines={1}
                  >
                    {item.labelAr}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {/* Footer */}
          <View style={styles.footer}>
            <TouchableOpacity
              onPress={onClose}
              style={styles.cancelBtn}
              activeOpacity={0.7}
            >
              <Text style={styles.cancelBtnText}>إلغاء</Text>
            </TouchableOpacity>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: theme.spacing.screenPx,
  },
  card: {
    width: '100%',
    maxWidth: 440,
    maxHeight: '85%',
    backgroundColor: theme.colors.card,
    borderRadius: theme.radii.xxl,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: 16,
    gap: 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  headerTitleWrap: {
    flex: 1,
    alignItems: 'flex-end',
  },
  headerTitle: {
    fontSize: theme.fontSize.base,
    fontWeight: '700',
    color: theme.colors.textPrimary,
    textAlign: 'auto',
  },
  courseTitle: {
    fontSize: theme.fontSize.xxs,
    color: theme.colors.textSubtle,
    marginTop: 2,
    textAlign: 'auto',
  },
  closeBtn: {
    padding: 6,
    borderRadius: theme.radii.sm,
    backgroundColor: theme.colors.cardElevated,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.cardElevated,
    borderRadius: theme.radii.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    paddingHorizontal: 10,
    height: 40,
  },
  searchInput: {
    flex: 1,
    fontSize: theme.fontSize.xs,
    color: theme.colors.textPrimary,
    paddingHorizontal: 6,
    textAlign: 'auto',
    writingDirection: 'rtl',
  },
  scrollArea: {
    maxHeight: 340,
  },
  gridContent: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  iconBox: {
    width: '23%',
    paddingVertical: 10,
    paddingHorizontal: 4,
    borderRadius: theme.radii.xl,
    backgroundColor: theme.colors.cardElevated,
    borderWidth: 1,
    borderColor: theme.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBoxActive: {
    borderColor: theme.colors.primary,
    backgroundColor: 'rgba(0, 188, 255, 0.15)',
  },
  iconVisualWrap: {
    position: 'relative',
    marginBottom: 4,
  },
  checkBadge: {
    position: 'absolute',
    top: -4,
    end: -8,
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: theme.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconName: {
    fontSize: 10,
    fontWeight: '700',
    color: theme.colors.textSecondary,
    textAlign: 'center',
  },
  iconNameActive: {
    color: '#ffffff',
  },
  iconLabelAr: {
    fontSize: 9,
    color: theme.colors.textSubtle,
    marginTop: 1,
    textAlign: 'center',
  },
  iconLabelArActive: {
    color: theme.colors.primary,
  },
  footer: {
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
    alignItems: 'flex-start',
  },
  cancelBtn: {
    paddingHorizontal: 16,
    height: 36,
    borderRadius: theme.radii.md,
    backgroundColor: theme.colors.cardElevated,
    borderWidth: 1,
    borderColor: theme.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtnText: {
    fontSize: theme.fontSize.xs,
    fontWeight: '600',
    color: theme.colors.textSecondary,
  },
});
