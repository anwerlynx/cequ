import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  TextInput,
  StyleSheet,
  StyleProp,
  ViewStyle,
  TextStyle,
  Platform,
  StatusBar as RNStatusBar,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { theme } from '../theme/theme';
import { useLanguage } from '../theme/localization';
import { Quiz, Question, UserAnswer, QuizAttempt } from '../types/quiz';
import { saveAttemptLocalAndSync, removeMistakeFromBank } from '../services/storage';
import {
  X,
  CheckCircle2,
  XCircle,
  HelpCircle,
  RotateCcw,
  Award,
  Clock,
  Sparkles,
  Shuffle,
  BookOpen,
  Sliders,
} from 'lucide-react-native';

interface QuizScreenProps {
  quiz: Quiz;
  customQuestions?: Question[];
  isMistakesMode?: boolean;
  initialTimeLimitMinutes?: number;
  onClose: () => void;
  onRetestMistakes?: (mistakes: Question[]) => void;
}

export function QuizScreen({
  quiz,
  customQuestions,
  isMistakesMode = false,
  initialTimeLimitMinutes,
  onClose,
  onRetestMistakes,
}: QuizScreenProps) {
  const { t, isRTL } = useLanguage();
  const questions: Question[] = customQuestions || quiz.questions;

  const [currentIndex, setCurrentIndex] = useState(0);
  const [userAnswers, setUserAnswers] = useState<UserAnswer[]>([]);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [hasAnswered, setHasAnswered] = useState(false);
  const [isCompleted, setIsCompleted] = useState(false);
  const [secondsElapsed, setSecondsElapsed] = useState(0);
  const [timeSpent, setTimeSpent] = useState(0);
  const [reviewFilter, setReviewFilter] = useState<'all' | 'incorrect' | 'correct'>('all');

  // Timer Configuration State: Untimed (0), 10, 20, 30, or custom minutes
  const [timeLimitMinutes, setTimeLimitMinutes] = useState<number>(() => {
    return initialTimeLimitMinutes && initialTimeLimitMinutes > 0 ? initialTimeLimitMinutes : 0;
  });
  const [showTimerSelector, setShowTimerSelector] = useState<boolean>(() => {
    return !initialTimeLimitMinutes || initialTimeLimitMinutes <= 0;
  });
  const [customMinutesInput, setCustomMinutesInput] = useState<string>('20');
  const [isTimeExpired, setIsTimeExpired] = useState(false);

  // Remaining Countdown Seconds (for pressure timer)
  const remainingSeconds = useMemo(() => {
    if (timeLimitMinutes <= 0) return 0;
    return Math.max(0, timeLimitMinutes * 60 - secondsElapsed);
  }, [timeLimitMinutes, secondsElapsed]);

  const isTimeExpiringSoon = timeLimitMinutes > 0 && remainingSeconds <= 120 && remainingSeconds > 30;
  const isTimeCritical = timeLimitMinutes > 0 && remainingSeconds <= 30;

  // Active playing timer interval
  useEffect(() => {
    if (isCompleted) return;
    const interval = setInterval(() => {
      setSecondsElapsed(prev => prev + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [isCompleted]);

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  const formatCountdown = (secs: number) => {
    const h = Math.floor(secs / 3600);
    const m = Math.floor((secs % 3600) / 60);
    const s = secs % 60;
    if (h > 0) {
      return `${h}:${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`;
    }
    return `${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`;
  };

  const insets = useSafeAreaInsets();
  const topInset = Math.max(
    insets.top,
    Platform.OS === 'android' ? (RNStatusBar.currentHeight || 24) : 0
  );

  const currentQ = questions[currentIndex];
  const progressPercent = Math.round(((currentIndex + (hasAnswered ? 1 : 0)) / questions.length) * 100);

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

    // If answering in mistakes mode and got it right, remove it from the mistakes bank
    if (isMistakesMode && isCorrect) {
      removeMistakeFromBank(currentQ.id).catch(() => { });
    }
  };

  // Auto-submit when time expires (00:00)
  const handleTimeExpiredAutoSubmit = useCallback(async () => {
    if (isCompleted) return;

    // Combine answered questions with unanswered
    const finalAnswers: UserAnswer[] = questions.map(q => {
      const existing = userAnswers.find(a => a.questionId === q.id);
      if (existing) return existing;
      return {
        questionId: q.id,
        selectedIndex: -1,
        isCorrect: false,
      };
    });

    const correctCount = finalAnswers.filter(a => a.isCorrect).length;
    const missedIds = finalAnswers.filter(a => !a.isCorrect).map(a => a.questionId);

    const attempt: QuizAttempt = {
      id: `att-${Date.now()}`,
      quizId: quiz.id,
      timestamp: Date.now(),
      totalQuestions: questions.length,
      score: correctCount,
      accuracy: Math.round((correctCount / questions.length) * 100),
      timeSpentSeconds: timeLimitMinutes * 60,
      userAnswers: finalAnswers,
      missedQuestionIds: missedIds,
      timeExpired: true,
      timeLimitMinutes,
    };

    setTimeSpent(timeLimitMinutes * 60);
    setUserAnswers(finalAnswers);
    setIsTimeExpired(true);
    setIsCompleted(true);

    await saveAttemptLocalAndSync(attempt, questions);
  }, [isCompleted, questions, userAnswers, quiz.id, timeLimitMinutes]);

  useEffect(() => {
    if (
      timeLimitMinutes > 0 &&
      remainingSeconds === 0 &&
      !isCompleted &&
      questions.length > 0 &&
      secondsElapsed > 0
    ) {
      handleTimeExpiredAutoSubmit();
    }
  }, [timeLimitMinutes, remainingSeconds, isCompleted, questions.length, secondsElapsed, handleTimeExpiredAutoSubmit]);

  const handleNext = async () => {
    if (currentIndex < questions.length - 1) {
      setCurrentIndex(prev => prev + 1);
      setSelectedOption(null);
      setHasAnswered(false);
    } else {
      // Completed quiz!
      const totalElapsed = secondsElapsed;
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
        timeExpired: false,
        timeLimitMinutes: timeLimitMinutes > 0 ? timeLimitMinutes : undefined,
      };

      // Automatically logs missed questions to the user's mistakes table with offline sync to Supabase
      await saveAttemptLocalAndSync(attempt, questions);
    }
  };

  const correctCount = userAnswers.filter(a => a.isCorrect).length;
  const missedCount = userAnswers.filter(a => !a.isCorrect).length;
  const accuracy = questions.length > 0 ? Math.round((correctCount / questions.length) * 100) : 0;
  const missedQuestions = questions.filter(q =>
    userAnswers.some(a => a.questionId === q.id && !a.isCorrect)
  );

  const filteredReview = questions
    .map(q => {
      const ans = userAnswers.find(a => a.questionId === q.id);
      return { question: q, answer: ans };
    })
    .filter(item => {
      if (!item.answer) return false;
      if (reviewFilter === 'incorrect') return !item.answer.isCorrect;
      if (reviewFilter === 'correct') return item.answer.isCorrect;
      return true;
    });

  // ----------------------------------------------------
  // RESULT VIEW (Matching Web QuizPlayer.tsx 1:1)
  // ----------------------------------------------------
  if (isCompleted) {
    return (
      <View style={[styles.safeArea, { paddingTop: topInset }]}>
        <View style={styles.container}>
          {/* Top Bar */}
          <View style={styles.topBar}>
            <TouchableOpacity onPress={onClose} style={styles.iconBtn} activeOpacity={0.7}>
              <X size={18} color={theme.colors.textMuted} />
            </TouchableOpacity>
            <Text style={styles.screenTitle}>
              {isMistakesMode ? 'نتيجة مراجعة بنك الأخطاء' : 'نتيجة الاختبار'}
            </Text>
          </View>

          <ScrollView style={styles.scrollContent} contentContainerStyle={styles.resultInner}>
            {/* Time Expired Notice */}
            {isTimeExpired && (
              <View style={styles.timeExpiredBanner}>
                <View style={styles.timeExpiredIconBox}>
                  <Clock size={18} color={theme.colors.error} />
                </View>
                <View style={styles.timeExpiredTextWrap}>
                  <Text style={styles.timeExpiredTitle}>
                    {t('انتهى الوقت المحدد للاختبار!', 'Time Limit Reached!')}
                  </Text>
                  <Text style={styles.timeExpiredSubtitle}>
                    {t(
                      `تم تسليم إجاباتك واحتساب النتيجة تلقائياً عند انتهاء مدة (${timeLimitMinutes}) دقيقة.`,
                      `Your exam was automatically submitted when the ${timeLimitMinutes} minute timer elapsed.`
                    )}
                  </Text>
                </View>
              </View>
            )}

            {/* Score Card matching QuizPlayer.tsx */}
            <View style={styles.resultCard}>
              <View
                style={[
                  styles.scoreBadge,
                  accuracy >= 80
                    ? styles.badgeGreen
                    : accuracy >= 50
                      ? styles.badgeAmber
                      : styles.badgeRed,
                ]}
              >
                <Award
                  size={32}
                  color={
                    accuracy >= 80
                      ? theme.colors.success
                      : accuracy >= 50
                        ? theme.colors.warning
                        : theme.colors.error
                  }
                />
                <Text style={styles.scoreText}>{accuracy}%</Text>
                <Text style={styles.scoreCountText}>
                  {correctCount} / {questions.length} إجابات صحيحة
                </Text>
                <Text style={styles.scoreSubtext}>
                  {accuracy >= 80
                    ? 'أداء ممتاز ومتقن! 🏆'
                    : accuracy >= 50
                      ? 'بداية جيدة! استمر في التطور 👏'
                      : 'تحتاج إلى مراجعة إضافية للمحاضرة 📚'}
                </Text>
              </View>

              {/* Stats Row */}
              <View style={styles.statsRow}>
                <View style={styles.statBox}>
                  <CheckCircle2 size={16} color={theme.colors.success} />
                  <Text style={styles.statVal}>{correctCount}</Text>
                  <Text style={styles.statLbl}>الصحيحة</Text>
                </View>

                <View style={styles.statDivider} />

                <View style={styles.statBox}>
                  <XCircle size={16} color={theme.colors.error} />
                  <Text style={styles.statVal}>{missedCount}</Text>
                  <Text style={styles.statLbl}>الخاطئة</Text>
                </View>

                <View style={styles.statDivider} />

                <View style={styles.statBox}>
                  <Clock size={16} color={theme.colors.primary} />
                  <Text style={styles.statVal}>
                    {Math.floor(timeSpent / 60)}:{String(timeSpent % 60).padStart(2, '0')}
                  </Text>
                  <Text style={styles.statLbl}>الوقت</Text>
                </View>
              </View>

              {/* Action Buttons Row */}
              <View style={styles.resultActions}>
                {missedCount > 0 && onRetestMistakes && (
                  <TouchableOpacity
                    onPress={() => onRetestMistakes(missedQuestions)}
                    style={styles.retestBtn}
                    activeOpacity={0.85}
                  >
                    <RotateCcw size={15} color="#d97706" />
                    <Text style={styles.retestBtnText}>
                      إعادة تدريب الأخطاء ({missedCount})
                    </Text>
                  </TouchableOpacity>
                )}

                <TouchableOpacity
                  onPress={onClose}
                  style={styles.doneBtn}
                  activeOpacity={0.85}
                >
                  <Text style={styles.doneBtnText}>العودة للمحاضرة</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Detailed Question Review & Explanations */}
            <View style={styles.reviewSection}>
              <View style={styles.reviewHeader}>
                <Text style={styles.reviewHeading}>مراجعة وتفسير الأسئلة</Text>

                {/* Filter Pills */}
                <View style={styles.reviewPills}>
                  <TouchableOpacity
                    onPress={() => setReviewFilter('all')}
                    style={[
                      styles.filterPill,
                      reviewFilter === 'all' && styles.filterPillActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.filterPillText,
                        reviewFilter === 'all' && styles.filterPillTextActive,
                      ]}
                    >
                      الكل ({questions.length})
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={() => setReviewFilter('incorrect')}
                    style={[
                      styles.filterPill,
                      reviewFilter === 'incorrect' && styles.filterPillActiveDanger,
                    ]}
                  >
                    <Text
                      style={[
                        styles.filterPillText,
                        reviewFilter === 'incorrect' && styles.filterPillTextDanger,
                      ]}
                    >
                      الخاطئة ({missedCount})
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={() => setReviewFilter('correct')}
                    style={[
                      styles.filterPill,
                      reviewFilter === 'correct' && styles.filterPillActiveSuccess,
                    ]}
                  >
                    <Text
                      style={[
                        styles.filterPillText,
                        reviewFilter === 'correct' && styles.filterPillTextSuccess,
                      ]}
                    >
                      الصحيحة ({correctCount})
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>

              {/* Reviewed Question Cards */}
              <View style={styles.reviewList}>
                {filteredReview.map(({ question, answer }, rIdx) => {
                  if (!answer) return null;
                  const isCorrect = answer.isCorrect;

                  return (
                    <View
                      key={question.id || rIdx}
                      style={[
                        styles.reviewCard,
                        !isCorrect && styles.reviewCardWrong,
                      ]}
                    >
                      <View style={styles.reviewCardTop}>
                        <View style={styles.reviewCardStatus}>
                          {isCorrect ? (
                            <CheckCircle2 size={16} color={theme.colors.success} />
                          ) : (
                            <XCircle size={16} color={theme.colors.error} />
                          )}
                          <Text
                            style={[
                              styles.reviewCardStatusText,
                              isCorrect
                                ? styles.statusTextSuccess
                                : styles.statusTextError,
                            ]}
                          >
                            {isCorrect ? 'إجابة صحيحة' : 'إجابة خاطئة'}
                          </Text>
                        </View>
                        <Text style={styles.reviewQuestionNum}>#{rIdx + 1}</Text>
                      </View>

                      <Text style={styles.reviewQuestionText}>
                        {question.question_text}
                      </Text>

                      {/* Options breakdown */}
                      <View style={styles.reviewOptionsList}>
                        {question.options.map((opt, oIdx) => {
                          const isUserSelected = answer.selectedIndex === oIdx;
                          const isCorrectOpt = question.correct_index === oIdx;

                          return (
                            <View
                              key={oIdx}
                              style={[
                                styles.reviewOptRow,
                                isCorrectOpt && styles.reviewOptCorrect,
                                isUserSelected && !isCorrectOpt && styles.reviewOptWrong,
                              ]}
                            >
                              <Text
                                style={[
                                  styles.reviewOptText,
                                  isCorrectOpt && styles.reviewOptTextCorrect,
                                  isUserSelected && !isCorrectOpt && styles.reviewOptTextWrong,
                                ]}
                              >
                                {opt}
                              </Text>
                              <Text style={styles.reviewOptLetter}>
                                {String.fromCharCode(65 + oIdx)}
                              </Text>
                            </View>
                          );
                        })}
                      </View>

                      {/* Explanation */}
                      {question.explanation && (
                        <View style={styles.reviewExplanationBox}>
                          <Text style={styles.reviewExplanationTitle}>الشرح والتفسير:</Text>
                          <Text style={styles.reviewExplanationBody}>
                            {question.explanation}
                          </Text>
                        </View>
                      )}
                    </View>
                  );
                })}
              </View>
            </View>
          </ScrollView>
        </View>
      </View>
    );
  }

  // ----------------------------------------------------
  // ACTIVE QUIZ QUESTION VIEW (Matching Web QuizPlayer.tsx 1:1)
  // ----------------------------------------------------
  const isCorrectChoice = selectedOption === currentQ.correct_index;

  return (
    <View style={[styles.safeArea, { paddingTop: topInset }]}>
      <View style={styles.container}>
        {/* Header with Exit, Progress & Countdown Pill */}
        <View style={styles.topBar}>
          <TouchableOpacity onPress={onClose} style={styles.iconBtn} activeOpacity={0.7}>
            <X size={18} color={theme.colors.textMuted} />
          </TouchableOpacity>

          <View style={styles.progressContainer}>
            <Text style={styles.progressText}>
              {t(`سؤال ${currentIndex + 1} من ${questions.length}`, `Question ${currentIndex + 1} of ${questions.length}`)}
            </Text>
            <View style={styles.progressBarTrack}>
              <View style={[styles.progressBarFill, { width: `${progressPercent}%` }]} />
            </View>
          </View>

          {/* Live Countdown Timer Pill with pressure styling */}
          <TouchableOpacity
            onPress={() => setShowTimerSelector(prev => !prev)}
            style={[
              styles.timerPill,
              timeLimitMinutes > 0 && isTimeCritical && styles.timerPillCritical,
              timeLimitMinutes > 0 && isTimeExpiringSoon && styles.timerPillWarning,
            ]}
            activeOpacity={0.75}
          >
            <Clock
              size={12}
              color={
                timeLimitMinutes > 0
                  ? isTimeCritical
                    ? theme.colors.error
                    : isTimeExpiringSoon
                      ? theme.colors.warning
                      : theme.colors.textPrimary
                  : theme.colors.textMuted
              }
            />
            <Text
              style={[
                styles.timerPillText,
                timeLimitMinutes > 0 && isTimeCritical && styles.timerPillTextCritical,
                timeLimitMinutes > 0 && isTimeExpiringSoon && styles.timerPillTextWarning,
              ]}
            >
              {timeLimitMinutes > 0 ? formatCountdown(remainingSeconds) : formatTime(secondsElapsed)}
            </Text>
          </TouchableOpacity>
        </View>

        <ScrollView
          style={styles.content}
          contentContainerStyle={styles.contentInner}
          showsVerticalScrollIndicator={false}
        >
          {/* Timer Configuration Bar (Segmented Selector) */}
          {showTimerSelector && (
            <View style={styles.timerSelectorCard}>
              <View style={styles.timerSelectorHeader}>
                <View style={styles.timerHeaderLeft}>
                  <Clock size={13} color={theme.colors.primary} />
                  <Text style={styles.timerSelectorTitle}>
                    {t('ضبط وقت الاختبار ومحاكاة الضغط:', 'Exam Timer & Pressure:')}
                  </Text>
                </View>
                <TouchableOpacity onPress={() => setShowTimerSelector(false)}>
                  <Text style={styles.closeTimerText}>✕</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.timerChipsRow}>
                {[
                  { value: 0, label: '∞' },
                  { value: 10, label: '10m' },
                  { value: 20, label: '20m' },
                  { value: 30, label: '30m' },
                  { value: -1, label: t('مخصص', 'Custom') },
                ].map(item => {
                  const isSelected = item.value === -1
                    ? (timeLimitMinutes > 0 && ![10, 20, 30].includes(timeLimitMinutes))
                    : timeLimitMinutes === item.value;

                  return (
                    <TouchableOpacity
                      key={item.value}
                      onPress={() => {
                        if (item.value === -1) {
                          const parsed = parseInt(customMinutesInput, 10);
                          const mins = parsed > 0 && parsed <= 300 ? parsed : 20;
                          setTimeLimitMinutes(mins);
                          setSecondsElapsed(0);
                        } else {
                          setTimeLimitMinutes(item.value);
                          setSecondsElapsed(0);
                          if (item.value > 0) setShowTimerSelector(false);
                        }
                      }}
                      style={[styles.timerChip, isSelected && styles.timerChipActive]}
                      activeOpacity={0.7}
                    >
                      <Text style={[styles.timerChipText, isSelected && styles.timerChipTextActive]}>
                        {item.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}

                {(timeLimitMinutes > 0 && ![10, 20, 30].includes(timeLimitMinutes)) && (
                  <View style={styles.customMinutesBox}>
                    <TextInput
                      style={styles.customMinInput}
                      keyboardType="numeric"
                      value={customMinutesInput}
                      onChangeText={setCustomMinutesInput}
                      maxLength={3}
                    />
                    <TouchableOpacity
                      onPress={() => {
                        const parsed = parseInt(customMinutesInput, 10);
                        if (parsed > 0 && parsed <= 300) {
                          setTimeLimitMinutes(parsed);
                          setSecondsElapsed(0);
                          setShowTimerSelector(false);
                        }
                      }}
                      style={styles.applyTimerBtn}
                    >
                      <Text style={styles.applyTimerText}>{t('تطبيق', 'Apply')}</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            </View>
          )}
          {/* Question Tag & Heading Card */}
          <View style={styles.questionCard}>
            <View style={styles.qHeaderRow}>
              {isMistakesMode ? (
                <View style={styles.mistakesTag}>
                  <Sparkles size={11} color={theme.colors.warning} />
                  <Text style={styles.mistakesTagText}>وضع بنك الأخطاء</Text>
                </View>
              ) : (
                <View style={styles.quizTag}>
                  <Text style={styles.quizTagText} numberOfLines={1}>
                    {quiz.title}
                  </Text>
                </View>
              )}
              <Text style={styles.qIndexBadge}>#{currentIndex + 1}</Text>
            </View>

            <Text style={styles.questionText}>
              {currentQ.question_text}
            </Text>
          </View>

          {/* 4 Tactile Option Buttons (matching QuizPlayer.tsx) */}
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
                } else {
                  btnStyle = [styles.optionBtn, styles.optionDisabled];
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
                  <View style={styles.optionContentLeft}>
                    {hasAnswered ? (
                      isCorrectAnswer ? (
                        <CheckCircle2 size={16} color={theme.colors.success} />
                      ) : isSelected ? (
                        <XCircle size={16} color={theme.colors.error} />
                      ) : null
                    ) : null}
                  </View>

                  <Text style={textStyle}>
                    {option}
                  </Text>

                  <View
                    style={[
                      styles.optionLetterBox,
                      hasAnswered && isCorrectAnswer && styles.letterBoxCorrect,
                      hasAnswered && isSelected && !isCorrectAnswer && styles.letterBoxWrong,
                    ]}
                  >
                    <Text
                      style={[
                        styles.optionLetter,
                        hasAnswered && (isCorrectAnswer || isSelected) && styles.optionLetterActive,
                      ]}
                    >
                      {String.fromCharCode(65 + idx)}
                    </Text>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Explanation Box (Clean Callout revealed immediately upon answering) */}
          {hasAnswered && (
            <View
              style={[
                styles.explanationCard,
                isCorrectChoice ? styles.explanationCorrect : styles.explanationWrong,
              ]}
            >
              <View style={styles.explanationHeader}>
                {isCorrectChoice ? (
                  <CheckCircle2 size={16} color={theme.colors.success} />
                ) : (
                  <XCircle size={16} color={theme.colors.error} />
                )}
                <Text
                  style={[
                    styles.explanationTitle,
                    isCorrectChoice ? styles.expTitleGreen : styles.expTitleRed,
                  ]}
                >
                  {isCorrectChoice
                    ? 'إجابة صحيحة! أحسنت 🎯'
                    : `إجابة غير صحيحة — الإجابة الصحيحة هي: (${String.fromCharCode(65 + currentQ.correct_index)})`}
                </Text>
              </View>

              {currentQ.explanation ? (
                <Text style={styles.explanationText}>
                  {currentQ.explanation}
                </Text>
              ) : null}
            </View>
          )}
        </ScrollView>

        {/* Bottom Next / Submit Action */}
        <View style={styles.bottomBar}>
          <TouchableOpacity
            onPress={handleNext}
            disabled={!hasAnswered}
            style={[styles.nextBtn, !hasAnswered && styles.nextBtnDisabled]}
            activeOpacity={0.8}
          >
            <Text style={styles.nextBtnText}>
              {currentIndex < questions.length - 1
                ? 'السؤال التالي'
                : 'إنهاء الاختبار وعرض النتيجة'}
            </Text>
          </TouchableOpacity>
        </View>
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
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: theme.spacing.screenPx,
    height: 56,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
    backgroundColor: theme.colors.canvas,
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
  progressContainer: {
    flex: 1,
    marginHorizontal: 16,
    alignItems: 'center',
  },
  progressText: {
    fontSize: theme.fontSize.xxs,
    fontWeight: '700',
    color: theme.colors.textMuted,
    marginBottom: 4,
  },
  progressBarTrack: {
    width: '100%',
    height: 4,
    backgroundColor: theme.colors.cardElevated,
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: theme.colors.primary,
    borderRadius: 2,
  },
  screenTitle: {
    fontSize: theme.fontSize.sm,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  timerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.cardElevated,
  },
  timerPillWarning: {
    borderColor: theme.colors.warningBorder,
    backgroundColor: theme.colors.warningBg,
  },
  timerPillCritical: {
    borderColor: theme.colors.errorBorder,
    backgroundColor: theme.colors.errorBg,
  },
  timerPillText: {
    fontSize: 11,
    fontFamily: 'monospace',
    fontWeight: '600',
    color: theme.colors.textPrimary,
  },
  timerPillTextWarning: {
    color: theme.colors.warning,
  },
  timerPillTextCritical: {
    color: theme.colors.error,
  },
  timerSelectorCard: {
    backgroundColor: theme.colors.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: 12,
    marginBottom: 12,
    gap: 8,
  },
  timerSelectorHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  timerHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  timerSelectorTitle: {
    fontSize: 12,
    fontWeight: '600',
    color: theme.colors.textPrimary,
  },
  closeTimerText: {
    fontSize: 12,
    color: theme.colors.textMuted,
    paddingHorizontal: 4,
  },
  timerChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    alignItems: 'center',
  },
  timerChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.cardElevated,
  },
  timerChipActive: {
    borderColor: theme.colors.primary,
    backgroundColor: theme.colors.primary,
  },
  timerChipText: {
    fontSize: 11,
    color: theme.colors.textSecondary,
    fontWeight: '500',
  },
  timerChipTextActive: {
    color: '#ffffff',
    fontWeight: '700',
  },
  customMinutesBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  customMinInput: {
    width: 44,
    height: 28,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.cardElevated,
    color: theme.colors.textPrimary,
    textAlign: 'center',
    fontSize: 11,
    fontWeight: '600',
  },
  applyTimerBtn: {
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 6,
    backgroundColor: theme.colors.primary,
  },
  applyTimerText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#ffffff',
  },
  timeExpiredBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: theme.colors.errorBorder,
    backgroundColor: theme.colors.errorBg,
    marginBottom: 12,
  },
  timeExpiredIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: 'rgba(239, 68, 68, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  timeExpiredTextWrap: {
    flex: 1,
  },
  timeExpiredTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: theme.colors.error,
  },
  timeExpiredSubtitle: {
    fontSize: 11,
    color: theme.colors.textSecondary,
    marginTop: 2,
  },
  content: {
    flex: 1,
  },
  contentInner: {
    paddingHorizontal: theme.spacing.screenPx,
    paddingTop: theme.spacing.screenPt,
    paddingBottom: 20,
    gap: 12,
  },
  questionCard: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.radii.xl,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: theme.spacing.cardPadding,
    gap: 8,
  },
  qHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  quizTag: {
    backgroundColor: theme.colors.cardElevated,
    borderRadius: theme.radii.xs,
    paddingHorizontal: 8,
    paddingVertical: 2,
    maxWidth: 240,
  },
  quizTagText: {
    fontSize: 10,
    fontWeight: '600',
    color: theme.colors.textMuted,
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
  qIndexBadge: {
    fontSize: 11,
    fontWeight: '700',
    color: theme.colors.primary,
  },
  questionText: {
    fontSize: theme.fontSize.base,
    fontWeight: '700',
    color: theme.colors.textPrimary,
    lineHeight: 22,
    textAlign: 'auto',
  },
  optionsList: {
    gap: 8,
  },
  optionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: theme.colors.card,
    borderRadius: theme.radii.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    paddingVertical: 14,
    paddingHorizontal: 16,
    minHeight: 52,
    gap: 12,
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
  optionDisabled: {
    opacity: 0.45,
  },
  optionContentLeft: {
    width: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionText: {
    flex: 1,
    fontSize: theme.fontSize.sm,
    color: theme.colors.textSecondary,
    lineHeight: 20,
    textAlign: 'auto',
  },
  optionTextCorrect: {
    color: '#34d399',
    fontWeight: '700',
  },
  optionTextWrong: {
    color: '#f87171',
    fontWeight: '700',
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
  letterBoxCorrect: {
    backgroundColor: theme.colors.success,
    borderColor: theme.colors.success,
  },
  letterBoxWrong: {
    backgroundColor: theme.colors.error,
    borderColor: theme.colors.error,
  },
  optionLetter: {
    fontSize: 10,
    fontWeight: '700',
    color: theme.colors.textSubtle,
  },
  optionLetterActive: {
    color: '#ffffff',
  },
  explanationCard: {
    borderRadius: theme.radii.xl,
    borderWidth: 1,
    padding: theme.spacing.cardPadding,
    gap: 6,
    marginTop: 4,
  },
  explanationCorrect: {
    backgroundColor: 'rgba(16, 185, 129, 0.06)',
    borderColor: theme.colors.successBorder,
  },
  explanationWrong: {
    backgroundColor: 'rgba(244, 63, 94, 0.06)',
    borderColor: theme.colors.errorBorder,
  },
  explanationHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  explanationTitle: {
    fontSize: theme.fontSize.xs,
    fontWeight: '700',
  },
  expTitleGreen: {
    color: theme.colors.success,
  },
  expTitleRed: {
    color: '#f87171',
  },
  explanationText: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textMuted,
    lineHeight: 18,
    textAlign: 'auto',
  },
  bottomBar: {
    paddingHorizontal: theme.spacing.screenPx,
    paddingVertical: 14,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
    backgroundColor: theme.colors.canvas,
  },
  nextBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.primary,
    height: 52,
    borderRadius: theme.radii.lg,
  },
  nextBtnDisabled: {
    opacity: 0.35,
  },
  nextBtnText: {
    color: '#ffffff',
    fontSize: theme.fontSize.base,
    fontWeight: '700',
  },
  scrollContent: {
    flex: 1,
  },
  resultInner: {
    paddingHorizontal: theme.spacing.screenPx,
    paddingTop: theme.spacing.screenPt,
    paddingBottom: 32,
    gap: 16,
  },
  resultCard: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.radii.xl,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: 20,
    alignItems: 'center',
    gap: 14,
  },
  scoreBadge: {
    alignItems: 'center',
    padding: 16,
    borderRadius: theme.radii.xl,
    width: '100%',
    gap: 4,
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
    fontSize: 42,
    fontWeight: '800',
    color: theme.colors.textPrimary,
  },
  scoreCountText: {
    fontSize: 11,
    fontWeight: '700',
    color: theme.colors.textMuted,
    textTransform: 'uppercase',
  },
  scoreSubtext: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textPrimary,
    fontWeight: '600',
    marginTop: 2,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    width: '100%',
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
    paddingTop: 12,
  },
  statBox: {
    alignItems: 'center',
    gap: 3,
  },
  statVal: {
    fontSize: 16,
    fontWeight: '800',
    color: theme.colors.textPrimary,
  },
  statLbl: {
    fontSize: 10,
    color: theme.colors.textSubtle,
    fontWeight: '600',
  },
  statDivider: {
    width: 1,
    height: 24,
    backgroundColor: theme.colors.border,
  },
  resultActions: {
    width: '100%',
    gap: 8,
  },
  retestBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: 'rgba(245, 158, 11, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.4)',
    height: 48,
    borderRadius: theme.radii.lg,
  },
  retestBtnText: {
    color: '#f59e0b',
    fontSize: theme.fontSize.sm,
    fontWeight: '700',
  },
  doneBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.primary,
    height: 48,
    borderRadius: theme.radii.lg,
  },
  doneBtnText: {
    color: '#ffffff',
    fontSize: theme.fontSize.sm,
    fontWeight: '700',
  },
  reviewSection: {
    gap: 10,
  },
  reviewHeader: {
    gap: 8,
  },
  reviewHeading: {
    fontSize: theme.fontSize.sm,
    fontWeight: '700',
    color: theme.colors.textPrimary,
    textAlign: 'auto',
  },
  reviewPills: {
    flexDirection: 'row',
    backgroundColor: theme.colors.cardElevated,
    borderRadius: theme.radii.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: 3,
    gap: 4,
  },
  filterPill: {
    flex: 1,
    paddingVertical: 6,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: theme.radii.md,
  },
  filterPillActive: {
    backgroundColor: theme.colors.card,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  filterPillActiveDanger: {
    backgroundColor: 'rgba(244, 63, 94, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(244, 63, 94, 0.3)',
  },
  filterPillActiveSuccess: {
    backgroundColor: 'rgba(16, 185, 129, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.3)',
  },
  filterPillText: {
    fontSize: 10,
    fontWeight: '600',
    color: theme.colors.textMuted,
  },
  filterPillTextActive: {
    color: theme.colors.textPrimary,
    fontWeight: '700',
  },
  filterPillTextDanger: {
    color: '#f87171',
    fontWeight: '700',
  },
  filterPillTextSuccess: {
    color: '#34d399',
    fontWeight: '700',
  },
  reviewList: {
    gap: 10,
  },
  reviewCard: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.radii.xl,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: theme.spacing.cardPadding,
    gap: 8,
  },
  reviewCardWrong: {
    borderColor: 'rgba(244, 63, 94, 0.3)',
  },
  reviewCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  reviewCardStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  reviewCardStatusText: {
    fontSize: 11,
    fontWeight: '700',
  },
  statusTextSuccess: {
    color: theme.colors.success,
  },
  statusTextError: {
    color: theme.colors.error,
  },
  reviewQuestionNum: {
    fontSize: 10,
    fontWeight: '700',
    color: theme.colors.textSubtle,
  },
  reviewQuestionText: {
    fontSize: theme.fontSize.sm,
    fontWeight: '700',
    color: theme.colors.textPrimary,
    lineHeight: 20,
    textAlign: 'auto',
  },
  reviewOptionsList: {
    gap: 5,
  },
  reviewOptRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: theme.colors.cardElevated,
    borderRadius: theme.radii.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: 8,
    gap: 8,
  },
  reviewOptCorrect: {
    backgroundColor: theme.colors.successBg,
    borderColor: theme.colors.successBorder,
  },
  reviewOptWrong: {
    backgroundColor: theme.colors.errorBg,
    borderColor: theme.colors.errorBorder,
  },
  reviewOptText: {
    flex: 1,
    fontSize: 11,
    color: theme.colors.textSecondary,
    textAlign: 'auto',
  },
  reviewOptTextCorrect: {
    color: '#34d399',
    fontWeight: '700',
  },
  reviewOptTextWrong: {
    color: '#f87171',
    fontWeight: '700',
  },
  reviewOptLetter: {
    fontSize: 10,
    fontWeight: '700',
    color: theme.colors.textSubtle,
  },
  reviewExplanationBox: {
    backgroundColor: theme.colors.cardElevated,
    borderRadius: theme.radii.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: 10,
    marginTop: 4,
    gap: 2,
  },
  reviewExplanationTitle: {
    fontSize: 10,
    fontWeight: '700',
    color: theme.colors.primary,
    textAlign: 'auto',
  },
  reviewExplanationBody: {
    fontSize: 11,
    color: theme.colors.textMuted,
    lineHeight: 16,
    textAlign: 'auto',
  },
});
