import React, { useState, useEffect } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Alert,
} from 'react-native';
import { theme } from '../theme/theme';
import { Subject } from '../types/quiz';
import { renderCourseIcon, autoMatchIcon } from '../services/iconService';
import { X, Check } from 'lucide-react-native';

const PRESET_COLORS = [
  '#4F46E5', // Indigo
  '#0D9488', // Teal
  '#D97706', // Amber
  '#DC2626', // Red
  '#7C3AED', // Violet
  '#059669', // Emerald
  '#2563EB', // Blue
  '#DB2777', // Pink
];

interface CourseModalProps {
  visible: boolean;
  onClose: () => void;
  courseToEdit?: Subject | null;
  onSave: (course: Subject) => void;
  onDelete?: (courseId: string) => void;
}

export function CourseModal({
  visible,
  onClose,
  courseToEdit,
  onSave,
  onDelete,
}: CourseModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [selectedColor, setSelectedColor] = useState(PRESET_COLORS[0]);
  const [selectedIcon, setSelectedIcon] = useState<string>('Brain');

  useEffect(() => {
    if (courseToEdit) {
      setTitle(courseToEdit.title);
      setDescription(courseToEdit.description || '');
      setSelectedColor(courseToEdit.color || PRESET_COLORS[0]);
      setSelectedIcon(courseToEdit.icon || 'Brain');
    } else {
      setTitle('');
      setDescription('');
      setSelectedColor(PRESET_COLORS[0]);
      setSelectedIcon('BookOpen');
    }
  }, [courseToEdit, visible]);

  const handleTitleChange = (val: string) => {
    setTitle(val);
    if (!courseToEdit) {
      setSelectedIcon(autoMatchIcon(val));
    }
  };

  const handleSave = () => {
    if (!title.trim()) {
      Alert.alert('تنبيه', 'يرجى كتابة اسم المادة أولاً');
      return;
    }

    const saved: Subject = {
      id: courseToEdit ? courseToEdit.id : `subj-${Date.now()}`,
      title: title.trim(),
      description: description.trim(),
      color: selectedColor,
      icon: selectedIcon,
      createdAt: courseToEdit ? courseToEdit.createdAt : Date.now(),
      updatedAt: Date.now(),
    };

    onSave(saved);
    onClose();
  };

  const handleDelete = () => {
    if (!courseToEdit || !onDelete) return;
    Alert.alert(
      'تأكيد الحذف',
      `هل أنت متأكد من رغبتك في حذف مادة "${courseToEdit.title}" وجميع محاضراتها؟`,
      [
        { text: 'إلغاء', style: 'cancel' },
        {
          text: 'حذف',
          style: 'destructive',
          onPress: () => {
            onDelete(courseToEdit.id);
            onClose();
          },
        },
      ]
    );
  };

  return (
    <Modal
      visible={visible}
      animationType="fade"
      transparent
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.sheetContainer}>
          {/* Header */}
          <View style={styles.header}>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn} activeOpacity={0.7}>
              <X size={18} color={theme.colors.textMuted} />
            </TouchableOpacity>
            <Text style={styles.title}>
              {courseToEdit ? 'تعديل بيانات المادة' : 'إضافة مادة دراسية جديدة'}
            </Text>
          </View>

          <ScrollView style={styles.scrollContent} showsVerticalScrollIndicator={false}>
            {/* Title */}
            <Text style={styles.label}>اسم المادة الدراسية:</Text>
            <TextInput
              style={styles.input}
              placeholder="مثال: الذكاء الاصطناعي، نظم التشغيل..."
              placeholderTextColor={theme.colors.textDisabled}
              value={title}
              onChangeText={handleTitleChange}
            />

            {/* Description */}
            <Text style={styles.label}>الوصف أو الكود (اختياري):</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              multiline
              placeholder="وصف مختصر لموضوعات المادة..."
              placeholderTextColor={theme.colors.textDisabled}
              value={description}
              onChangeText={setDescription}
            />

            {/* Color selection */}
            <Text style={styles.label}>لون التمييز:</Text>
            <View style={styles.colorRow}>
              {PRESET_COLORS.map(c => (
                <TouchableOpacity
                  key={c}
                  onPress={() => setSelectedColor(c)}
                  style={[
                    styles.colorCircle,
                    { backgroundColor: c },
                    selectedColor === c && styles.colorCircleActive,
                  ]}
                  activeOpacity={0.8}
                >
                  {selectedColor === c && <Check size={14} color="#ffffff" />}
                </TouchableOpacity>
              ))}
            </View>

            {/* Icon Preview */}
            <Text style={styles.label}>أيقونة المادة (تُعيّن تلقائياً حسب الاسم):</Text>
            <View style={styles.iconPreviewRow}>
              <View style={[styles.iconBox, { backgroundColor: `${selectedColor}22` }]}>
                {renderCourseIcon(selectedIcon, 24, selectedColor)}
              </View>
              <Text style={styles.iconNameText}>{selectedIcon}</Text>
            </View>

            {/* Actions */}
            <View style={styles.actionButtons}>
              <TouchableOpacity
                onPress={handleSave}
                style={styles.saveBtn}
                activeOpacity={0.85}
              >
                <Text style={styles.saveBtnText}>
                  {courseToEdit ? 'حفظ التعديلات' : 'إضافة المادة الآن'}
                </Text>
              </TouchableOpacity>

              {courseToEdit && onDelete && (
                <TouchableOpacity
                  onPress={handleDelete}
                  style={styles.deleteBtn}
                  activeOpacity={0.85}
                >
                  <Text style={styles.deleteBtnText}>حذف المادة</Text>
                </TouchableOpacity>
              )}
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    justifyContent: 'center',
    padding: theme.spacing.screenPx,
  },
  sheetContainer: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.radii.xxl,
    borderWidth: 1,
    borderColor: theme.colors.border,
    maxHeight: '85%',
    maxWidth: 440,
    width: '100%',
    alignSelf: 'center',
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: theme.spacing.cardPadding,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: theme.radii.sm,
    backgroundColor: theme.colors.cardElevated,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  title: {
    fontSize: theme.fontSize.base,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  scrollContent: {
    padding: theme.spacing.cardPadding,
  },
  label: {
    fontSize: theme.fontSize.xs,
    fontWeight: '600',
    color: theme.colors.textSecondary,
    marginBottom: 6,
    marginTop: 10,
    textAlign: 'auto',
  },
  input: {
    backgroundColor: theme.colors.cardElevated,
    borderRadius: theme.radii.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    color: theme.colors.textPrimary,
    paddingHorizontal: 12,
    height: theme.spacing.inputHeight,
    fontSize: theme.fontSize.sm,
    textAlign: 'auto',
    writingDirection: 'rtl',
  },
  textArea: {
    height: 70,
    paddingTop: 10,
    textAlignVertical: 'top',
    textAlign: 'auto',
    writingDirection: 'rtl',
  },
  colorRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginVertical: 4,
  },
  colorCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  colorCircleActive: {
    borderWidth: 2,
    borderColor: '#ffffff',
  },
  iconPreviewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: theme.colors.cardElevated,
    borderRadius: theme.radii.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: 10,
    marginTop: 4,
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: theme.radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconNameText: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textSecondary,
    fontWeight: '600',
  },
  actionButtons: {
    gap: 10,
    marginTop: 20,
    marginBottom: 10,
  },
  saveBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.primary,
    height: theme.spacing.btnHeight,
    borderRadius: theme.radii.lg,
    borderWidth: 1,
    borderColor: 'rgba(0, 188, 255, 0.3)',
  },
  saveBtnText: {
    color: '#ffffff',
    fontSize: theme.fontSize.sm,
    fontWeight: '700',
  },
  deleteBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.errorBg,
    height: theme.spacing.btnHeight,
    borderRadius: theme.radii.lg,
    borderWidth: 1,
    borderColor: theme.colors.errorBorder,
  },
  deleteBtnText: {
    color: '#fda4af',
    fontSize: theme.fontSize.xs,
    fontWeight: '700',
  },
});
