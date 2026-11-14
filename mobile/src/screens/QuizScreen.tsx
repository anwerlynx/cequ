import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  SafeAreaView,
  StyleProp,
  ViewStyle,
  TextStyle,
} from 'react-native';
import { colors } from '../theme/colors';
import { Quiz, Question, UserAnswer, QuizAttempt } from '../types/quiz';
import { saveAttemptLocalAndSync } from '../services/storage';
import {
  X,
  CheckCircle2,
  XCircle,
  HelpCircle,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Award,
  Clock,
  Sparkles,
} from 'lucide-react-native';

interface QuizScreenProps {
  quiz: Quiz;
  customQuestions?: Question[];
  isMistakesMode?: boolean;
  onClose: () => void;
  onRetestMistakes?: (mistakes: Question[]) => void;
}

export function QuizScreen({
  quiz,
  customQuestions,
  isMistakesMode = false,
  onClose,
  onRetestMistakes,
}: QuizScreenProps) {
  const questions: Question[] = customQuestions || quiz.questions;

  const [currentIndex, setCurrentIndex] = useState(0);
  const [userAnswers, setUserAnswers] = useState<UserAnswer[]>([]);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [hasAnswered, setHasAnswered] = useState(false);
  const [isCompleted, setIsCompleted] = useState(false);
  const [startTime] = useState<number>(Date.now());
  const [timeSpent, setTimeSpent] = useState(0);

  const currentQ = questions[currentIndex];
  const progressPercent = Math.round(((currentIndex + 1) / questions.length) * 100);

  const handleSelectOption = (index: number) => {
    if (hasAnswered) return; // Prevent changing after immediate feedback

    setSelectedOption(index);
    setHasAnswered(true);

    const isCorrect = index === currentQ.correct_index;
    const newAnswer: UserAnswer = {
      questionId: currentQ.id,
      selectedIndex: index,
      isCorrect,
    };

    setUserAnswers(prev => [...prev.filter(a => a.questionId !== currentQ.id), newAnswer]);
  };

  const handleNext = async () => {
    if (currentIndex < questions.length - 1) {
      setCurrentIndex(prev => prev + 1);
      setSelectedOption(null);
      setHasAnswered(false);
    } else {
      // Completed quiz!
      const totalElapsed = Math.round((Date.now() - startTime) / 1000);
      setTimeSpent(totalElapsed);
      setIsCompleted(true);

      const correctCount = userAnswers.filter(a => a.isCorrect).length;
      const missedIds = userAnswers.filter(a => !a.isCorrect).map(a => a.questionId);

      const attempt: QuizAttempt = {
        id: `att-${Date.now()}`,
        quizId: quiz.id,
        timestamp: Date.now(),
        totalQuestions: questions.length,
        score: correctCount,
        accuracy: Math.round((correctCount / questions.length) * 100),
        timeSpentSeconds: totalElapsed,
        userAnswers,
        missedQuestionIds: missedIds,
      };

      await saveAttemptLocalAndSync(attempt);
    }
  };

  const correctCount = userAnswers.filter(a => a.isCorrect).length;
  const missedCount = userAnswers.filter(a => !a.isCorrect).length;
  const accuracy = questions.length > 0 ? Math.round((correctCount / questions.length) * 100) : 0;
  const missedQuestions = questions.filter(q =>
    userAnswers.some(a => a.questionId === q.id && !a.isCorrect)
  );

  // ----------------------------------------------------
  // RESULT VIEW
  // ----------------------------------------------------
  if (isCompleted) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.container}>
          {/* Top Bar */}
          <View style={styles.topBar}>
            <TouchableOpacity onPress={onClose} style={styles.iconBtn}>
              <X size={20} color={colors.textMuted} />
            </TouchableOpacity>
            <Text style={styles.screenTitle}>
              {isMistakesMode ? 'نتيجة مراجعة الأخطاء' : 'نتيجة الاختبار'}
            </Text>
          </View>

          <ScrollView style={styles.scrollContent} contentContainerStyle={styles.resultInner}>
            {/* Score Ring / Card */}
            <View style={styles.resultCard}>
              <View
                style={[
                  styles.scoreBadge,
                  accuracy >= 80 ? styles.badgeGreen : accuracy >= 50 ? styles.badgeAmber : styles.badgeRed,
                ]}
              >
                <Award size={36} color={accuracy >= 80 ? '#10b981' : accuracy >= 50 ? '#f59e0b' : '#ef4444'} />
                <Text style={styles.scoreText}>{accuracy}%</Text>
                <Text style={styles.scoreSubtext}>
                  {accuracy >= 80 ? 'أداء ممتاز ورائع!' : accuracy >= 50 ? 'جيد، يمكنك التحسين!' : 'يحتاج إلى مراجعة إضافية'}
                </Text>
              </View>

              {/* Stats Row */}
              <View style={styles.statsRow}>
                <View style={styles.statBox}>
                  <CheckCircle2 size={18} color="#10b981" />
                  <Text style={styles.statVal}>{correctCount}</Text>
                  <Text style={styles.statLbl}>إجابة صحيحة</Text>
                </View>

                <View style={styles.statBox}>
                  <XCircle size={18} color="#ef4444" />
                  <Text style={styles.statVal}>{missedCount}</Text>
                  <Text style={styles.statLbl}>إجابة خاطئة</Text>
                </View>

                <View style={styles.statBox}>
                  <Clock size={18} color="#818cf8" />
                  <Text style={styles.statVal}>
                    {Math.floor(timeSpent / 60)}:{(timeSpent % 60).toString().padStart(2, '0')}
                  </Text>
                  <Text style={styles.statLbl}>الوقت المستغرق</Text>
                </View>
              </View>
            </View>

            {/* Actions */}
            {missedQuestions.length > 0 && onRetestMistakes && (
              <TouchableOpacity
                onPress={() => onRetestMistakes(missedQuestions)}
                style={styles.retestBtn}
              >
                <RotateCcw size={18} color="#ffffff" />
                <Text style={styles.retestBtnText}>
                  إعادة اختبار الأسئلة الخاطئة فقط ({missedQuestions.length})
                </Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity onPress={onClose} style={styles.finishBtn}>
              <Text style={styles.finishBtnText}>العودة لصفحة المحاضرة</Text>
            </TouchableOpacity>
          </ScrollView>
        </View>
      </SafeAreaView>
    );
  }

  // ----------------------------------------------------
  // ACTIVE QUIZ QUESTION VIEW
  // ----------------------------------------------------
  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        {/* Top Header */}
        <View style={styles.topBar}>
          <TouchableOpacity onPress={onClose} style={styles.iconBtn}>
            <X size={20} color={colors.textMuted} />
          </TouchableOpacity>
          <View style={styles.headerInfo}>
            <Text style={styles.questionCounter}>
              السؤال {currentIndex + 1} من {questions.length}
            </Text>
            {isMistakesMode && (
              <View style={styles.mistakesTag}>
                <Sparkles size={12} color="#f59e0b" />
                <Text style={styles.mistakesTagText}>بنك الأخطاء</Text>
              </View>
            )}
          </View>
        </View>

        {/* Progress Bar */}
        <View style={styles.progressBarTrack}>
          <View style={[styles.progressBarFill, { width: `${progressPercent}%` }]} />
        </View>

        <ScrollView style={styles.scrollContent} contentContainerStyle={styles.quizInner}>
          {/* Question Card */}
          <View style={styles.questionCard}>
            <Text style={styles.questionText}>{currentQ.question_text}</Text>
          </View>

          {/* Options List */}
          <View style={styles.optionsList}>
            {currentQ.options.map((option, idx) => {
              const isSelected = selectedOption === idx;
              const isCorrectAnswer = idx === currentQ.correct_index;

              let btnStyle: StyleProp<ViewStyle> = styles.optionBtn;
              let textStyle: StyleProp<TextStyle> = styles.optionText;
              let indicator = <View style={styles.radioDot} />;

              if (hasAnswered) {
                if (isCorrectAnswer) {
                  btnStyle = styles.optionBtnCorrect;
                  textStyle = styles.optionTextCorrect;
                  indicator = <CheckCircle2 size={18} color="#10b981" />;
                } else if (isSelected && !isCorrectAnswer) {
                  btnStyle = styles.optionBtnWrong;
                  textStyle = styles.optionTextWrong;
                  indicator = <XCircle size={18} color="#ef4444" />;
                } else {
                  btnStyle = styles.optionBtnDimmed;
                }
              }

              return (
                <TouchableOpacity
                  key={idx}
                  onPress={() => handleSelectOption(idx)}
                  disabled={hasAnswered}
                  style={btnStyle}
                >
                  <View style={styles.optionContent}>
                    <Text style={textStyle}>{option}</Text>
                  </View>
                  <View style={styles.optionIndicator}>{indicator}</View>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Explanation Card (shows immediately after selecting) */}
          {hasAnswered && currentQ.explanation && (
            <View style={styles.explanationCard}>
              <View style={styles.explanationHeader}>
                <Text style={styles.explanationTitle}>
                  {selectedOption === currentQ.correct_index ? 'تفسير الإجابة الصحيحة:' : 'توضيح السؤال وتصحيح الخطأ:'}
                </Text>
                <HelpCircle size={16} color="#818cf8" />
              </View>
              <Text style={styles.explanationBody}>{currentQ.explanation}</Text>
            </View>
          )}
        </ScrollView>

        {/* Bottom Bar */}
        {hasAnswered && (
          <View style={styles.bottomBar}>
            <TouchableOpacity onPress={handleNext} style={styles.nextBtn}>
              <Text style={styles.nextBtnText}>
                {currentIndex < questions.length - 1 ? 'السؤال التالي' : 'إنهاء الاختبار وعرض النتيجة'}
              </Text>
              <ChevronLeft size={20} color="#ffffff" />
            </TouchableOpacity>
          </View>
        )}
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
  topBar: {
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
  headerInfo: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 8,
  },
  questionCounter: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
  },
  mistakesTag: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(245, 158, 11, 0.15)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    gap: 4,
  },
  mistakesTagText: {
    fontSize: 11,
    color: '#f59e0b',
    fontWeight: '600',
  },
  screenTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
  },
  progressBarTrack: {
    height: 4,
    backgroundColor: '#27272a',
    width: '100%',
  },
  progressBarFill: {
    height: 4,
    backgroundColor: '#6366f1',
  },
  scrollContent: {
    flex: 1,
  },
  quizInner: {
    padding: 16,
    paddingBottom: 40,
  },
  questionCard: {
    backgroundColor: colors.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    padding: 18,
    marginBottom: 16,
  },
  questionText: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
    lineHeight: 26,
    textAlign: 'right',
  },
  optionsList: {
    gap: 12,
  },
  optionBtn: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#141418',
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#27272a',
    padding: 16,
  },
  optionBtnCorrect: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(16, 185, 129, 0.12)',
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#10b981',
    padding: 16,
  },
  optionBtnWrong: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#ef4444',
    padding: 16,
  },
  optionBtnDimmed: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#121215',
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#202025',
    padding: 16,
    opacity: 0.45,
  },
  optionContent: {
    flex: 1,
    paddingRight: 10,
  },
  optionText: {
    fontSize: 14,
    color: '#e4e4e7',
    lineHeight: 22,
    textAlign: 'right',
    fontWeight: '500',
  },
  optionTextCorrect: {
    fontSize: 14,
    color: '#34d399',
    lineHeight: 22,
    textAlign: 'right',
    fontWeight: '700',
  },
  optionTextWrong: {
    fontSize: 14,
    color: '#f87171',
    lineHeight: 22,
    textAlign: 'right',
    fontWeight: '700',
  },
  optionIndicator: {
    marginLeft: 8,
  },
  radioDot: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: '#52525b',
  },
  explanationCard: {
    backgroundColor: '#121217',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#312e81',
    padding: 16,
    marginTop: 18,
  },
  explanationHeader: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  explanationTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#818cf8',
  },
  explanationBody: {
    fontSize: 13,
    lineHeight: 22,
    color: '#d4d4d8',
    textAlign: 'right',
  },
  bottomBar: {
    padding: 16,
    backgroundColor: colors.card,
    borderTopWidth: 1,
    borderTopColor: colors.cardBorder,
  },
  nextBtn: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#4f46e5',
    paddingVertical: 14,
    borderRadius: 12,
    gap: 8,
  },
  nextBtnText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '700',
  },
  resultInner: {
    padding: 20,
    alignItems: 'center',
  },
  resultCard: {
    width: '100%',
    backgroundColor: colors.card,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    padding: 20,
    alignItems: 'center',
    marginBottom: 20,
  },
  scoreBadge: {
    alignItems: 'center',
    paddingVertical: 16,
  },
  badgeGreen: {
    //
  },
  badgeAmber: {
    //
  },
  badgeRed: {
    //
  },
  scoreText: {
    fontSize: 48,
    fontWeight: '900',
    color: colors.text,
    marginVertical: 6,
  },
  scoreSubtext: {
    fontSize: 14,
    color: colors.textMuted,
    fontWeight: '600',
  },
  statsRow: {
    flexDirection: 'row',
    width: '100%',
    borderTopWidth: 1,
    borderTopColor: colors.cardBorder,
    paddingTop: 16,
    marginTop: 16,
    justifyContent: 'space-around',
  },
  statBox: {
    alignItems: 'center',
  },
  statVal: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.text,
    marginTop: 4,
  },
  statLbl: {
    fontSize: 11,
    color: colors.textMuted,
    marginTop: 2,
  },
  retestBtn: {
    width: '100%',
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#d97706',
    paddingVertical: 14,
    borderRadius: 12,
    gap: 8,
    marginBottom: 12,
  },
  retestBtnText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700',
  },
  finishBtn: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#27272a',
    paddingVertical: 14,
    borderRadius: 12,
  },
  finishBtnText: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '600',
  },
});
