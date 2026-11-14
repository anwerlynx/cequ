import React from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Pressable,
} from 'react-native';
import { theme } from '../theme/theme';
import {
  Edit3,
  Palette,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react-native';

interface ItemContextMenuModalProps {
  isOpen: boolean;
  title: string;
  subtitle?: string;
  itemType: 'course' | 'lecture';
  onClose: () => void;
  onRename: () => void;
  onChangeIcon?: () => void;
  onAutoMatchIcon?: () => void;
  onDelete: () => void;
}

export function ItemContextMenuModal({
  isOpen,
  title,
  subtitle,
  itemType,
  onClose,
  onRename,
  onChangeIcon,
  onAutoMatchIcon,
  onDelete,
}: ItemContextMenuModalProps) {
  if (!isOpen) return null;

  return (
    <Modal
      visible={isOpen}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.sheet} onPress={e => e.stopPropagation()}>
          {/* Sheet Header */}
          <View style={styles.header}>
            <TouchableOpacity
              onPress={onClose}
              style={styles.closeBtn}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <X size={18} color={theme.colors.textMuted} />
            </TouchableOpacity>

            <View style={styles.titleWrap}>
              <Text style={styles.subtitle}>
                {subtitle || (itemType === 'course' ? 'خيارات المادة الدراسية' : 'خيارات المحاضرة')}
              </Text>
              <Text style={styles.title} numberOfLines={1}>
                {title}
              </Text>
            </View>
          </View>

          {/* Action List */}
          <View style={styles.actionsList}>
            {/* 1. Rename */}
            <TouchableOpacity
              onPress={() => {
                onClose();
                onRename();
              }}
              style={styles.actionItem}
              activeOpacity={0.7}
            >
              <View style={[styles.actionIconBox, { backgroundColor: 'rgba(0, 188, 255, 0.12)' }]}>
                <Edit3 size={18} color={theme.colors.primary} />
              </View>
              <View style={styles.actionTextWrap}>
                <Text style={styles.actionLabel}>إعادة التسمية</Text>
                <Text style={styles.actionDesc}>
                  {itemType === 'course' ? 'تعديل اسم المادة الدراسية' : 'تعديل عنوان المحاضرة'}
                </Text>
              </View>
            </TouchableOpacity>

            {/* 2. Change Icon (for courses) */}
            {onChangeIcon && (
              <TouchableOpacity
                onPress={() => {
                  onClose();
                  onChangeIcon();
                }}
                style={styles.actionItem}
                activeOpacity={0.7}
              >
                <View style={[styles.actionIconBox, { backgroundColor: 'rgba(168, 85, 247, 0.12)' }]}>
                  <Palette size={18} color="#a855f7" />
                </View>
                <View style={styles.actionTextWrap}>
                  <Text style={styles.actionLabel}>تغيير الأيقونة</Text>
                  <Text style={styles.actionDesc}>اختيار أيقونة من شبكة الرموز المتاحة</Text>
                </View>
              </TouchableOpacity>
            )}

            {/* 3. Auto-Match Icon (for courses) */}
            {onAutoMatchIcon && (
              <TouchableOpacity
                onPress={() => {
                  onClose();
                  onAutoMatchIcon();
                }}
                style={styles.actionItem}
                activeOpacity={0.7}
              >
                <View style={[styles.actionIconBox, { backgroundColor: 'rgba(245, 158, 11, 0.12)' }]}>
                  <Sparkles size={18} color="#f59e0b" />
                </View>
                <View style={styles.actionTextWrap}>
                  <Text style={styles.actionLabel}>أيقونة ذكية تلقائية</Text>
                  <Text style={styles.actionDesc}>مطابقة الأيقونة تلقائياً بناءً على اسم المادة</Text>
                </View>
              </TouchableOpacity>
            )}

            <View style={styles.divider} />

            {/* 4. Delete */}
            <TouchableOpacity
              onPress={() => {
                onClose();
                onDelete();
              }}
              style={[styles.actionItem, styles.actionItemDanger]}
              activeOpacity={0.7}
            >
              <View style={[styles.actionIconBox, styles.actionIconBoxDanger]}>
                <Trash2 size={18} color="#f43f5e" />
              </View>
              <View style={styles.actionTextWrap}>
                <Text style={[styles.actionLabel, styles.actionLabelDanger]}>
                  {itemType === 'course' ? 'حذف المادة' : 'حذف المحاضرة'}
                </Text>
                <Text style={styles.actionDesc}>
                  {itemType === 'course'
                    ? 'حذف المادة وجميع المحاضرات والاختبارات التابعة لها'
                    : 'حذف المحاضرة والاختبار وسجل المحاولات'}
                </Text>
              </View>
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
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: theme.colors.card,
    borderTopLeftRadius: theme.radii.xxl,
    borderTopRightRadius: theme.radii.xxl,
    borderWidth: 1,
    borderBottomWidth: 0,
    borderColor: theme.colors.border,
    paddingHorizontal: theme.spacing.screenPx,
    paddingTop: 16,
    paddingBottom: 32,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
    marginBottom: 8,
  },
  titleWrap: {
    flex: 1,
    alignItems: 'flex-end',
  },
  subtitle: {
    fontSize: theme.fontSize.xxs,
    color: theme.colors.textSubtle,
    fontWeight: '600',
    marginBottom: 2,
    textAlign: 'auto',
  },
  title: {
    fontSize: theme.fontSize.base,
    fontWeight: '700',
    color: theme.colors.textPrimary,
    textAlign: 'auto',
  },
  closeBtn: {
    padding: 6,
    borderRadius: theme.radii.md,
    backgroundColor: theme.colors.cardElevated,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  actionsList: {
    gap: 6,
    marginTop: 6,
  },
  actionItem: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    padding: 12,
    borderRadius: theme.radii.xl,
    backgroundColor: theme.colors.cardElevated,
    borderWidth: 1,
    borderColor: theme.colors.border,
    gap: 12,
  },
  actionItemDanger: {
    borderColor: 'rgba(244, 63, 94, 0.3)',
    backgroundColor: 'rgba(244, 63, 94, 0.05)',
  },
  actionIconBox: {
    width: 38,
    height: 38,
    borderRadius: theme.radii.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionIconBoxDanger: {
    backgroundColor: 'rgba(244, 63, 94, 0.15)',
  },
  actionTextWrap: {
    flex: 1,
    alignItems: 'flex-end',
  },
  actionLabel: {
    fontSize: theme.fontSize.sm,
    fontWeight: '700',
    color: theme.colors.textPrimary,
    textAlign: 'auto',
  },
  actionLabelDanger: {
    color: '#f43f5e',
  },
  actionDesc: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textMuted,
    marginTop: 2,
    textAlign: 'auto',
  },
  divider: {
    height: 1,
    backgroundColor: theme.colors.border,
    marginVertical: 4,
  },
});
