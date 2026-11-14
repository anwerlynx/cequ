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
import { colors } from '../theme/colors';
import { Subject } from '../types/quiz';
import { AVAILABLE_ICONS, renderCourseIcon, autoMatchIcon } from '../services/iconService';
import { X, Check, Trash2 } from 'lucide-react-native';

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
    <Modal visible={visible} animationType="slide" transparent>
      <View style={styles.overlay}>
        <View style={styles.sheetContainer}>
          {/* Header */}
          <View style={styles.header}>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <X size={20} color={colors.textMuted} />
            </TouchableOpacity>
            <Text style={styles.title}>
              {courseToEdit ? 'تعديل بيانات المادة' : 'إضافة مادة دراسية جديدة'}
            </Text>
          </View>

          <ScrollView style={styles.scrollContent}>
            {/* Title */}
            <Text style={styles.label}>اسم المادة الدراسية:</Text>
            <TextInput
              style={styles.input}
              placeholder="مثال: الذكاء الاصطناعي، نظم التشغيل..."
              placeholderTextColor="#52525b"
              value={title}
              onChangeText={handleTitleChange}
              textAlign="right"
            />

            {/* Description */}
            <Text style={styles.label}>الوصف أو الكود (اختياري):</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              multiline
              placeholder="وصف مختصر لموضوعات المادة..."
              placeholderTextColor="#52525b"
              value={description}
              onChangeText={setDescription}
              textAlign="right"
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
                >
                  {selectedColor === c && <Check size={14} color="#ffffff" />}
                </TouchableOpacity>
              ))}
            </View>

            {/* Icon selection */}
            <Text style={styles.label}>الأيقونة:</Text>
            <View style={styles.iconGrid}>
              {AVAILABLE_ICONS.map(iconName => (
                <TouchableOpacity
                  key={iconName}
                  onPress={() => setSelectedIcon(iconName)}
                  style={[
                    styles.iconBox,
                    selectedIcon === iconName && {
                      borderColor: selectedColor,
                      backgroundColor: 'rgba(99, 102, 241, 0.15)',
                    },
                  ]}
                >
                  {renderCourseIcon(
                    iconName,
                    22,
                    selectedIcon === iconName ? selectedColor : colors.textMuted
                  )}
                </TouchableOpacity>
              ))}
            </View>

            {/* Actions */}
            <TouchableOpacity onPress={handleSave} style={[styles.saveBtn, { backgroundColor: selectedColor }]}>
              <Text style={styles.saveBtnText}>
                {courseToEdit ? 'حفظ التعديلات' : 'إنشاء المادة الدراسية'}
              </Text>
            </TouchableOpacity>

            {courseToEdit && onDelete && (
              <TouchableOpacity onPress={handleDelete} style={styles.deleteBtn}>
                <Trash2 size={16} color="#ef4444" />
                <Text style={styles.deleteBtnText}>حذف هذه المادة</Text>
              </TouchableOpacity>
            )}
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
    justifyContent: 'flex-end',
  },
  sheetContainer: {
    backgroundColor: colors.card,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    borderTopColor: colors.cardBorder,
    maxHeight: '85%',
    paddingBottom: 24,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.cardBorder,
  },
  closeBtn: {
    padding: 6,
    borderRadius: 8,
    backgroundColor: '#27272a',
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingVertical: 14,
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textMuted,
    textAlign: 'right',
    marginBottom: 6,
    marginTop: 10,
  },
  input: {
    backgroundColor: '#121215',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#27272a',
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: '#ffffff',
    fontSize: 14,
  },
  textArea: {
    height: 70,
    textAlignVertical: 'top',
  },
  colorRow: {
    flexDirection: 'row-reverse',
    gap: 10,
    marginVertical: 6,
    flexWrap: 'wrap',
  },
  colorCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  colorCircleActive: {
    borderWidth: 2,
    borderColor: '#ffffff',
  },
  iconGrid: {
    flexDirection: 'row-reverse',
    flexWrap: 'wrap',
    gap: 10,
    marginVertical: 8,
  },
  iconBox: {
    width: 44,
    height: 44,
    borderRadius: 10,
    backgroundColor: '#121215',
    borderWidth: 1,
    borderColor: '#27272a',
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtn: {
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 20,
  },
  saveBtnText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700',
  },
  deleteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.3)',
    backgroundColor: 'rgba(239, 68, 68, 0.08)',
    marginTop: 10,
    gap: 6,
  },
  deleteBtnText: {
    color: '#ef4444',
    fontSize: 13,
    fontWeight: '600',
  },
});
