import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  SafeAreaView,
  StatusBar,
} from 'react-native';
import { colors } from '../theme/colors';
import { Subject, Quiz, Question } from '../types/quiz';
import {
  getLocalCourses,
  getLocalLectures,
  getLocalAttempts,
} from '../services/storage';
import {
  ArrowRight,
  Sparkles,
  Play,
  CheckCircle,
  HelpCircle,
  BookOpen,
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

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerRight}>
            <Sparkles size={18} color="#f59e0b" />
            <Text style={styles.headerTitle}>بنك الأخطاء الذكي</Text>
          </View>

          <TouchableOpacity onPress={onBack} style={styles.iconBtn}>
            <ArrowRight size={20} color={colors.text} />
          </TouchableOpacity>
        </View>

        <ScrollView style={styles.content} contentContainerStyle={styles.contentInner}>
          {mistakesByCourse.length === 0 ? (
            <View style={styles.emptyBox}>
              <CheckCircle size={48} color="#10b981" />
              <Text style={styles.emptyTitle}>سجلّك خالٍ من الأخطاء!</Text>
              <Text style={styles.emptyDesc}>
                لم تسجل أي إجابة خاطئة حتى الآن. واصل خوض الاختبارات في المواد المختلفة وسيقوم التطبيق بحفظ الأسئلة الصعبة هنا تلقائياً.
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
                >
                  <Play size={18} color="#ffffff" />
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

                    <Text style={styles.questionText}>{item.question.question_text}</Text>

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
                            <CheckCircle size={14} color="#10b981" />
                          )}
                        </View>
                      ))}
                    </View>

                    {item.question.explanation && (
                      <View style={styles.explanationBox}>
                        <Text style={styles.explanationTitle}>التفسير الصحيح:</Text>
                        <Text style={styles.explanationBody}>{item.question.explanation}</Text>
                      </View>
                    )}
                  </View>
                ))}
              </View>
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
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.cardBorder,
  },
  headerRight: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 8,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.text,
  },
  iconBtn: {
    padding: 8,
    borderRadius: 8,
    backgroundColor: '#18181b',
    borderWidth: 1,
    borderColor: '#27272a',
  },
  content: {
    flex: 1,
  },
  contentInner: {
    padding: 16,
    paddingBottom: 40,
  },
  emptyBox: {
    backgroundColor: colors.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    padding: 30,
    alignItems: 'center',
    marginTop: 40,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#10b981',
    marginTop: 14,
    marginBottom: 6,
  },
  emptyDesc: {
    fontSize: 13,
    color: colors.textMuted,
    textAlign: 'center',
    lineHeight: 20,
  },
  alertBanner: {
    backgroundColor: 'rgba(245, 158, 11, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.35)',
    borderRadius: 16,
    padding: 18,
    marginBottom: 16,
  },
  alertTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#fbbf24',
    textAlign: 'right',
    marginBottom: 6,
  },
  alertDesc: {
    fontSize: 12,
    color: '#fef3c7',
    textAlign: 'right',
    lineHeight: 18,
    marginBottom: 14,
  },
  startBtn: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#d97706',
    paddingVertical: 14,
    borderRadius: 12,
    gap: 8,
  },
  startBtnText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700',
  },
  list: {
    gap: 12,
  },
  card: {
    backgroundColor: colors.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.25)',
    padding: 16,
  },
  cardHeader: {
    flexDirection: 'row-reverse',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  courseBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  courseBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  lectureBadge: {
    fontSize: 11,
    color: colors.textMuted,
    maxWidth: '50%',
  },
  questionText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
    textAlign: 'right',
    lineHeight: 22,
    marginBottom: 12,
  },
  optionsList: {
    gap: 6,
  },
  optionRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#141418',
    borderWidth: 1,
    borderColor: '#27272a',
    borderRadius: 8,
    padding: 10,
  },
  optionCorrectRow: {
    backgroundColor: 'rgba(16, 185, 129, 0.1)',
    borderColor: '#10b981',
  },
  optionText: {
    fontSize: 12,
    color: '#d4d4d8',
    textAlign: 'right',
    flex: 1,
  },
  optionCorrectText: {
    color: '#34d399',
    fontWeight: '600',
  },
  explanationBox: {
    backgroundColor: '#121217',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#312e81',
    padding: 10,
    marginTop: 10,
  },
  explanationTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: '#818cf8',
    textAlign: 'right',
    marginBottom: 2,
  },
  explanationBody: {
    fontSize: 12,
    lineHeight: 18,
    color: '#a1a1aa',
    textAlign: 'right',
  },
});
