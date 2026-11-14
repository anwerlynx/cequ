import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  SafeAreaView,
  StatusBar,
  Alert,
} from 'react-native';
import { colors } from '../theme/colors';
import { Quiz, Question } from '../types/quiz';
import { MarkdownView } from '../components/MarkdownView';
import { getMistakesForLecture, deleteLectureLocalAndSync } from '../services/storage';
import {
  ArrowRight,
  BookOpen,
  CheckCircle,
  HelpCircle,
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

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        {/* Top Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={handleDelete} style={styles.iconBtnDanger}>
            <Trash2 size={18} color="#ef4444" />
          </TouchableOpacity>

          <View style={styles.headerCenter}>
            <Text style={styles.headerTitle} numberOfLines={1}>
              {lecture.title}
            </Text>
            <Text style={styles.headerCourse}>{courseTitle}</Text>
          </View>

          <TouchableOpacity onPress={onBack} style={styles.iconBtn}>
            <ArrowRight size={20} color={colors.text} />
          </TouchableOpacity>
        </View>

        {/* Segmented Control: Summary | Questions | Mistakes Bank */}
        <View style={styles.tabsRow}>
          <TouchableOpacity
            onPress={() => setActiveTab('summary')}
            style={[styles.tabBtn, activeTab === 'summary' && styles.tabBtnActive]}
          >
            <BookOpen size={16} color={activeTab === 'summary' ? '#ffffff' : colors.textMuted} />
            <Text style={[styles.tabText, activeTab === 'summary' && styles.tabTextActive]}>
              الملخص
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setActiveTab('questions')}
            style={[styles.tabBtn, activeTab === 'questions' && styles.tabBtnActive]}
          >
            <ListOrdered size={16} color={activeTab === 'questions' ? '#ffffff' : colors.textMuted} />
            <Text style={[styles.tabText, activeTab === 'questions' && styles.tabTextActive]}>
              الأسئلة ({lecture.questions.length})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setActiveTab('mistakes')}
            style={[styles.tabBtn, activeTab === 'mistakes' && styles.tabBtnActive]}
          >
            <Sparkles size={16} color={activeTab === 'mistakes' ? '#ffffff' : colors.textMuted} />
            <Text style={[styles.tabText, activeTab === 'mistakes' && styles.tabTextActive]}>
              بنك الأخطاء ({mistakes.length})
            </Text>
          </TouchableOpacity>
        </View>

        {/* Tab Content */}
        <ScrollView style={styles.content} contentContainerStyle={styles.contentInner}>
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
              >
                <Play size={18} color="#ffffff" />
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
                >
                  <Play size={14} color="#ffffff" />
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
                            <CheckCircle size={14} color="#10b981" />
                          )}
                        </View>
                      ))}
                    </View>

                    {q.explanation && (
                      <View style={styles.explanationPreview}>
                        <Text style={styles.explanationPreviewTitle}>التفسير:</Text>
                        <Text style={styles.explanationPreviewBody}>{q.explanation}</Text>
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
                  <CheckCircle size={48} color="#10b981" />
                  <Text style={styles.emptyMistakesTitle}>لا توجد أخطاء مسجلة!</Text>
                  <Text style={styles.emptyMistakesDesc}>
                    أداؤك رائع في هذه المحاضرة. عند ارتكاب أي خطأ في الاختبار، سيتم حفظه تلقائياً هنا للتدريب المستهدف.
                  </Text>
                  <TouchableOpacity
                    onPress={() => onStartQuiz(lecture)}
                    style={styles.startQuizCta}
                  >
                    <Play size={18} color="#ffffff" />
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
                    >
                      <RotateCcw size={18} color="#ffffff" />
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
                                <CheckCircle size={14} color="#10b981" />
                              )}
                            </View>
                          ))}
                        </View>

                        {q.explanation && (
                          <View style={styles.explanationPreview}>
                            <Text style={styles.explanationPreviewTitle}>التفسير العلمي:</Text>
                            <Text style={styles.explanationPreviewBody}>{q.explanation}</Text>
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
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.cardBorder,
  },
  iconBtn: {
    padding: 8,
    borderRadius: 8,
    backgroundColor: '#18181b',
    borderWidth: 1,
    borderColor: '#27272a',
  },
  iconBtnDanger: {
    padding: 8,
    borderRadius: 8,
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.25)',
  },
  headerCenter: {
    flex: 1,
    marginHorizontal: 12,
    alignItems: 'flex-end',
  },
  headerTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
  },
  headerCourse: {
    fontSize: 12,
    color: colors.textMuted,
    marginTop: 2,
  },
  tabsRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: '#121215',
    borderBottomWidth: 1,
    borderBottomColor: colors.cardBorder,
    gap: 8,
  },
  tabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 9,
    paddingHorizontal: 6,
    borderRadius: 10,
    backgroundColor: '#18181b',
    borderWidth: 1,
    borderColor: '#27272a',
    gap: 6,
  },
  tabBtnActive: {
    backgroundColor: '#4f46e5',
    borderColor: '#6366f1',
  },
  tabText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textMuted,
  },
  tabTextActive: {
    color: '#ffffff',
  },
  content: {
    flex: 1,
  },
  contentInner: {
    padding: 16,
    paddingBottom: 40,
  },
  tldrBox: {
    backgroundColor: 'rgba(99, 102, 241, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(99, 102, 241, 0.3)',
    borderRadius: 14,
    padding: 14,
    marginBottom: 16,
  },
  tldrTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#a5b4fc',
    textAlign: 'right',
    marginBottom: 8,
  },
  tldrItem: {
    flexDirection: 'row-reverse',
    alignItems: 'flex-start',
    marginBottom: 6,
  },
  tldrBullet: {
    color: '#818cf8',
    marginLeft: 6,
    fontSize: 12,
    lineHeight: 20,
  },
  tldrText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 20,
    color: '#e0e7ff',
    textAlign: 'right',
  },
  summaryCard: {
    backgroundColor: colors.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    padding: 16,
    marginBottom: 16,
  },
  startQuizCta: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#4f46e5',
    paddingVertical: 14,
    borderRadius: 12,
    gap: 8,
    marginVertical: 10,
  },
  startQuizCtaText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700',
  },
  questionsHeader: {
    flexDirection: 'row-reverse',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  questionsHeading: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
  },
  inlineStartBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#4f46e5',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    gap: 6,
  },
  inlineStartText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '600',
  },
  questionItemsList: {
    gap: 12,
  },
  questionCard: {
    backgroundColor: colors.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    padding: 16,
  },
  qNum: {
    fontSize: 12,
    fontWeight: '700',
    color: '#818cf8',
    textAlign: 'right',
    marginBottom: 4,
  },
  qText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
    textAlign: 'right',
    lineHeight: 22,
    marginBottom: 12,
  },
  optionsPreview: {
    gap: 8,
  },
  optionPreviewRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#141418',
    borderWidth: 1,
    borderColor: '#27272a',
    borderRadius: 10,
    padding: 12,
  },
  optionCorrectRow: {
    backgroundColor: 'rgba(16, 185, 129, 0.1)',
    borderColor: '#10b981',
  },
  optionPreviewText: {
    fontSize: 13,
    color: '#d4d4d8',
    textAlign: 'right',
    flex: 1,
  },
  optionCorrectText: {
    color: '#34d399',
    fontWeight: '600',
  },
  explanationPreview: {
    backgroundColor: '#121217',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#312e81',
    padding: 10,
    marginTop: 10,
  },
  explanationPreviewTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: '#818cf8',
    textAlign: 'right',
    marginBottom: 4,
  },
  explanationPreviewBody: {
    fontSize: 12,
    lineHeight: 18,
    color: '#a1a1aa',
    textAlign: 'right',
  },
  emptyMistakesBox: {
    backgroundColor: colors.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    padding: 30,
    alignItems: 'center',
    marginTop: 20,
  },
  emptyMistakesTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#10b981',
    marginTop: 14,
    marginBottom: 6,
  },
  emptyMistakesDesc: {
    fontSize: 13,
    color: colors.textMuted,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 20,
  },
  mistakesAlert: {
    backgroundColor: 'rgba(217, 119, 6, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(217, 119, 6, 0.3)',
    borderRadius: 14,
    padding: 16,
    marginBottom: 16,
  },
  mistakesAlertTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#fbbf24',
    textAlign: 'right',
    marginBottom: 4,
  },
  mistakesAlertDesc: {
    fontSize: 12,
    color: '#fef3c7',
    textAlign: 'right',
    lineHeight: 18,
    marginBottom: 12,
  },
  retestMistakesBtn: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#d97706',
    paddingVertical: 12,
    borderRadius: 10,
    gap: 8,
  },
  retestMistakesText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '700',
  },
  mistakeCard: {
    backgroundColor: colors.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(217, 119, 6, 0.3)',
    padding: 16,
  },
  mistakeBadge: {
    fontSize: 11,
    fontWeight: '700',
    color: '#f59e0b',
    textAlign: 'right',
    marginBottom: 4,
  },
});
