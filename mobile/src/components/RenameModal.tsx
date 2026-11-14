import React, { useState, useEffect } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Pressable,
} from 'react-native';
import { theme } from '../theme/theme';
import { Edit3, X, Check } from 'lucide-react-native';

interface RenameModalProps {
  isOpen: boolean;
  initialTitle: string;
  itemType: 'course' | 'lecture';
  onSave: (newTitle: string) => void;
  onClose: () => void;
}

export function RenameModal({
  isOpen,
  initialTitle,
  itemType,
  onSave,
  onClose,
}: RenameModalProps) {
  const [title, setTitle] = useState(initialTitle);

  useEffect(() => {
    setTitle(initialTitle);
  }, [initialTitle, isOpen]);

  if (!isOpen) return null;

  const handleSave = () => {
    if (!title.trim()) return;
    onSave(title.trim());
    onClose();
  };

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
              <View style={styles.iconCircle}>
                <Edit3 size={16} color={theme.colors.primary} />
              </View>
              <Text style={styles.headerTitle}>
                {itemType === 'course' ? 'إعادة تسمية المادة' : 'إعادة تسمية المحاضرة'}
              </Text>
            </View>
          </View>

          {/* Input field */}
          <View style={styles.body}>
            <Text style={styles.label}>العنوان الجديد:</Text>
            <TextInput
              style={styles.input}
              value={title}
              onChangeText={setTitle}
              autoFocus
              selectTextOnFocus
              placeholder={itemType === 'course' ? 'اسم المادة...' : 'عنوان المحاضرة...'}
              placeholderTextColor={theme.colors.textDisabled}
            />
          </View>

          {/* Footer Actions */}
          <View style={styles.footer}>
            <TouchableOpacity
              onPress={onClose}
              style={styles.cancelBtn}
              activeOpacity={0.7}
            >
              <Text style={styles.cancelBtnText}>إلغاء</Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={handleSave}
              disabled={!title.trim()}
              style={[styles.saveBtn, !title.trim() && styles.btnDisabled]}
              activeOpacity={0.8}
            >
              <Check size={16} color="#ffffff" />
              <Text style={styles.saveBtnText}>حفظ التعديل</Text>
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
    maxWidth: 420,
    backgroundColor: theme.colors.card,
    borderRadius: theme.radii.xxl,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: 20,
    gap: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconCircle: {
    width: 32,
    height: 32,
    borderRadius: theme.radii.md,
    backgroundColor: 'rgba(0, 188, 255, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: theme.fontSize.base,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  closeBtn: {
    padding: 6,
    borderRadius: theme.radii.sm,
    backgroundColor: theme.colors.cardElevated,
  },
  body: {
    gap: 8,
  },
  label: {
    fontSize: theme.fontSize.xs,
    fontWeight: '600',
    color: theme.colors.textSecondary,
    textAlign: 'auto',
  },
  input: {
    backgroundColor: theme.colors.cardElevated,
    borderRadius: theme.radii.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    height: theme.spacing.inputHeight,
    paddingHorizontal: 12,
    color: theme.colors.textPrimary,
    fontSize: theme.fontSize.sm,
    textAlign: 'auto',
    writingDirection: 'rtl',
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingTop: 8,
  },
  cancelBtn: {
    flex: 1,
    height: theme.spacing.btnHeight,
    borderRadius: theme.radii.lg,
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
  saveBtn: {
    flex: 2,
    height: theme.spacing.btnHeight,
    borderRadius: theme.radii.lg,
    backgroundColor: theme.colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: 'rgba(0, 188, 255, 0.3)',
  },
  btnDisabled: {
    opacity: 0.5,
  },
  saveBtnText: {
    fontSize: theme.fontSize.xs,
    fontWeight: '700',
    color: '#ffffff',
  },
});
