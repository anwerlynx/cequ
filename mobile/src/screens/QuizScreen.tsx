import React, { useState } from 'react';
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
import { theme } from '../theme/theme';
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
            <TouchableOpacity onPress={onClose} style={styles.iconBtn} activeOpacity={0.7}>
              <X size={18} color={theme.colors.textMuted} />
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
                <Award size={32} color={accuracy >= 80 ? theme.colors.success : accuracy >= 50 ? theme.colors.warning : theme.colors.error} />
                <Text style={styles.scoreText}>{accuracy}%</Text>
                <Text style={styles.scoreSubtext}>
                  {accuracy >= 80 ? 'أداء ممتاز ورائع!' : accuracy >= 50 ? 'جيد، يمكنك التحسين!' : 'يحتاج إلى مراجعة إضافية'}
                </Text>
              </View>

              {/* Stats Row */}
              <View style={styles.statsRow}>
                <View style={styles.statBox}>
                  <CheckCircle2 size={16} color={theme.colors.success} />
                  <Text style={styles.statVal}>{correctCount}</Text>
                  <Text style={styles.statLbl}>إجابة صحيحة</Text>
                </View>

                <View style={styles.statDivider} />

                <View style={styles.statBox}>
                  <XCircle size={16} color={theme.colors.error} />
                  <Text style={styles.statVal}>{missedCount}</Text>
                  <Text style={styles.statLbl}>إجابة خاطئة</Text>
                </View>

                <View style={styles.statDivider} />

                <View style={styles.statBox}>
                  <Clock size={16} color={theme.colors.primary} />
                  <Text style={styles.statVal}>
                    {Math.floor(timeSpent / 60)}:{String(timeSpent % 60).padStart(2, '0')}
                  </Text>
                  <Text style={styles.statLbl}>الوقت المستغرق</Text>
                </View>
              </View>
            </View>

            {/* Actions */}
            <View style={styles.resultActions}>
              {missedCount > 0 && onRetestMistakes && (
                <TouchableOpacity
                  onPress={() => onRetestMistakes(missedQuestions)}
                  style={styles.retestBtn}
                  activeOpacity={0.85}
                >
                  <RotateCcw size={16} color="#ffffff" />
                  <Text style={styles.retestBtnText}>
                    إعادة التدريب على الأخطاء ({missedCount})
                  </Text>
                </TouchableOpacity>
              )}

              <TouchableOpacity
                onPress={onClose}
                style={styles.doneBtn}
                activeOpacity={0.85}
              >
                <Text style={styles.doneBtnText}>العودة إلى المحاضرة</Text>
              </TouchableOpacity>
            </View>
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
        {/* Header with Exit & Counter */}
        <View style={styles.topBar}>
          <TouchableOpacity onPress={onClose} style={styles.iconBtn} activeOpacity={0.7}>
            <X size={18} color={theme.colors.textMuted} />
          </TouchableOpacity>

          <View style={styles.progressContainer}>
            <Text style={styles.progressText}>
              سؤال {currentIndex + 1} من {questions.length}
            </Text>
            <View style={styles.progressBarTrack}>
              <View style={[styles.progressBarFill, { width: `${progressPercent}%` }]} />
            </View>
          </View>
        </View>

        <ScrollView
          style={styles.scrollContent}
          contentContainerStyle={styles.questionInner}
          showsVerticalScrollIndicator={false}
        >
          {/* Question Card */}
          <View style={styles.questionCard}>
            <View style={styles.qMetaRow}>
              {isMistakesMode ? (
                <View style={styles.mistakesTag}>
                  <Sparkles size={11} color={theme.colors.warning} />
                  <Text style={styles.mistakesTagText}>وضع بنك الأخطاء</Text>
                </View>
              ) : null}
              <Text style={styles.qIndexBadge}>#{currentIndex + 1}</Text>
            </View>

            <Text style={styles.questionText}>
              {currentQ.question_text}
            </Text>
          </View>

          {/* Options List */}
          <View style={styles.optionsList}>
            {currentQ.options.map((option, idx) => {
              const isSelected = selectedOption === idx;
              const isCorrectAnswer = idx === currentQ.correct_index;

              let btnStyle: StyleProp<ViewStyle> = styles.optionBtn;
              let textStyle: StyleProp<TextStyle> = styles.optionText;

              if (hasAnswered) {
                if (isCorrectAnswer) {
                  btnStyle = [styles.optionBtn, styles.optionCorrect];
                  textStyle = [styles.optionText, styles.optionTextCorrect];
                } else if (isSelected && !isCorrectAnswer) {
                  btnStyle = [styles.optionBtn, styles.optionWrong];
                  textStyle = [styles.optionText, styles.optionTextWrong];
                }
              } else if (isSelected) {
                btnStyle = [styles.optionBtn, styles.optionSelected];
              }

              return (
                <TouchableOpacity
                  key={idx}
                  onPress={() => handleSelectOption(idx)}
                  disabled={hasAnswered}
                  style={btnStyle}
                  activeOpacity={0.75}
                >
                  <Text style={textStyle}>
                    {option}
                  </Text>
                  <View style={styles.optionLetterBox}>
                    <Text style={styles.optionLetter}>
                      {String.fromCharCode(65 + idx)}
                    </Text>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Explanation Box (Revealed after answering) */}
          {hasAnswered && currentQ.explanation && (
            <View style={styles.explanationCard}>
              <View style={styles.explanationHeader}>
                <HelpCircle size={15} color={theme.colors.primary} />
                <Text style={styles.explanationTitle}>الشرح والتفسير العلمي:</Text>
              </View>
              <Text style={styles.explanationText}>
                {currentQ.explanation}
              </Text>
            </View>
          )}
        </ScrollView>

        {/* Bottom Next / Submit Action */}
        <View style={styles.bottomBar}>
          <TouchableOpacity
            onPress={handleNext}
            disabled={!hasAnswered}
            style={[styles.nextBtn, !hasAnswered && styles.nextBtnDisabled]}
            activeOpacity={0.85}
          >
            <Text style={styles.nextBtnText}>
              {currentIndex < questions.length - 1 ? 'السؤال التالي' : 'عرض النتيجة النهائية'}
            </Text>
            <ChevronLeft size={16} color="#ffffff" />
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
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
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: theme.spacing.screenPx,
    paddingTop: theme.spacing.screenPt,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: theme.radii.sm,
    backgroundColor: theme.colors.cardElevated,
    borderWidth: 1,
    borderColor: theme.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  screenTitle: {
    fontSize: theme.fontSize.base,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  progressContainer: {
    flex: 1,
    alignItems: 'flex-end',
    marginLeft: 16,
  },
  progressText: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textMuted,
    fontWeight: '600',
    marginBottom: 4,
  },
  progressBarTrack: {
    width: '100%',
    height: 4,
    backgroundColor: theme.colors.border,
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: theme.colors.primary,
    borderRadius: 2,
  },
  scrollContent: {
    flex: 1,
  },
  questionInner: {
    paddingHorizontal: theme.spacing.screenPx,
    paddingTop: theme.spacing.screenPt,
    paddingBottom: 20,
    gap: theme.spacing.cardGap,
  },
  questionCard: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.radii.xl,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: theme.spacing.cardPadding,
  },
  qMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  qIndexBadge: {
    fontSize: theme.fontSize.xs,
    fontWeight: '700',
    color: theme.colors.primary,
  },
  mistakesTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: theme.colors.warningBg,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: theme.radii.xs,
  },
  mistakesTagText: {
    fontSize: theme.fontSize.xxs,
    fontWeight: '700',
    color: theme.colors.warning,
  },
  questionText: {
    fontSize: theme.fontSize.md,
    fontWeight: '700',
    color: theme.colors.textPrimary,
    lineHeight: 24,
    textAlign: 'auto',
  },
  optionsList: {
    gap: 10,
  },
  optionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: theme.colors.card,
    borderRadius: theme.radii.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: 14,
    gap: 10,
  },
  optionSelected: {
    borderColor: theme.colors.primary,
    backgroundColor: 'rgba(0, 188, 255, 0.08)',
  },
  optionCorrect: {
    borderColor: theme.colors.successBorder,
    backgroundColor: theme.colors.successBg,
  },
  optionWrong: {
    borderColor: theme.colors.errorBorder,
    backgroundColor: theme.colors.errorBg,
  },
  optionText: {
    flex: 1,
    fontSize: theme.fontSize.base,
    color: theme.colors.textSecondary,
    lineHeight: 20,
    textAlign: 'auto',
  },
  optionTextCorrect: {
    color: '#34d399',
    fontWeight: '600',
  },
  optionTextWrong: {
    color: '#f87171',
    fontWeight: '600',
  },
  optionLetterBox: {
    width: 24,
    height: 24,
    borderRadius: theme.radii.xs,
    backgroundColor: theme.colors.cardElevated,
    borderWidth: 1,
    borderColor: theme.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionLetter: {
    fontSize: 10,
    fontWeight: '700',
    color: theme.colors.textSubtle,
  },
  explanationCard: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.radii.xl,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: theme.spacing.cardPadding,
    marginTop: 4,
  },
  explanationHeader: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
  },
  explanationTitle: {
    fontSize: theme.fontSize.xs,
    fontWeight: '700',
    color: theme.colors.primary,
  },
  explanationText: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textMuted,
    lineHeight: 18,
    textAlign: 'auto',
  },
  bottomBar: {
    paddingHorizontal: theme.spacing.screenPx,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
    backgroundColor: theme.colors.canvas,
  },
  nextBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.primary,
    height: theme.spacing.btnHeight,
    borderRadius: theme.radii.lg,
    gap: 6,
    borderWidth: 1,
    borderColor: 'rgba(0, 188, 255, 0.3)',
  },
  nextBtnDisabled: {
    opacity: 0.4,
  },
  nextBtnText: {
    color: '#ffffff',
    fontSize: theme.fontSize.sm,
    fontWeight: '700',
  },
  resultInner: {
    paddingHorizontal: theme.spacing.screenPx,
    paddingTop: theme.spacing.screenPt,
    paddingBottom: theme.spacing.screenPb,
    gap: theme.spacing.cardGap,
  },
  resultCard: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.radii.xl,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: 24,
    alignItems: 'center',
  },
  scoreBadge: {
    alignItems: 'center',
    padding: 16,
    borderRadius: theme.radii.xl,
    width: '100%',
    marginBottom: 16,
  },
  badgeGreen: {
    backgroundColor: theme.colors.successBg,
    borderWidth: 1,
    borderColor: theme.colors.successBorder,
  },
  badgeAmber: {
    backgroundColor: theme.colors.warningBg,
    borderWidth: 1,
    borderColor: theme.colors.warningBorder,
  },
  badgeRed: {
    backgroundColor: theme.colors.errorBg,
    borderWidth: 1,
    borderColor: theme.colors.errorBorder,
  },
  scoreText: {
    fontSize: 36,
    fontWeight: '800',
    color: theme.colors.textPrimary,
    marginVertical: 4,
  },
  scoreSubtext: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textSecondary,
    fontWeight: '600',
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    width: '100%',
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
    paddingTop: 16,
  },
  statBox: {
    alignItems: 'center',
  },
  statVal: {
    fontSize: theme.fontSize.md,
    fontWeight: '700',
    color: theme.colors.textPrimary,
    marginVertical: 2,
  },
  statLbl: {
    fontSize: theme.fontSize.xxs,
    color: theme.colors.textSubtle,
  },
  statDivider: {
    width: 1,
    height: 24,
    backgroundColor: theme.colors.border,
  },
  resultActions: {
    gap: 10,
    marginTop: 8,
  },
  retestBtn: {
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
  retestBtnText: {
    color: '#ffffff',
    fontSize: theme.fontSize.sm,
    fontWeight: '700',
  },
  doneBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.cardElevated,
    height: theme.spacing.btnHeight,
    borderRadius: theme.radii.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  doneBtnText: {
    color: theme.colors.textPrimary,
    fontSize: theme.fontSize.sm,
    fontWeight: '600',
  },
});
