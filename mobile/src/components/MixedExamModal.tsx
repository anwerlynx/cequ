import React, { useState, useEffect, useMemo } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  TextInput,
  StyleSheet,
  Alert,
} from 'react-native';
import { theme } from '../theme/theme';
import { useLanguage } from '../theme/localization';
import { Subject, Quiz, Question } from '../types/quiz';
import { getLocalLectures, getLocalAttempts, saveLectureLocalAndSync } from '../services/storage';
import {
  Layers,
  CheckSquare,
  Square,
  Play,
  Clock,
  X,
  Sliders,
  Sparkles,
} from 'lucide-react-native';

interface MixedExamModalProps {
  visible: boolean;
  onClose: () => void;
  courses: Subject[];
  initialCourseId?: string;
  onStartMixedQuiz: (mixedQuiz: Quiz, timeLimitMinutes?: number) => void;
}

export function MixedExamModal({
  visible,
  onClose,
  courses,
  initialCourseId,
  onStartMixedQuiz,
}: MixedExamModalProps) {
  const { t, isRTL } = useLanguage();
  const [selectedCourseId, setSelectedCourseId] = useState<string>(
    initialCourseId || courses[0]?.id || 'all'
  );
  const [allLectures, setAllLectures] = useState<Quiz[]>([]);
  const [selectedLectureIds, setSelectedLectureIds] = useState<string[]>([]);
  const [targetQuestionCount, setTargetQuestionCount] = useState<number>(15);
  const [distributionMode, setDistributionMode] = useState<'balanced' | 'random'>('balanced');
  const [prioritizeMissed, setPrioritizeMissed] = useState<boolean>(true);
  const [saveAsPermanent, setSaveAsPermanent] = useState<boolean>(false);
  const [customTitle, setCustomTitle] = useState<string>('');
  const [timerMode, setTimerMode] = useState<'untimed' | '10' | '20' | '30' | 'custom'>('20');
  const [customMinutes, setCustomMinutes] = useState<string>('25');

  // Load lectures from local storage
  useEffect(() => {
    if (visible) {
      getLocalLectures().then(list => {
        setAllLectures(list);
        const matching = selectedCourseId === 'all'
          ? list
          : list.filter(l => l.subjectId === selectedCourseId);
        setSelectedLectureIds(matching.map(l => l.id));
      });
    }
  }, [visible, selectedCourseId]);

  const availableLectures = useMemo(() => {
    if (selectedCourseId === 'all') return allLectures;
    return allLectures.filter(l => l.subjectId === selectedCourseId);
  }, [allLectures, selectedCourseId]);

  const selectedLectures = useMemo(() => {
    return availableLectures.filter(l => selectedLectureIds.includes(l.id));
  }, [availableLectures, selectedLectureIds]);

  const totalPoolQuestions = useMemo(() => {
    return selectedLectures.reduce((sum, l) => sum + (l.questions?.length || 0), 0);
  }, [selectedLectures]);

  const handleToggleLecture = (id: string) => {
    setSelectedLectureIds(prev =>
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    );
  };

  const handleSelectAll = () => {
    setSelectedLectureIds(availableLectures.map(l => l.id));
  };

  const handleDeselectAll = () => {
    setSelectedLectureIds([]);
  };

  const handleStart = async () => {
    if (selectedLectures.length === 0 || totalPoolQuestions === 0) {
      Alert.alert(t('تنبيه', 'Notice'), t('يرجى تحديد محاضرة واحدة على الأقل تحتوي على أسئلة.', 'Please select at least one lecture containing questions.'));
      return;
    }

    const countToPick = Math.min(targetQuestionCount, totalPoolQuestions);
    let chosenQuestions: Question[] = [];

    if (distributionMode === 'balanced') {
      const perLectureQuota = Math.max(1, Math.ceil(countToPick / selectedLectures.length));
      const pool: Question[] = [];

      selectedLectures.forEach(lec => {
        const questionsCopy = [...(lec.questions || [])].sort(() => Math.random() - 0.5);
        pool.push(...questionsCopy.slice(0, perLectureQuota));
      });

      chosenQuestions = pool.sort(() => Math.random() - 0.5).slice(0, countToPick);
    } else {
      // Pure random
      const allPool = selectedLectures.flatMap(l => l.questions || []).sort(() => Math.random() - 0.5);
      chosenQuestions = allPool.slice(0, countToPick);
    }

    // Intertwine
    chosenQuestions = chosenQuestions.sort(() => Math.random() - 0.5);

    const defaultTitle = isRTL
      ? `امتحان مجمع: ${selectedLectures.map(l => l.title).slice(0, 2).join(' + ')}${selectedLectures.length > 2 ? ` (+${selectedLectures.length - 2})` : ''}`
      : `Mixed Exam: ${selectedLectures.map(l => l.title).slice(0, 2).join(' + ')}`;

    const examTitle = customTitle.trim() || defaultTitle;
    const parentCourseId = selectedCourseId !== 'all' ? selectedCourseId : (selectedLectures[0]?.subjectId || 'mixed');

    let finalQuiz: Quiz = {
      id: `mixed-${Date.now().toString(36)}`,
      subjectId: parentCourseId,
      title: examTitle,
      lecture_summary: isRTL
        ? `امتحان مجمع تم توليده بناءً على ${selectedLectures.length} محاضرات مختلفة بإجمالي ${chosenQuestions.length} سؤال.`
        : `Mixed exam compiled from ${selectedLectures.length} lectures with ${chosenQuestions.length} questions.`,
      questions: chosenQuestions,
      difficulty: 'medium',
      language: isRTL ? 'ar' : 'en',
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    if (saveAsPermanent) {
      await saveLectureLocalAndSync(finalQuiz);
    }

    let effectiveTimeLimit: number | undefined = undefined;
    if (timerMode === '10') effectiveTimeLimit = 10;
    else if (timerMode === '20') effectiveTimeLimit = 20;
    else if (timerMode === '30') effectiveTimeLimit = 30;
    else if (timerMode === 'custom') {
      const parsed = parseInt(customMinutes, 10);
      effectiveTimeLimit = parsed > 0 && parsed <= 300 ? parsed : 20;
    }

    onStartMixedQuiz(finalQuiz, effectiveTimeLimit);
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.modalCard}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerTitleWrap}>
              <View style={styles.iconBox}>
                <Layers size={18} color="#a855f7" />
              </View>
              <View>
                <Text style={styles.title}>{t('توليد امتحان مجمع (Mix)', 'Generate Mixed Exam')}</Text>
                <Text style={styles.subtitle}>
                  {t('اخلط أسئلة المحاضرات في امتحان تجريبي شامل', 'Combine questions across multiple lectures')}
                </Text>
              </View>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn} activeOpacity={0.7}>
              <X size={18} color={theme.colors.textMuted} />
            </TouchableOpacity>
          </View>

          {/* Body */}
          <ScrollView style={styles.scrollBody} contentContainerStyle={styles.scrollContent}>
            {/* Course Filter */}
            {courses.length > 1 && (
              <View style={styles.fieldSection}>
                <Text style={styles.fieldLabel}>{t('المادة الدراسية:', 'Course:')}</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipsRow}>
                  <TouchableOpacity
                    onPress={() => setSelectedCourseId('all')}
                    style={[styles.chip, selectedCourseId === 'all' && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, selectedCourseId === 'all' && styles.chipTextActive]}>
                      {t('جميع المواد', 'All Courses')}
                    </Text>
                  </TouchableOpacity>
                  {courses.map(c => (
                    <TouchableOpacity
                      key={c.id}
                      onPress={() => setSelectedCourseId(c.id)}
                      style={[styles.chip, selectedCourseId === c.id && styles.chipActive]}
                    >
                      <Text style={[styles.chipText, selectedCourseId === c.id && styles.chipTextActive]}>
                        {c.title}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            )}

            {/* Lecture Selection Checklist */}
            <View style={styles.fieldSection}>
              <View style={styles.checklistHeader}>
                <Text style={styles.fieldLabel}>{t('حدد المحاضرات:', 'Select Lectures:')}</Text>
                <View style={styles.actionsInline}>
                  <TouchableOpacity onPress={handleSelectAll}>
                    <Text style={styles.actionLink}>{t('الكل', 'All')}</Text>
                  </TouchableOpacity>
                  <Text style={styles.dot}>•</Text>
                  <TouchableOpacity onPress={handleDeselectAll}>
                    <Text style={styles.actionLinkMuted}>{t('إلغاء', 'None')}</Text>
                  </TouchableOpacity>
                </View>
              </View>

              <View style={styles.checklistCard}>
                {availableLectures.length === 0 ? (
                  <Text style={styles.emptyText}>{t('لا توجد محاضرات في هذه المادة بعد', 'No lectures found in this course.')}</Text>
                ) : (
                  availableLectures.map(lec => {
                    const isSelected = selectedLectureIds.includes(lec.id);
                    return (
                      <TouchableOpacity
                        key={lec.id}
                        onPress={() => handleToggleLecture(lec.id)}
                        style={[styles.checklistItem, isSelected && styles.checklistItemActive]}
                        activeOpacity={0.7}
                      >
                        <View style={styles.checkRow}>
                          {isSelected ? (
                            <CheckSquare size={16} color={theme.colors.primary} />
                          ) : (
                            <Square size={16} color={theme.colors.textDisabled} />
                          )}
                          <Text style={styles.checklistTitle} numberOfLines={1}>
                            {lec.title}
                          </Text>
                        </View>
                        <Text style={styles.qCountBadge}>{lec.questions?.length || 0} Q</Text>
                      </TouchableOpacity>
                    );
                  })
                )}
              </View>
            </View>

            {/* Question Count Chips */}
            <View style={styles.fieldSection}>
              <View style={styles.checklistHeader}>
                <Text style={styles.fieldLabel}>{t('عدد الأسئلة:', 'Question Count:')}</Text>
                <Text style={styles.countIndicator}>
                  {Math.min(targetQuestionCount, totalPoolQuestions)} / {totalPoolQuestions}
                </Text>
              </View>
              <View style={styles.wrapChips}>
                {[5, 10, 15, 20, 30].map(cnt => {
                  if (cnt > totalPoolQuestions && cnt !== 5) return null;
                  const isActive = targetQuestionCount === cnt;
                  return (
                    <TouchableOpacity
                      key={cnt}
                      onPress={() => setTargetQuestionCount(cnt)}
                      style={[styles.chip, isActive && styles.chipActive]}
                    >
                      <Text style={[styles.chipText, isActive && styles.chipTextActive]}>
                        {cnt} {t('سؤال', 'Q')}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
                <TouchableOpacity
                  onPress={() => setTargetQuestionCount(totalPoolQuestions)}
                  style={[styles.chip, targetQuestionCount === totalPoolQuestions && styles.chipActive]}
                >
                  <Text style={[styles.chipText, targetQuestionCount === totalPoolQuestions && styles.chipTextActive]}>
                    {t('الكل', 'All')} ({totalPoolQuestions})
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Distribution Strategy */}
            <View style={styles.fieldSection}>
              <Text style={styles.fieldLabel}>{t('طريقة التوزيع:', 'Distribution:')}</Text>
              <View style={styles.distRow}>
                <TouchableOpacity
                  onPress={() => setDistributionMode('balanced')}
                  style={[styles.distCard, distributionMode === 'balanced' && styles.distCardActive]}
                >
                  <Sliders size={14} color={distributionMode === 'balanced' ? theme.colors.primary : theme.colors.textMuted} />
                  <Text style={[styles.distTitle, distributionMode === 'balanced' && styles.distTitleActive]}>
                    {t('متوازن عادل', 'Balanced')}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => setDistributionMode('random')}
                  style={[styles.distCard, distributionMode === 'random' && styles.distCardActive]}
                >
                  <Sparkles size={14} color={distributionMode === 'random' ? '#a855f7' : theme.colors.textMuted} />
                  <Text style={[styles.distTitle, distributionMode === 'random' && styles.distTitleActive]}>
                    {t('عشوائي كلي', 'Random')}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Exam Timer & Pressure Mode */}
            <View style={styles.fieldSection}>
              <View style={styles.checklistHeader}>
                <View style={styles.timerTitleRow}>
                  <Clock size={14} color={theme.colors.primary} />
                  <Text style={styles.fieldLabel}>{t('مؤقت الامتحان ومحاكاة الضغط:', 'Exam Timer & Pressure:')}</Text>
                </View>
                <Text style={styles.timerValuePill}>
                  {timerMode === 'untimed' ? '∞' : `${timerMode === 'custom' ? customMinutes : timerMode}m`}
                </Text>
              </View>

              <View style={styles.wrapChips}>
                {[
                  { key: 'untimed', label: '∞' },
                  { key: '10', label: '10m' },
                  { key: '20', label: '20m' },
                  { key: '30', label: '30m' },
                  { key: 'custom', label: t('مخصص ⏱️', 'Custom ⏱️') },
                ].map(item => {
                  const isActive = timerMode === item.key;
                  return (
                    <TouchableOpacity
                      key={item.key}
                      onPress={() => setTimerMode(item.key as any)}
                      style={[styles.chip, isActive && styles.chipActive]}
                    >
                      <Text style={[styles.chipText, isActive && styles.chipTextActive]}>
                        {item.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {timerMode === 'custom' && (
                <View style={styles.customInputRow}>
                  <Text style={styles.customLabel}>{t('المدة بالدقائق:', 'Minutes:')}</Text>
                  <TextInput
                    style={styles.customInput}
                    keyboardType="numeric"
                    value={customMinutes}
                    onChangeText={setCustomMinutes}
                    maxLength={3}
                  />
                  <Text style={styles.customLabel}>{t('دقيقة', 'min')}</Text>
                </View>
              )}
            </View>
          </ScrollView>

          {/* Footer */}
          <View style={styles.footer}>
            <TouchableOpacity onPress={onClose} style={styles.cancelBtn} activeOpacity={0.7}>
              <Text style={styles.cancelText}>{t('إلغاء', 'Cancel')}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={handleStart}
              disabled={selectedLectures.length === 0 || totalPoolQuestions === 0}
              style={[
                styles.startBtn,
                (selectedLectures.length === 0 || totalPoolQuestions === 0) && styles.btnDisabled,
              ]}
              activeOpacity={0.8}
            >
              <Play size={14} color="#ffffff" fill="#ffffff" />
              <Text style={styles.startBtnText}>{t('بدء الامتحان المجمع', 'Start Mixed Exam')}</Text>
            </TouchableOpacity>
          </View>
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
    padding: 16,
  },
  modalCard: {
    backgroundColor: theme.colors.card,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: theme.colors.border,
    maxHeight: '90%',
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
    backgroundColor: theme.colors.cardElevated,
  },
  headerTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  iconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: 'rgba(168, 85, 247, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 15,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  subtitle: {
    fontSize: 11,
    color: theme.colors.textMuted,
    marginTop: 2,
  },
  closeBtn: {
    padding: 6,
  },
  scrollBody: {
    padding: 16,
  },
  scrollContent: {
    paddingBottom: 20,
    gap: 16,
  },
  fieldSection: {
    gap: 8,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: theme.colors.textSecondary,
  },
  chipsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  wrapChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.cardElevated,
  },
  chipActive: {
    borderColor: theme.colors.primary,
    backgroundColor: theme.colors.primary,
  },
  chipText: {
    fontSize: 12,
    color: theme.colors.textSecondary,
    fontWeight: '500',
  },
  chipTextActive: {
    color: '#ffffff',
    fontWeight: '700',
  },
  checklistHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  actionsInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  actionLink: {
    fontSize: 12,
    color: theme.colors.primary,
    fontWeight: '600',
  },
  actionLinkMuted: {
    fontSize: 12,
    color: theme.colors.textMuted,
  },
  dot: {
    color: theme.colors.textDisabled,
  },
  checklistCard: {
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: 12,
    backgroundColor: theme.colors.cardElevated,
    maxHeight: 180,
    padding: 6,
  },
  checklistItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 8,
  },
  checklistItemActive: {
    backgroundColor: 'rgba(0, 188, 255, 0.08)',
  },
  checkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  checklistTitle: {
    fontSize: 12,
    color: theme.colors.textPrimary,
    fontWeight: '500',
    flex: 1,
  },
  qCountBadge: {
    fontSize: 10,
    fontFamily: 'monospace',
    color: theme.colors.textMuted,
  },
  countIndicator: {
    fontSize: 12,
    fontWeight: '700',
    color: theme.colors.primary,
  },
  distRow: {
    flexDirection: 'row',
    gap: 10,
  },
  distCard: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.cardElevated,
  },
  distCardActive: {
    borderColor: theme.colors.primary,
    backgroundColor: 'rgba(0, 188, 255, 0.08)',
  },
  distTitle: {
    fontSize: 12,
    fontWeight: '600',
    color: theme.colors.textSecondary,
  },
  distTitleActive: {
    color: theme.colors.primary,
  },
  timerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  timerValuePill: {
    fontSize: 11,
    fontWeight: '700',
    color: theme.colors.primary,
    fontFamily: 'monospace',
  },
  customInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 6,
  },
  customLabel: {
    fontSize: 12,
    color: theme.colors.textMuted,
  },
  customInput: {
    width: 60,
    height: 34,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: 8,
    backgroundColor: theme.colors.cardElevated,
    color: theme.colors.textPrimary,
    textAlign: 'center',
    fontSize: 13,
    fontWeight: '600',
  },
  emptyText: {
    fontSize: 12,
    color: theme.colors.textMuted,
    textAlign: 'center',
    padding: 16,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 10,
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
    backgroundColor: theme.colors.cardElevated,
  },
  cancelBtn: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
  },
  cancelText: {
    fontSize: 13,
    color: theme.colors.textMuted,
    fontWeight: '600',
  },
  startBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: theme.colors.primary,
  },
  startBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#ffffff',
  },
  btnDisabled: {
    opacity: 0.5,
  },
});
