import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Alert,
  Platform,
  StatusBar as RNStatusBar,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { theme } from '../theme/theme';
import { Quiz, Question } from '../types/quiz';
import { MarkdownView } from '../components/MarkdownView';
import { getMistakesForLecture, deleteLectureLocalAndSync } from '../services/storage';
import {
  ArrowRight,
  BookOpen,
  CheckCircle,
  Play,
  RotateCcw,
  Sparkles,
  Trash2,
  ListOrdered,
} from 'lucide-react-native';

interface LectureDetailScreenProps {
  lecture: Quiz;
  courseTitle: string;
  onBack: () => void;
  onStartQuiz: (quiz: Quiz, customQuestions?: Question[], isMistakes?: boolean) => void;
  onLectureDeleted: (lectureId: string) => void;
}

export function LectureDetailScreen({
  lecture,
  courseTitle,
  onBack,
  onStartQuiz,
  onLectureDeleted,
}: LectureDetailScreenProps) {
  const [activeTab, setActiveTab] = useState<'summary' | 'questions' | 'mistakes'>('summary');
  const [mistakes, setMistakes] = useState<Question[]>([]);

  useEffect(() => {
    getMistakesForLecture(lecture.id).then(setMistakes);
  }, [lecture.id]);

  const handleDelete = () => {
    Alert.alert(
      'حذف المحاضرة',
      `هل أنت متأكد من رغبتك في حذف محاضرة "${lecture.title}"؟`,
      [
        { text: 'إلغاء', style: 'cancel' },
        {
          text: 'حذف',
          style: 'destructive',
          onPress: async () => {
            await deleteLectureLocalAndSync(lecture.id);
            onLectureDeleted(lecture.id);
            onBack();
          },
        },
      ]
    );
  };

  const insets = useSafeAreaInsets();
  const topInset = Math.max(
    insets.top,
    Platform.OS === 'android' ? (RNStatusBar.currentHeight || 24) : 0
  );

  return (
    <View style={[styles.safeArea, { paddingTop: topInset }]}>
      <View style={styles.container}>
        {/* Top Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={handleDelete} style={styles.iconBtnDanger} activeOpacity={0.7}>
            <Trash2 size={16} color={theme.colors.error} />
          </TouchableOpacity>

          <View style={styles.headerCenter}>
            <Text style={styles.headerTitle} numberOfLines={1}>
              {lecture.title}
            </Text>
            <Text style={styles.headerCourse}>{courseTitle}</Text>
          </View>

          <TouchableOpacity onPress={onBack} style={styles.iconBtn} activeOpacity={0.7}>
            <ArrowRight size={20} color={theme.colors.textPrimary} />
          </TouchableOpacity>
        </View>

        {/* Segmented Control: Summary | Questions | Mistakes Bank */}
        <View style={styles.tabsRow}>
          <TouchableOpacity
            onPress={() => setActiveTab('summary')}
            style={[styles.tabBtn, activeTab === 'summary' && styles.tabBtnActive]}
            activeOpacity={0.8}
          >
            <BookOpen size={14} color={activeTab === 'summary' ? '#ffffff' : theme.colors.textMuted} />
            <Text style={[styles.tabText, activeTab === 'summary' && styles.tabTextActive]}>
              الملخص
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setActiveTab('questions')}
            style={[styles.tabBtn, activeTab === 'questions' && styles.tabBtnActive]}
            activeOpacity={0.8}
          >
            <ListOrdered size={14} color={activeTab === 'questions' ? '#ffffff' : theme.colors.textMuted} />
            <Text style={[styles.tabText, activeTab === 'questions' && styles.tabTextActive]}>
              الأسئلة ({lecture.questions.length})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setActiveTab('mistakes')}
            style={[styles.tabBtn, activeTab === 'mistakes' && styles.tabBtnActive]}
            activeOpacity={0.8}
          >
            <Sparkles size={14} color={activeTab === 'mistakes' ? '#ffffff' : theme.colors.textMuted} />
            <Text style={[styles.tabText, activeTab === 'mistakes' && styles.tabTextActive]}>
              بنك الأخطاء ({mistakes.length})
            </Text>
          </TouchableOpacity>
        </View>

        {/* Tab Content */}
        <ScrollView
          style={styles.content}
          contentContainerStyle={styles.contentInner}
          showsVerticalScrollIndicator={false}
        >
          {/* 1. SUMMARY TAB */}
          {activeTab === 'summary' && (
            <View>
              {/* TL;DR Points if available */}
              {lecture.tldr_points && lecture.tldr_points.length > 0 && (
                <View style={styles.tldrBox}>
                  <Text style={styles.tldrTitle}>أبرز النقاط المستفادة (TL;DR):</Text>
                  {lecture.tldr_points.map((pt, i) => (
                    <View key={i} style={styles.tldrItem}>
                      <Text style={styles.tldrBullet}>✓</Text>
                      <Text style={styles.tldrText}>{pt}</Text>
                    </View>
                  ))}
                </View>
              )}

              {/* Main Markdown Summary */}
              <View style={styles.summaryCard}>
                <MarkdownView content={lecture.lecture_summary} />
              </View>

              {/* Launch Quiz Button */}
              <TouchableOpacity
                onPress={() => onStartQuiz(lecture)}
                style={styles.startQuizCta}
                activeOpacity={0.85}
              >
                <Play size={16} color="#ffffff" />
                <Text style={styles.startQuizCtaText}>
                  بدء الاختبار التفاعلي الآن ({lecture.questions.length} أسئلة)
                </Text>
              </TouchableOpacity>
            </View>
          )}

          {/* 2. ALL QUESTIONS TAB */}
          {activeTab === 'questions' && (
            <View>
              <View style={styles.questionsHeader}>
                <Text style={styles.questionsHeading}>بنك الأسئلة للمحاضرة</Text>
                <TouchableOpacity
                  onPress={() => onStartQuiz(lecture)}
                  style={styles.inlineStartBtn}
                  activeOpacity={0.8}
                >
                  <Play size={13} color="#ffffff" />
                  <Text style={styles.inlineStartText}>بدء الاختبار</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.questionItemsList}>
                {lecture.questions.map((q, idx) => (
                  <View key={q.id || idx} style={styles.questionCard}>
                    <Text style={styles.qNum}>السؤال {idx + 1}</Text>
                    <Text style={styles.qText}>{q.question_text}</Text>

                    <View style={styles.optionsPreview}>
                      {q.options.map((opt, oIdx) => (
                        <View
                          key={oIdx}
                          style={[
                            styles.optionPreviewRow,
                            oIdx === q.correct_index && styles.optionCorrectRow,
                          ]}
                        >
                          <Text
                            style={[
                              styles.optionPreviewText,
                              oIdx === q.correct_index && styles.optionCorrectText,
                            ]}
                          >
                            {opt}
                          </Text>
                          {oIdx === q.correct_index && (
                            <CheckCircle size={14} color={theme.colors.success} />
                          )}
                        </View>
                      ))}
                    </View>

                    {q.explanation && (
                      <View style={styles.explanationPreview}>
                        <Text style={styles.explanationPreviewTitle}>التفسير:</Text>
                        <Text style={styles.explanationPreviewBody}>
                          {q.explanation}
                        </Text>
                      </View>
                    )}
                  </View>
                ))}
              </View>
            </View>
          )}

          {/* 3. MISTAKES BANK TAB */}
          {activeTab === 'mistakes' && (
            <View>
              {mistakes.length === 0 ? (
                <View style={styles.emptyMistakesBox}>
                  <CheckCircle size={40} color={theme.colors.success} />
                  <Text style={styles.emptyMistakesTitle}>لا توجد أخطاء مسجلة!</Text>
                  <Text style={styles.emptyMistakesDesc}>
                    أداؤك رائع في هذه المحاضرة. عند ارتكاب أي خطأ في الاختبار، سيتم حفظه تلقائياً هنا للتدريب المستهدف.
                  </Text>
                  <TouchableOpacity
                    onPress={() => onStartQuiz(lecture)}
                    style={styles.startQuizCta}
                    activeOpacity={0.85}
                  >
                    <Play size={16} color="#ffffff" />
                    <Text style={styles.startQuizCtaText}>بدء اختبار جديد لتثبيت المعلومات</Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <View>
                  <View style={styles.mistakesAlert}>
                    <Text style={styles.mistakesAlertTitle}>
                      لديك {mistakes.length} أسئلة بحاجة لإعادة تثبيت
                    </Text>
                    <Text style={styles.mistakesAlertDesc}>
                      يمكنك خوض اختبار مخصص يحتوي على هذه الأسئلة فقط لتجاوز نقاط الضعف.
                    </Text>

                    <TouchableOpacity
                      onPress={() => onStartQuiz(lecture, mistakes, true)}
                      style={styles.retestMistakesBtn}
                      activeOpacity={0.85}
                    >
                      <RotateCcw size={16} color="#ffffff" />
                      <Text style={styles.retestMistakesText}>
                        بدء التدريب على الأسئلة الخاطئة ({mistakes.length})
                      </Text>
                    </TouchableOpacity>
                  </View>

                  <View style={styles.questionItemsList}>
                    {mistakes.map((q, idx) => (
                      <View key={q.id || idx} style={styles.mistakeCard}>
                        <Text style={styles.mistakeBadge}>خطأ مسجل سابقاً</Text>
                        <Text style={styles.qText}>{q.question_text}</Text>

                        <View style={styles.optionsPreview}>
                          {q.options.map((opt, oIdx) => (
                            <View
                              key={oIdx}
                              style={[
                                styles.optionPreviewRow,
                                oIdx === q.correct_index && styles.optionCorrectRow,
                              ]}
                            >
                              <Text
                                style={[
                                  styles.optionPreviewText,
                                  oIdx === q.correct_index && styles.optionCorrectText,
                                ]}
                              >
                                {opt}
                              </Text>
                              {oIdx === q.correct_index && (
                                <CheckCircle size={14} color={theme.colors.success} />
                              )}
                            </View>
                          ))}
                        </View>

                        {q.explanation && (
                          <View style={styles.explanationPreview}>
                            <Text style={styles.explanationPreviewTitle}>التفسير:</Text>
                            <Text style={styles.explanationPreviewBody}>
                              {q.explanation}
                            </Text>
                          </View>
                        )}
                      </View>
                    ))}
                  </View>
                </View>
              )}
            </View>
          )}
        </ScrollView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: theme.colors.canvas,
  },
  container: {
    flex: 1,
    backgroundColor: theme.colors.canvas,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: theme.spacing.screenPx,
    paddingTop: theme.spacing.screenPt,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: theme.radii.md,
    backgroundColor: theme.colors.cardElevated,
    borderWidth: 1,
    borderColor: theme.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBtnDanger: {
    width: 40,
    height: 40,
    borderRadius: theme.radii.md,
    backgroundColor: theme.colors.cardElevated,
    borderWidth: 1,
    borderColor: theme.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCenter: {
    flex: 1,
    alignItems: 'center',
    marginHorizontal: 12,
  },
  headerTitle: {
    fontSize: theme.fontSize.base,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  headerCourse: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textSubtle,
    marginTop: 2,
  },
  tabsRow: {
    flexDirection: 'row',
    backgroundColor: theme.colors.cardElevated,
    marginHorizontal: theme.spacing.screenPx,
    marginTop: 10,
    marginBottom: 8,
    padding: 4,
    borderRadius: theme.radii.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    gap: 4,
  },
  tabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: theme.radii.md,
  },
  tabBtnActive: {
    backgroundColor: theme.colors.border,
  },
  tabText: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textMuted,
    fontWeight: '600',
  },
  tabTextActive: {
    color: theme.colors.textPrimary,
  },
  content: {
    flex: 1,
  },
  contentInner: {
    paddingHorizontal: theme.spacing.screenPx,
    paddingTop: theme.spacing.screenPt,
    paddingBottom: theme.spacing.screenPb,
  },
  tldrBox: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.radii.xl,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: theme.spacing.cardPadding,
    marginBottom: 14,
  },
  tldrTitle: {
    fontSize: theme.fontSize.sm,
    fontWeight: '700',
    color: theme.colors.primary,
    marginBottom: 8,
    textAlign: 'auto',
  },
  tldrItem: {
    flexDirection: 'row-reverse',
    alignItems: 'flex-start',
    gap: 8,
    marginBottom: 6,
  },
  tldrBullet: {
    color: theme.colors.success,
    fontSize: 12,
    fontWeight: '700',
    marginTop: 2,
  },
  tldrText: {
    flex: 1,
    fontSize: theme.fontSize.xs,
    color: theme.colors.textSecondary,
    lineHeight: 18,
    textAlign: 'auto',
  },
  summaryCard: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.radii.xl,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: theme.spacing.cardPadding,
    marginBottom: 16,
  },
  startQuizCta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.primary,
    height: 52,
    borderRadius: theme.radii.lg,
    gap: 8,
    borderWidth: 1,
    borderColor: 'rgba(0, 188, 255, 0.3)',
  },
  startQuizCtaText: {
    color: '#ffffff',
    fontSize: theme.fontSize.base,
    fontWeight: '700',
  },
  questionsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  questionsHeading: {
    fontSize: theme.fontSize.base,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  inlineStartBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: theme.colors.primary,
    paddingHorizontal: 14,
    height: 38,
    borderRadius: theme.radii.md,
  },
  inlineStartText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '700',
  },
  questionItemsList: {
    gap: theme.spacing.cardGap,
  },
  questionCard: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.radii.xl,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: theme.spacing.cardPadding,
  },
  mistakeCard: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.radii.xl,
    borderWidth: 1,
    borderColor: theme.colors.warningBorder,
    padding: theme.spacing.cardPadding,
  },
  mistakeBadge: {
    alignSelf: 'flex-start',
    backgroundColor: theme.colors.warningBg,
    color: theme.colors.warning,
    fontSize: theme.fontSize.xxs,
    fontWeight: '700',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: theme.radii.xs,
    marginBottom: 8,
  },
  qNum: {
    fontSize: theme.fontSize.xs,
    fontWeight: '700',
    color: theme.colors.primary,
    marginBottom: 4,
    textAlign: 'auto',
  },
  qText: {
    fontSize: theme.fontSize.base,
    fontWeight: '600',
    color: theme.colors.textPrimary,
    lineHeight: 22,
    marginBottom: 12,
    textAlign: 'auto',
  },
  optionsPreview: {
    gap: 8,
  },
  optionPreviewRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: theme.colors.cardElevated,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radii.lg,
    padding: 10,
    gap: 8,
  },
  optionCorrectRow: {
    borderColor: theme.colors.successBorder,
    backgroundColor: theme.colors.successBg,
  },
  optionPreviewText: {
    flex: 1,
    fontSize: theme.fontSize.xs,
    color: theme.colors.textSecondary,
    lineHeight: 18,
    textAlign: 'auto',
  },
  optionCorrectText: {
    color: '#34d399',
    fontWeight: '600',
  },
  explanationPreview: {
    backgroundColor: theme.colors.cardElevated,
    borderRadius: theme.radii.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: 10,
    marginTop: 10,
  },
  explanationPreviewTitle: {
    fontSize: theme.fontSize.xxs,
    fontWeight: '700',
    color: theme.colors.primary,
    marginBottom: 3,
    textAlign: 'auto',
  },
  explanationPreviewBody: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textMuted,
    lineHeight: 16,
    textAlign: 'auto',
  },
  emptyMistakesBox: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.radii.xl,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderStyle: 'dashed',
    padding: 28,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  emptyMistakesTitle: {
    fontSize: theme.fontSize.base,
    fontWeight: '700',
    color: theme.colors.textPrimary,
    marginTop: 4,
  },
  emptyMistakesDesc: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textSubtle,
    textAlign: 'center',
    maxWidth: 280,
    lineHeight: 18,
    marginBottom: 12,
  },
  mistakesAlert: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.radii.xl,
    borderWidth: 1,
    borderColor: theme.colors.warningBorder,
    padding: theme.spacing.cardPadding,
    marginBottom: 14,
  },
  mistakesAlertTitle: {
    fontSize: theme.fontSize.sm,
    fontWeight: '700',
    color: theme.colors.textPrimary,
    marginBottom: 4,
    textAlign: 'auto',
  },
  mistakesAlertDesc: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textMuted,
    lineHeight: 18,
    marginBottom: 12,
    textAlign: 'auto',
  },
  retestMistakesBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.primary,
    height: theme.spacing.btnHeight,
    borderRadius: theme.radii.lg,
    gap: 8,
    borderWidth: 1,
    borderColor: 'rgba(0, 188, 255, 0.3)',
  },
  retestMistakesText: {
    color: '#ffffff',
    fontSize: theme.fontSize.xs,
    fontWeight: '700',
  },
});
