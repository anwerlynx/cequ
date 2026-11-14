import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Platform,
  StatusBar as RNStatusBar,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { theme } from '../theme/theme';
import { Subject, Quiz, Question } from '../types/quiz';
import {
  getLocalCourses,
  getLocalLectures,
  getLocalAttempts,
  getLocalMistakes,
} from '../services/storage';
import {
  ArrowRight,
  Sparkles,
  Play,
  CheckCircle,
} from 'lucide-react-native';

interface MistakesBankScreenProps {
  onBack: () => void;
  onStartQuiz: (quiz: Quiz, customQuestions: Question[], isMistakes: boolean) => void;
}

export function MistakesBankScreen({ onBack, onStartQuiz }: MistakesBankScreenProps) {
  const [courses, setCourses] = useState<Subject[]>([]);
  const [mistakesByCourse, setMistakesByCourse] = useState<
    { course: Subject; lectureTitle: string; question: Question }[]
  >([]);

  useEffect(() => {
    async function loadAllMistakes() {
      const cList = await getLocalCourses();
      const lList = await getLocalLectures();
      const aList = await getLocalAttempts();

      const missedSet = new Set<string>();
      aList.forEach(a => {
        a.missedQuestionIds.forEach(id => missedSet.add(id));
      });

      const directMistakes = await getLocalMistakes();
      directMistakes.forEach(m => {
        if (m.question_id) missedSet.add(m.question_id);
      });

      const aggregated: { course: Subject; lectureTitle: string; question: Question }[] = [];

      cList.forEach(course => {
        const courseLectures = lList.filter(l => l.subjectId === course.id);
        courseLectures.forEach(lec => {
          lec.questions.forEach(q => {
            if (missedSet.has(q.id)) {
              aggregated.push({
                course,
                lectureTitle: lec.title,
                question: q,
              });
            }
          });
        });
      });

      setCourses(cList);
      setMistakesByCourse(aggregated);
    }

    loadAllMistakes();
  }, []);

  const handleStartAllMistakes = () => {
    if (mistakesByCourse.length === 0) return;

    const dummyQuiz: Quiz = {
      id: 'quiz-all-mistakes',
      subjectId: 'global',
      title: 'بنك الأخطاء الشامل لجميع المواد',
      lecture_summary: 'مراجعة وتدريب مكثف على كافة الأسئلة التي تم الإجابة عليها بشكل خاطئ سابقاً.',
      questions: mistakesByCourse.map(m => m.question),
      difficulty: 'hard',
      language: 'ar',
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    onStartQuiz(dummyQuiz, dummyQuiz.questions, true);
  };

  const insets = useSafeAreaInsets();
  const topInset = Math.max(
    insets.top,
    Platform.OS === 'android' ? (RNStatusBar.currentHeight || 24) : 0
  );

  return (
    <View style={[styles.safeArea, { paddingTop: topInset }]}>
      <View style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerRight}>
            <Sparkles size={16} color={theme.colors.warning} />
            <Text style={styles.headerTitle}>بنك الأخطاء الذكي</Text>
          </View>

          <TouchableOpacity onPress={onBack} style={styles.iconBtn} activeOpacity={0.7}>
            <ArrowRight size={20} color={theme.colors.textPrimary} />
          </TouchableOpacity>
        </View>

        <ScrollView
          style={styles.content}
          contentContainerStyle={styles.contentInner}
          showsVerticalScrollIndicator={false}
        >
          {mistakesByCourse.length === 0 ? (
            <View style={styles.emptyBox}>
              <CheckCircle size={40} color={theme.colors.success} />
              <Text style={styles.emptyTitle}>سجلّك خالٍ من الأخطاء!</Text>
              <Text style={styles.emptyDesc}>
                لم تسجل أي إجابة خاطئة حتى الآن. واصل خوض الاختبارات وسيقوم التطبيق بحفظ الأسئلة الصعبة هنا تلقائياً.
              </Text>
            </View>
          ) : (
            <View>
              {/* Banner CTA */}
              <View style={styles.alertBanner}>
                <Text style={styles.alertTitle}>
                  إجمالي {mistakesByCourse.length} سؤالاً مسجلاً في بنك الأخطاء
                </Text>
                <Text style={styles.alertDesc}>
                  خوض هذا الاختبار يركز فقط على نقاط الضعف لتثبيت المفاهيم الصعبة وضمان الدرجات النهائية.
                </Text>

                <TouchableOpacity
                  onPress={handleStartAllMistakes}
                  style={styles.startBtn}
                  activeOpacity={0.85}
                >
                  <Play size={16} color="#ffffff" />
                  <Text style={styles.startBtnText}>
                    بدء تدريب شامل على جميع الأخطاء ({mistakesByCourse.length})
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Mistakes List */}
              <View style={styles.list}>
                {mistakesByCourse.map((item, idx) => (
                  <View key={item.question.id || idx} style={styles.card}>
                    <View style={styles.cardHeader}>
                      <View style={[styles.courseBadge, { backgroundColor: `${item.course.color}22` }]}>
                        <Text style={[styles.courseBadgeText, { color: item.course.color }]}>
                          {item.course.title}
                        </Text>
                      </View>
                      <Text style={styles.lectureBadge} numberOfLines={1}>
                        {item.lectureTitle}
                      </Text>
                    </View>

                    <Text style={styles.questionText}>
                      {item.question.question_text}
                    </Text>

                    <View style={styles.optionsList}>
                      {item.question.options.map((opt, oIdx) => (
                        <View
                          key={oIdx}
                          style={[
                            styles.optionRow,
                            oIdx === item.question.correct_index && styles.optionCorrectRow,
                          ]}
                        >
                          <Text
                            style={[
                              styles.optionText,
                              oIdx === item.question.correct_index && styles.optionCorrectText,
                            ]}
                          >
                            {opt}
                          </Text>
                          {oIdx === item.question.correct_index && (
                            <CheckCircle size={14} color={theme.colors.success} />
                          )}
                        </View>
                      ))}
                    </View>

                    {item.question.explanation && (
                      <View style={styles.explanationBox}>
                        <Text style={styles.explanationTitle}>التفسير العلمي:</Text>
                        <Text style={styles.explanationBody}>
                          {item.question.explanation}
                        </Text>
                      </View>
                    )}
                  </View>
                ))}
              </View>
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
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  headerTitle: {
    fontSize: theme.fontSize.base,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: theme.radii.md,
    backgroundColor: theme.colors.cardElevated,
    borderWidth: 1,
    borderColor: theme.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    flex: 1,
  },
  contentInner: {
    paddingHorizontal: theme.spacing.screenPx,
    paddingTop: theme.spacing.screenPt,
    paddingBottom: theme.spacing.screenPb,
  },
  emptyBox: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.radii.xl,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderStyle: 'dashed',
    padding: 28,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 20,
  },
  emptyTitle: {
    fontSize: theme.fontSize.base,
    fontWeight: '700',
    color: theme.colors.textPrimary,
    marginTop: 4,
  },
  emptyDesc: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textSubtle,
    textAlign: 'center',
    maxWidth: 280,
    lineHeight: 18,
  },
  alertBanner: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.radii.xl,
    borderWidth: 1,
    borderColor: theme.colors.warningBorder,
    padding: theme.spacing.cardPadding,
    marginBottom: 14,
  },
  alertTitle: {
    fontSize: theme.fontSize.sm,
    fontWeight: '700',
    color: theme.colors.textPrimary,
    marginBottom: 4,
    textAlign: 'auto',
  },
  alertDesc: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textMuted,
    lineHeight: 18,
    marginBottom: 12,
    textAlign: 'auto',
  },
  startBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.primary,
    height: 50,
    borderRadius: theme.radii.lg,
    gap: 8,
    borderWidth: 1,
    borderColor: 'rgba(0, 188, 255, 0.3)',
  },
  startBtnText: {
    color: '#ffffff',
    fontSize: theme.fontSize.sm,
    fontWeight: '700',
  },
  list: {
    gap: theme.spacing.cardGap,
  },
  card: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.radii.xl,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: theme.spacing.cardPadding,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  courseBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: theme.radii.xs,
  },
  courseBadgeText: {
    fontSize: theme.fontSize.xxs,
    fontWeight: '700',
  },
  lectureBadge: {
    fontSize: theme.fontSize.xxs,
    color: theme.colors.textSubtle,
    maxWidth: 180,
  },
  questionText: {
    fontSize: theme.fontSize.base,
    fontWeight: '700',
    color: theme.colors.textPrimary,
    lineHeight: 22,
    marginBottom: 10,
    textAlign: 'auto',
  },
  optionsList: {
    gap: 6,
  },
  optionRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: theme.colors.cardElevated,
    borderRadius: theme.radii.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: 10,
    gap: 8,
  },
  optionCorrectRow: {
    borderColor: theme.colors.successBorder,
    backgroundColor: theme.colors.successBg,
  },
  optionText: {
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
  explanationBox: {
    backgroundColor: theme.colors.cardElevated,
    borderRadius: theme.radii.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: 10,
    marginTop: 10,
  },
  explanationTitle: {
    fontSize: theme.fontSize.xxs,
    fontWeight: '700',
    color: theme.colors.primary,
    marginBottom: 2,
    textAlign: 'auto',
  },
  explanationBody: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textMuted,
    lineHeight: 16,
    textAlign: 'auto',
  },
});
