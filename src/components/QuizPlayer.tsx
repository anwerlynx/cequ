import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  XCircle,
  Clock,
  RotateCcw,
  BookOpen,
  AlertTriangle,
  Award,
  Zap,
  GraduationCap,
  Sparkles,
  Check,
  ChevronLeft,
  ChevronRight,
  Filter,
  Eye,
  Settings2
} from 'lucide-react';
import confetti from 'canvas-confetti';
import type { Quiz, Question, UserAnswer, QuizAttempt, FeedbackMode } from '../types/quiz';
import { storageService } from '../services/storage';

interface QuizPlayerProps {
  quiz: Quiz;
  filterQuestionIds?: string[]; // If provided, tests only these questions (Quizgecko mistakes mode)
  initialMode?: FeedbackMode;
  onExit: () => void;
  onViewSummary: (quiz: Quiz) => void;
  isArabic: boolean;
}

export const QuizPlayer: React.FC<QuizPlayerProps> = ({
  quiz,
  filterQuestionIds,
  initialMode,
  onExit,
  onViewSummary,
  isArabic: appIsArabic,
}) => {
  const quizIsArabic = quiz.language === 'ar';

  // Read saved feedback mode or default to initialMode or 'instant'
  const [feedbackMode, setFeedbackMode] = useState<FeedbackMode>(() => {
    if (initialMode) return initialMode;
    const saved = localStorage.getItem('smartquiz_feedback_mode');
    return (saved === 'end' || saved === 'instant') ? saved : 'instant';
  });

  // Track if pre-quiz mode chooser overlay is dismissed
  const [isQuizStarted, setIsQuizStarted] = useState(false);

  // Filter questions if in "mistakes only" mode
  const activeQuestions: Question[] = useMemo(() => {
    if (filterQuestionIds && filterQuestionIds.length > 0) {
      return quiz.questions.filter(q => filterQuestionIds.includes(q.id));
    }
    return quiz.questions;
  }, [quiz.questions, filterQuestionIds]);

  const [currentIndex, setCurrentIndex] = useState(0);

  // For Exam Mode (At End): stores selected option index per question { [questionId]: optionIndex }
  const [answersMap, setAnswersMap] = useState<Record<string, number>>({});

  // For Instant Mode: stores single question state
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [isAnswerSubmitted, setIsAnswerSubmitted] = useState(false);
  const [userAnswers, setUserAnswers] = useState<UserAnswer[]>([]);

  // Timer and Completion state
  const [secondsElapsed, setSecondsElapsed] = useState(0);
  const [isCompleted, setIsCompleted] = useState(false);
  const [completedAttempt, setCompletedAttempt] = useState<QuizAttempt | null>(null);

  // Review filter tab in completion screen
  const [reviewFilter, setReviewFilter] = useState<'all' | 'incorrect' | 'correct'>('all');

  const currentQuestion = activeQuestions[currentIndex];
  const totalQuestions = activeQuestions.length;
  const progressPercent = totalQuestions > 0 ? Math.round(((currentIndex + (isAnswerSubmitted ? 1 : 0)) / totalQuestions) * 100) : 0;
  const isLastQuestion = currentIndex === totalQuestions - 1;

  // Persist feedback mode selection
  const handleSetFeedbackMode = (mode: FeedbackMode) => {
    setFeedbackMode(mode);
    localStorage.setItem('smartquiz_feedback_mode', mode);
  };

  // Timer: active while playing
  useEffect(() => {
    if (!isQuizStarted || isCompleted) return;
    const interval = setInterval(() => {
      setSecondsElapsed(prev => prev + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [isQuizStarted, isCompleted]);

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  // Keep selectedOption in sync with answersMap when moving between questions in Exam mode
  useEffect(() => {
    if (feedbackMode === 'end' && currentQuestion) {
      setSelectedOption(answersMap[currentQuestion.id] ?? null);
    }
  }, [currentIndex, feedbackMode, currentQuestion, answersMap]);

  // Handle Option Click
  const handleSelectOption = (optIndex: number) => {
    if (feedbackMode === 'instant' && isAnswerSubmitted) return;

    setSelectedOption(optIndex);

    if (feedbackMode === 'end' && currentQuestion) {
      setAnswersMap(prev => ({
        ...prev,
        [currentQuestion.id]: optIndex,
      }));
    }
  };

  // Instant Mode: Submit answer for current question
  const handleSubmitInstantAnswer = useCallback(() => {
    if (selectedOption === null || isAnswerSubmitted || !currentQuestion) return;

    const isCorrect = selectedOption === currentQuestion.correct_index;
    setIsAnswerSubmitted(true);

    const newAnswer: UserAnswer = {
      questionId: currentQuestion.id,
      selectedIndex: selectedOption,
      isCorrect,
    };

    setUserAnswers(prev => [...prev, newAnswer]);
  }, [selectedOption, isAnswerSubmitted, currentQuestion]);

  // Exam Mode: Submit entire exam and calculate final result
  const handleSubmitExamAtEnd = useCallback(() => {
    const finalAnswers: UserAnswer[] = activeQuestions.map(q => {
      const selected = answersMap[q.id] ?? -1;
      return {
        questionId: q.id,
        selectedIndex: selected,
        isCorrect: selected === q.correct_index,
      };
    });

    const correctCount = finalAnswers.filter(a => a.isCorrect).length;
    const accuracy = Math.round((correctCount / totalQuestions) * 100);
    const missedIds = finalAnswers.filter(a => !a.isCorrect).map(a => a.questionId);

    const attempt = storageService.saveAttempt({
      quizId: quiz.id,
      totalQuestions,
      score: correctCount,
      accuracy,
      timeSpentSeconds: secondsElapsed,
      userAnswers: finalAnswers,
      missedQuestionIds: missedIds,
    });

    setUserAnswers(finalAnswers);
    setCompletedAttempt(attempt);
    setIsCompleted(true);

    // Confetti celebration
    try {
      confetti({
        particleCount: 85,
        spread: 80,
        origin: { y: 0.6 }
      });
    } catch {
      // fallback
    }
  }, [activeQuestions, answersMap, totalQuestions, quiz.id, secondsElapsed]);

  // Instant Mode: Proceed to next question or complete
  const handleNextInstantQuestion = useCallback(() => {
    if (isLastQuestion) {
      const correctCount = userAnswers.filter(a => a.isCorrect).length;
      const accuracy = Math.round((correctCount / totalQuestions) * 100);
      const missedIds = userAnswers.filter(a => !a.isCorrect).map(a => a.questionId);

      const attempt = storageService.saveAttempt({
        quizId: quiz.id,
        totalQuestions,
        score: correctCount,
        accuracy,
        timeSpentSeconds: secondsElapsed,
        userAnswers,
        missedQuestionIds: missedIds,
      });

      setCompletedAttempt(attempt);
      setIsCompleted(true);

      try {
        confetti({
          particleCount: 85,
          spread: 80,
          origin: { y: 0.6 }
        });
      } catch {
        // fallback
      }
    } else {
      setCurrentIndex(prev => prev + 1);
      setSelectedOption(null);
      setIsAnswerSubmitted(false);
    }
  }, [isLastQuestion, userAnswers, totalQuestions, quiz.id, secondsElapsed]);

  // Exam Mode: Navigation between questions
  const handleExamNext = () => {
    if (isLastQuestion) {
      handleSubmitExamAtEnd();
    } else {
      setCurrentIndex(prev => prev + 1);
    }
  };

  const handleExamPrevious = () => {
    if (currentIndex > 0) {
      setCurrentIndex(prev => prev - 1);
    }
  };

  // Keyboard navigation shortcuts (1-4, A-D, Enter, Arrow keys)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isQuizStarted || isCompleted) return;

      // Number keys 1-4 or letters A-D
      if (e.key === '1' || e.key.toLowerCase() === 'a') {
        if (currentQuestion && currentQuestion.options.length > 0) handleSelectOption(0);
      } else if (e.key === '2' || e.key.toLowerCase() === 'b') {
        if (currentQuestion && currentQuestion.options.length > 1) handleSelectOption(1);
      } else if (e.key === '3' || e.key.toLowerCase() === 'c') {
        if (currentQuestion && currentQuestion.options.length > 2) handleSelectOption(2);
      } else if (e.key === '4' || e.key.toLowerCase() === 'd') {
        if (currentQuestion && currentQuestion.options.length > 3) handleSelectOption(3);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (feedbackMode === 'instant') {
          if (!isAnswerSubmitted) {
            if (selectedOption !== null) handleSubmitInstantAnswer();
          } else {
            handleNextInstantQuestion();
          }
        } else {
          // Exam Mode: Move forward on Enter if answered
          if (selectedOption !== null) {
            handleExamNext();
          }
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    isQuizStarted,
    isCompleted,
    feedbackMode,
    isAnswerSubmitted,
    currentQuestion,
    selectedOption,
    handleSubmitInstantAnswer,
    handleNextInstantQuestion,
    isLastQuestion,
  ]);

  // Retake handlers
  const handleRetakeFull = () => {
    setCurrentIndex(0);
    setSelectedOption(null);
    setIsAnswerSubmitted(false);
    setUserAnswers([]);
    setAnswersMap({});
    setSecondsElapsed(0);
    setIsCompleted(false);
    setCompletedAttempt(null);
    setIsQuizStarted(true);
  };

  const handleRetakeMissed = () => {
    if (!completedAttempt || completedAttempt.missedQuestionIds.length === 0) return;
    setCurrentIndex(0);
    setSelectedOption(null);
    setIsAnswerSubmitted(false);
    setUserAnswers([]);
    setAnswersMap({});
    setSecondsElapsed(0);
    setIsCompleted(false);
    setCompletedAttempt(null);
    setIsQuizStarted(true);
  };

  const optionLetters = quizIsArabic ? ['أ', 'ب', 'ج', 'د', 'هـ'] : ['A', 'B', 'C', 'D', 'E'];

  // ==========================================
  // PRE-QUIZ MODE SELECTION OVERLAY (First Screen)
  // ==========================================
  if (!isQuizStarted) {
    return (
      <div
        dir={appIsArabic ? 'rtl' : 'ltr'}
        className={`min-h-screen bg-slate-50 flex flex-col justify-between p-4 sm:p-8 animate-fade-in ${appIsArabic ? 'font-arabic' : 'font-sans'
          }`}
      >
        <header className="max-w-3xl mx-auto w-full flex items-center justify-between">
          <button
            onClick={onExit}
            className="flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs sm:text-sm font-semibold text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <ArrowLeft className={`w-4 h-4 ${appIsArabic ? 'rotate-180' : ''}`} />
            <span>{appIsArabic ? 'خروج' : 'Back'}</span>
          </button>

          <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 border border-blue-200 uppercase tracking-wider">
            {appIsArabic ? 'إعدادات طريقة الاختبار' : 'Quiz Mode Setup'}
          </span>
          <div className="w-12" />
        </header>

        <main className="max-w-xl mx-auto w-full my-auto py-8">
          <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-xl border-2 border-slate-200/90 text-center">
            {/* Header Badge */}
            <div className="w-14 h-14 rounded-2xl bg-blue-50 border border-blue-200 text-blue-600 flex items-center justify-center mx-auto mb-4 shadow-sm">
              <Sparkles className="w-7 h-7" />
            </div>

            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 mb-2">
              {quiz.title}
            </h2>
            <div className="flex items-center justify-center gap-3 text-xs font-semibold text-slate-500 mb-6">
              <span>{totalQuestions} {appIsArabic ? 'أسئلة' : 'Questions'}</span>
              <span>•</span>
              <span className="capitalize">{quiz.difficulty}</span>
              <span>•</span>
              <span>{quizIsArabic ? 'العربية' : 'English'}</span>
            </div>

            {/* Mode Selection Heading */}
            <div className="text-start mb-6">
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-3">
                {appIsArabic ? 'اختر طريقة ظهور النتيجة والتصحيح:' : 'Choose how you want to see your results:'}
              </label>

              <div className="grid grid-cols-1 gap-3.5">
                {/* 1. Instant Feedback Option */}
                <button
                  type="button"
                  onClick={() => handleSetFeedbackMode('instant')}
                  className={`p-4 rounded-2xl border-2 text-start transition-all cursor-pointer flex items-start gap-3.5 ${feedbackMode === 'instant'
                    ? 'border-blue-600 bg-blue-50/70 shadow-md ring-2 ring-blue-500/20'
                    : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                    }`}
                >
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 mt-0.5 ${feedbackMode === 'instant' ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-500'
                      }`}
                  >
                    <Zap className="w-5 h-5 fill-current" />
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center justify-between mb-0.5">
                      <span className="text-sm font-bold text-slate-900">
                        {appIsArabic ? 'معرفة النتيجة فورياً بعد كل سؤال (وضع التدريب)' : 'Instant Feedback (Practice Mode)'}
                      </span>
                      {feedbackMode === 'instant' && (
                        <Check className="w-4 h-4 text-blue-600 stroke-[3]" />
                      )}
                    </div>
                    <p className="text-xs text-slate-500 leading-relaxed">
                      {appIsArabic
                        ? 'تظهر لك الإجابة الصحيحة وتفسير الذكاء الاصطناعي فور الإجابة على كل سؤال لترسيخ المعلومة.'
                        : 'See immediately whether your answer is correct, with instant AI explanation for each question.'}
                    </p>
                  </div>
                </button>

                {/* 2. End of Quiz Option (Exam Mode) */}
                <button
                  type="button"
                  onClick={() => handleSetFeedbackMode('end')}
                  className={`p-4 rounded-2xl border-2 text-start transition-all cursor-pointer flex items-start gap-3.5 ${feedbackMode === 'end'
                    ? 'border-indigo-600 bg-indigo-50/70 shadow-md ring-2 ring-indigo-500/20'
                    : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                    }`}
                >
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 mt-0.5 ${feedbackMode === 'end' ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-500'
                      }`}
                  >
                    <GraduationCap className="w-5 h-5" />
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center justify-between mb-0.5">
                      <span className="text-sm font-bold text-slate-900">
                        {appIsArabic ? 'معرفة النتيجة في النهاية (وضع الاختبار الفعلي)' : 'Results at the End (Exam Mode)'}
                      </span>
                      {feedbackMode === 'end' && (
                        <Check className="w-4 h-4 text-indigo-600 stroke-[3]" />
                      )}
                    </div>
                    <p className="text-xs text-slate-500 leading-relaxed">
                      {appIsArabic
                        ? 'أجب على جميع الأسئلة دون معرفة الإجابات، وستظهر النتيجة الكاملة وتصحيح كافة الأسئلة في النهاية.'
                        : 'Answer all questions undisturbed. Your full score and detailed question review appear at the end.'}
                    </p>
                  </div>
                </button>
              </div>
            </div>

            {/* Launch Button */}
            <button
              onClick={() => setIsQuizStarted(true)}
              className="w-full inline-flex items-center justify-center gap-2 py-3.5 px-6 rounded-2xl text-sm font-bold bg-blue-600 hover:bg-blue-700 text-white shadow-md shadow-blue-200 transition-all hover:scale-[1.02] active:scale-[0.98] cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              <span>{appIsArabic ? 'ابدأ الاختبار الآن' : 'Start Quiz Now'}</span>
            </button>
          </div>
        </main>

        <footer className="text-center text-xs text-slate-400">
          SmartQuiz AI • Inspired by Quizgecko's focus layout
        </footer>
      </div>
    );
  }

  // ==========================================
  // COMPLETED SCREEN WITH QUESTION REVIEW
  // ==========================================
  if (isCompleted && completedAttempt) {
    const hasMissed = completedAttempt.missedQuestionIds.length > 0;

    // Filter review questions
    const reviewedQuestions = activeQuestions.filter(q => {
      const ans = userAnswers.find(a => a.questionId === q.id);
      if (reviewFilter === 'incorrect') return ans && !ans.isCorrect;
      if (reviewFilter === 'correct') return ans && ans.isCorrect;
      return true;
    });

    return (
      <div
        dir={appIsArabic ? 'rtl' : 'ltr'}
        className={`min-h-screen bg-slate-50 flex flex-col justify-between animate-slide-up-fade ${appIsArabic ? 'font-arabic' : 'font-sans'
          }`}
      >
        {/* Top bar */}
        <header className="sticky top-0 z-20 bg-white/95 backdrop-blur-md border-b border-slate-200/80 px-4 sm:px-8 py-3.5 flex items-center justify-between">
          <button
            onClick={onExit}
            className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-slate-600 hover:text-slate-900 transition-colors cursor-pointer"
          >
            <ArrowLeft className={`w-4 h-4 ${appIsArabic ? 'rotate-180' : ''}`} />
            <span>{appIsArabic ? 'العودة للمادة' : 'Back to Subject'}</span>
          </button>
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 uppercase tracking-wider">
              {feedbackMode === 'end'
                ? (appIsArabic ? 'وضع الاختبار النهائي' : 'Exam Mode')
                : (appIsArabic ? 'وضع التدريب الفوري' : 'Practice Mode')}
            </span>
          </div>
          <div className="w-12" />
        </header>

        {/* Results Container */}
        <main className="max-w-3xl mx-auto px-4 py-8 sm:py-12 w-full text-center space-y-8">
          {/* Radial score ring */}
          <div className="relative inline-flex items-center justify-center">
            <div
              className={`w-36 h-36 sm:w-44 sm:h-44 rounded-full flex flex-col items-center justify-center p-4 border-8 shadow-xl ${completedAttempt.accuracy >= 80
                ? 'bg-emerald-50 border-emerald-500 text-emerald-950 shadow-emerald-100'
                : completedAttempt.accuracy >= 50
                  ? 'bg-amber-50 border-amber-500 text-amber-950 shadow-amber-100'
                  : 'bg-rose-50 border-rose-500 text-rose-950 shadow-rose-100'
                }`}
            >
              <span className="text-4xl sm:text-6xl font-black tracking-tight">
                {completedAttempt.accuracy}%
              </span>
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500 mt-1">
                {completedAttempt.score} / {completedAttempt.totalQuestions} {appIsArabic ? 'صحيحة' : 'Correct'}
              </span>
            </div>
          </div>

          <div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mb-2">
              {completedAttempt.accuracy >= 80
                ? (appIsArabic ? 'أداء استثنائي رائع! 🏆' : 'Outstanding Mastery! 🏆')
                : completedAttempt.accuracy >= 50
                  ? (appIsArabic ? 'عمل جيد! بداية ممتازة 👏' : 'Great Effort! Keep Going 👏')
                  : (appIsArabic ? 'تحتاج إلى مراجعة إضافية 📚' : 'Review Needed — Try Again 📚')}
            </h2>
            <p className="text-sm sm:text-base text-slate-600 max-w-md mx-auto">
              {appIsArabic
                ? `لقد أكملت اختبار "${quiz.title}" في ${formatTime(completedAttempt.timeSpentSeconds)} دقيقة.`
                : `You completed "${quiz.title}" in ${formatTime(completedAttempt.timeSpentSeconds)}.`}
            </p>
          </div>

          {/* Metrics Grid */}
          <div className="grid grid-cols-3 gap-3 sm:gap-4 max-w-lg mx-auto">
            <div className="p-4 rounded-2xl bg-white border border-slate-200/80 shadow-sm text-center">
              <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider block mb-1">
                {appIsArabic ? 'الصحيحة' : 'Correct'}
              </span>
              <span className="text-xl sm:text-2xl font-black text-emerald-600">
                {completedAttempt.score}
              </span>
            </div>

            <div className="p-4 rounded-2xl bg-white border border-slate-200/80 shadow-sm text-center">
              <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider block mb-1">
                {appIsArabic ? 'الخاطئة' : 'Incorrect'}
              </span>
              <span className="text-xl sm:text-2xl font-black text-rose-600">
                {completedAttempt.totalQuestions - completedAttempt.score}
              </span>
            </div>

            <div className="p-4 rounded-2xl bg-white border border-slate-200/80 shadow-sm text-center">
              <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider block mb-1">
                {appIsArabic ? 'الوقت' : 'Time'}
              </span>
              <span className="text-xl sm:text-2xl font-black text-blue-600">
                {formatTime(completedAttempt.timeSpentSeconds)}
              </span>
            </div>
          </div>

          {/* Action CTAs */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            {hasMissed && (
              <button
                onClick={handleRetakeMissed}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl text-sm font-bold bg-amber-600 hover:bg-amber-700 text-white shadow-md shadow-amber-200 transition-all hover:scale-[1.02] cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>
                  {appIsArabic
                    ? `إعادة الأسئلة الخاطئة فقط (${completedAttempt.missedQuestionIds.length})`
                    : `Retake Missed Questions (${completedAttempt.missedQuestionIds.length})`}
                </span>
              </button>
            )}

            <button
              onClick={handleRetakeFull}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl text-sm font-bold bg-slate-900 hover:bg-slate-800 text-white shadow-md shadow-slate-300 transition-all hover:scale-[1.02] cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>{appIsArabic ? 'إعادة الاختبار بالكامل' : 'Retake Full Quiz'}</span>
            </button>

            <button
              onClick={() => onViewSummary(quiz)}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl text-sm font-bold bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 transition-all shadow-sm cursor-pointer"
            >
              <BookOpen className="w-4 h-4 text-blue-600" />
              <span>{appIsArabic ? 'ملخص المحاضرة' : 'Lecture Summary'}</span>
            </button>
          </div>

          {/* ======================================================== */}
          {/* DETAILED QUESTION-BY-QUESTION REVIEW & EXPLANATIONS */}
          {/* ======================================================== */}
          <div className="pt-8 border-t border-slate-200 text-start space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  {appIsArabic ? 'مراجعة وتصحيح جميع الأسئلة' : 'Comprehensive Question Review'}
                </h3>
                <p className="text-xs text-slate-500">
                  {appIsArabic
                    ? 'راجع إجاباتك مقارنة بالإجابات الصحيحة مع تفسير الذكاء الاصطناعي لكل سؤال.'
                    : 'Check your answers alongside correct choices and AI explanations.'}
                </p>
              </div>

              {/* Filter Tabs */}
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl text-xs font-bold self-start sm:self-auto">
                <button
                  onClick={() => setReviewFilter('all')}
                  className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${reviewFilter === 'all' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-900'
                    }`}
                >
                  {appIsArabic ? 'الكل' : 'All'} ({totalQuestions})
                </button>
                <button
                  onClick={() => setReviewFilter('incorrect')}
                  className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${reviewFilter === 'incorrect' ? 'bg-rose-600 text-white shadow-sm' : 'text-slate-500 hover:text-slate-900'
                    }`}
                >
                  {appIsArabic ? 'الخاطئة' : 'Incorrect'} ({completedAttempt.missedQuestionIds.length})
                </button>
                <button
                  onClick={() => setReviewFilter('correct')}
                  className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${reviewFilter === 'correct' ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-500 hover:text-slate-900'
                    }`}
                >
                  {appIsArabic ? 'الصحيحة' : 'Correct'} ({completedAttempt.score})
                </button>
              </div>
            </div>

            {/* Questions List */}
            <div className="space-y-4">
              {reviewedQuestions.map((q, qIndex) => {
                const userAns = userAnswers.find(a => a.questionId === q.id);
                const isCorrect = userAns ? userAns.isCorrect : false;
                const userSelectedIdx = userAns ? userAns.selectedIndex : -1;

                return (
                  <div
                    key={q.id}
                    className={`p-5 sm:p-6 rounded-3xl bg-white border-2 shadow-sm space-y-4 ${isCorrect ? 'border-emerald-200' : 'border-rose-200'
                      }`}
                  >
                    {/* Question Header */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold px-2 py-0.5 rounded-md bg-slate-100 text-slate-700">
                          {appIsArabic ? `سؤال ${qIndex + 1}` : `Q ${qIndex + 1}`}
                        </span>
                        {isCorrect ? (
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                            {appIsArabic ? 'إجابة صحيحة' : 'Correct'}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-rose-700 bg-rose-50 px-2 py-0.5 rounded-full border border-rose-200">
                            <XCircle className="w-3.5 h-3.5 text-rose-600" />
                            {appIsArabic ? 'إجابة خاطئة' : 'Incorrect'}
                          </span>
                        )}
                      </div>
                    </div>

                    <h4 className="text-base sm:text-lg font-bold text-slate-900">
                      {q.question_text}
                    </h4>

                    {/* Options Breakdown */}
                    <div className="space-y-2">
                      {q.options.map((opt, optIdx) => {
                        const isUserChoice = userSelectedIdx === optIdx;
                        const isRealCorrect = q.correct_index === optIdx;

                        let rowStyle = 'border-slate-100 bg-slate-50/50 text-slate-600';
                        let badgeStyle = 'bg-slate-200 text-slate-700';

                        if (isRealCorrect) {
                          rowStyle = 'border-emerald-300 bg-emerald-50/80 text-emerald-950 font-semibold';
                          badgeStyle = 'bg-emerald-600 text-white';
                        } else if (isUserChoice && !isRealCorrect) {
                          rowStyle = 'border-rose-300 bg-rose-50/80 text-rose-950 font-semibold';
                          badgeStyle = 'bg-rose-600 text-white';
                        }

                        return (
                          <div
                            key={optIdx}
                            className={`p-3 sm:p-3.5 rounded-xl border flex items-center justify-between gap-3 text-xs sm:text-sm ${rowStyle}`}
                          >
                            <div className="flex items-center gap-3">
                              <span className={`w-6 h-6 rounded-lg text-xs font-bold flex items-center justify-center flex-shrink-0 ${badgeStyle}`}>
                                {optionLetters[optIdx]}
                              </span>
                              <span>{opt}</span>
                            </div>

                            <div className="flex items-center gap-2">
                              {isUserChoice && !isRealCorrect && (
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-100 text-rose-700">
                                  {appIsArabic ? 'اختيارك' : 'Your Choice'}
                                </span>
                              )}
                              {isRealCorrect && (
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                                  {isUserChoice
                                    ? (appIsArabic ? 'اختيارك الصحيح ✓' : 'Your Choice ✓')
                                    : (appIsArabic ? 'الإجابة النموذجية' : 'Correct Answer')}
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* AI Explanation Box */}
                    <div className="p-4 rounded-2xl bg-blue-50/50 border border-blue-200/80 text-xs sm:text-sm text-blue-950">
                      <div className="flex items-center gap-1.5 font-bold text-blue-900 mb-1">
                        <Sparkles className="w-3.5 h-3.5 text-blue-600" />
                        <span>{appIsArabic ? 'تفسير الذكاء الاصطناعي:' : 'AI Explanation:'}</span>
                      </div>
                      <p className="leading-relaxed m-0 text-slate-700">
                        {q.explanation}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </main>

        <div className="p-6 text-center text-xs text-slate-400">
          SmartQuiz AI • Inspired by Quizgecko's focus layout
        </div>
      </div>
    );
  }

  // ==========================================
  // ACTIVE QUIZ INTERFACE
  // ==========================================
  return (
    <div
      dir={quizIsArabic ? 'rtl' : 'ltr'}
      className={`min-h-screen bg-slate-50 flex flex-col justify-between selection:bg-blue-600 selection:text-white ${quizIsArabic ? 'font-arabic' : 'font-sans'
        }`}
    >
      {/* 1. TOP HEADER BAR */}
      <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-slate-200/80 px-4 sm:px-8 py-3.5">
        <div className="max-w-4xl mx-auto flex items-center justify-between gap-4">
          {/* Exit Button */}
          <button
            onClick={onExit}
            className="flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs sm:text-sm font-semibold text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
            title={quizIsArabic ? 'مغادرة الاختبار' : 'Exit Quiz'}
          >
            <ArrowLeft className={`w-4 h-4 ${quizIsArabic ? 'rotate-180' : ''}`} />
            <span className="hidden sm:inline">{quizIsArabic ? 'خروج' : 'Exit'}</span>
          </button>

          {/* Central Progress Bar & Counter */}
          <div className="flex-1 max-w-xs sm:max-w-md flex flex-col items-center gap-1.5">
            <div className="w-full bg-slate-100 rounded-full h-2.5 overflow-hidden p-0.5 border border-slate-200/60">
              <div
                className="bg-gradient-to-r from-blue-500 to-indigo-600 h-full rounded-full transition-all duration-300 ease-out"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
            <div className="text-[11px] sm:text-xs font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-2">
              <span>
                {quizIsArabic
                  ? `السؤال ${currentIndex + 1} من ${totalQuestions}`
                  : `Question ${currentIndex + 1} of ${totalQuestions}`}
              </span>
              {filterQuestionIds && (
                <span className="bg-amber-100 text-amber-800 text-[10px] font-bold px-1.5 py-0.2 rounded-md">
                  {quizIsArabic ? 'وضع الأخطاء' : 'Missed Review'}
                </span>
              )}
            </div>
          </div>

          {/* Right Controls: Mode Switcher Pill + Timer */}
          <div className="flex items-center gap-2">
            {/* Feedback Mode Switcher Pill */}
            <div className="flex items-center p-0.5 rounded-xl bg-slate-100 border border-slate-200 text-xs font-bold">
              <button
                type="button"
                onClick={() => handleSetFeedbackMode('instant')}
                className={`flex items-center gap-1 px-2.5 py-1 rounded-lg transition-all cursor-pointer ${feedbackMode === 'instant'
                  ? 'bg-white text-blue-700 shadow-sm'
                  : 'text-slate-500 hover:text-slate-800'
                  }`}
                title={quizIsArabic ? 'معرفة النتيجة فورياً بعد كل سؤال' : 'Instant feedback after each question'}
              >
                <Zap className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                <span className="hidden md:inline">{quizIsArabic ? 'فوري' : 'Instant'}</span>
              </button>
              <button
                type="button"
                onClick={() => handleSetFeedbackMode('end')}
                className={`flex items-center gap-1 px-2.5 py-1 rounded-lg transition-all cursor-pointer ${feedbackMode === 'end'
                  ? 'bg-white text-indigo-700 shadow-sm'
                  : 'text-slate-500 hover:text-slate-800'
                  }`}
                title={quizIsArabic ? 'معرفة النتيجة في النهاية بعد إنهاء الاختبار' : 'Show results at the end'}
              >
                <GraduationCap className="w-3.5 h-3.5 text-indigo-500" />
                <span className="hidden md:inline">{quizIsArabic ? 'في النهاية' : 'At End'}</span>
              </button>
            </div>

            {/* Timer */}
            <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-slate-100 text-slate-600 text-xs font-mono font-medium">
              <Clock className="w-3.5 h-3.5 text-slate-400" />
              <span>{formatTime(secondsElapsed)}</span>
            </div>

            {/* Summary Modal Button */}
            <button
              onClick={() => onViewSummary(quiz)}
              className="p-2 rounded-xl text-slate-400 hover:text-blue-600 hover:bg-blue-50 transition-colors cursor-pointer"
              title={quizIsArabic ? 'فتح ملخص المحاضرة' : 'Open Lecture Summary'}
            >
              <BookOpen className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* 2. CENTRAL QUESTION CARD */}
      <main className="flex-1 max-w-3xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-10 flex flex-col justify-center animate-quiz-slide-in">
        <div>
          {/* Question Category & Title */}
          <div className="mb-6 sm:mb-8 text-start">
            <div className="flex items-center gap-2 mb-3">
              <span className="inline-block text-xs font-bold text-blue-600 bg-blue-50 px-2.5 py-1 rounded-lg uppercase tracking-wider border border-blue-100">
                {quiz.title}
              </span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                {feedbackMode === 'end'
                  ? (quizIsArabic ? 'وضع الاختبار (النتيجة في النهاية)' : 'Exam Mode (Result at end)')
                  : (quizIsArabic ? 'وضع التدريب (نتيجة فورية)' : 'Practice Mode (Instant result)')}
              </span>
            </div>

            <h1 className="text-xl sm:text-2xl md:text-3xl font-extrabold text-slate-900 leading-snug tracking-tight">
              {currentQuestion.question_text}
            </h1>
          </div>

          {/* 3. ANSWER OPTION CARDS */}
          <div className="space-y-3 sm:space-y-3.5">
            {currentQuestion.options.map((optionText, optIndex) => {
              const letter = optionLetters[optIndex] || `${optIndex + 1}`;
              const isSelected = selectedOption === optIndex;
              const isCorrectAnswer = optIndex === currentQuestion.correct_index;

              let cardClasses = 'border-slate-200/90 bg-white hover:border-slate-300 hover:shadow-md hover:scale-[1.01]';
              let badgeClasses = 'bg-slate-100 text-slate-700 border-slate-200 group-hover:bg-slate-200';
              let textClasses = 'text-slate-800';
              let animationClass = '';

              if (feedbackMode === 'end') {
                // Exam Mode: ONLY show selected state in blue, never show green/red during test!
                if (isSelected) {
                  cardClasses = 'border-blue-600 bg-blue-50/60 shadow-md ring-2 ring-blue-500/20';
                  badgeClasses = 'bg-blue-600 text-white border-blue-600';
                  textClasses = 'text-blue-950 font-bold';
                  animationClass = 'animate-answer-pop';
                }
              } else {
                // Instant Feedback Mode
                if (!isAnswerSubmitted) {
                  if (isSelected) {
                    cardClasses = 'border-blue-600 bg-blue-50/50 shadow-md ring-2 ring-blue-500/20';
                    badgeClasses = 'bg-blue-600 text-white border-blue-600';
                    textClasses = 'text-blue-950 font-semibold';
                    animationClass = 'animate-answer-pop';
                  }
                } else {
                  if (isCorrectAnswer) {
                    cardClasses = 'border-emerald-500 bg-emerald-50/70 shadow-md ring-2 ring-emerald-500/20';
                    badgeClasses = 'bg-emerald-600 text-white border-emerald-600';
                    textClasses = 'text-emerald-950 font-semibold';
                  } else if (isSelected && !isCorrectAnswer) {
                    cardClasses = 'border-rose-500 bg-rose-50/70 shadow-md ring-2 ring-rose-500/20';
                    badgeClasses = 'bg-rose-600 text-white border-rose-600';
                    textClasses = 'text-rose-950 font-semibold';
                    animationClass = 'animate-answer-nudge';
                  } else {
                    cardClasses = 'border-slate-200/50 bg-white/50 opacity-60';
                  }
                }
              }

              return (
                <button
                  key={optIndex}
                  disabled={feedbackMode === 'instant' && isAnswerSubmitted}
                  onClick={() => handleSelectOption(optIndex)}
                  className={`w-full text-start p-4 sm:p-5 rounded-2xl border-2 transition-all duration-200 flex items-center justify-between group focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 cursor-pointer ${cardClasses} ${animationClass}`}
                >
                  <div className="flex items-center gap-3.5 sm:gap-4 flex-1">
                    {/* Badge / Key indicator */}
                    <span
                      className={`w-8 h-8 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center border transition-all flex-shrink-0 ${badgeClasses}`}
                    >
                      {letter}
                    </span>

                    {/* Option Text */}
                    <span className={`text-base sm:text-lg leading-relaxed ${textClasses}`}>
                      {optionText}
                    </span>
                  </div>

                  {/* Right Status Icon */}
                  <div className="flex items-center gap-2 flex-shrink-0 ms-3">
                    {feedbackMode === 'instant' && isAnswerSubmitted ? (
                      isCorrectAnswer ? (
                        <CheckCircle2 className="w-5 h-5 sm:w-6 sm:h-6 text-emerald-600 animate-slide-up-fade" />
                      ) : isSelected ? (
                        <XCircle className="w-5 h-5 sm:w-6 sm:h-6 text-rose-600 animate-slide-up-fade" />
                      ) : null
                    ) : (
                      <span className="hidden sm:inline-block text-[11px] font-mono text-slate-300 group-hover:text-slate-400">
                        {optIndex + 1}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {/* 4. EXPLANATION / FEEDBACK DRAWER (Instant Mode only) */}
          {feedbackMode === 'instant' && isAnswerSubmitted && (
            <div
              className={`mt-6 p-5 sm:p-6 rounded-2xl border text-start animate-slide-up-fade ${selectedOption === currentQuestion.correct_index
                ? 'bg-emerald-50/80 border-emerald-200 text-emerald-950'
                : 'bg-rose-50/80 border-rose-200 text-rose-950'
                }`}
            >
              <div className="flex items-center gap-2.5 mb-2 font-bold text-sm sm:text-base">
                {selectedOption === currentQuestion.correct_index ? (
                  <>
                    <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                    <span>{quizIsArabic ? 'إجابة صحيحة! أحسنت 🎯' : 'Correct Answer! Great Job 🎯'}</span>
                  </>
                ) : (
                  <>
                    <AlertTriangle className="w-5 h-5 text-rose-600" />
                    <span>{quizIsArabic ? 'إجابة غير صحيحة 💡' : 'Not quite right 💡'}</span>
                  </>
                )}
              </div>
              <p className="text-xs sm:text-sm text-slate-700 leading-relaxed m-0 font-normal">
                {currentQuestion.explanation}
              </p>
            </div>
          )}
        </div>
      </main>

      {/* 5. BOTTOM NAVIGATION BAR */}
      <footer className="sticky bottom-0 bg-white/95 backdrop-blur-md border-t border-slate-200/80 py-3.5 px-4 sm:px-8 z-20">
        <div className="max-w-3xl mx-auto flex items-center justify-between gap-4">
          {/* Shortcuts hint */}
          <div className="hidden sm:flex items-center gap-2 text-xs text-slate-400">
            {feedbackMode === 'end' ? (
              <span>{quizIsArabic ? 'اختر الإجابة (1-4) واضغط التالي للمتابعة' : 'Select an option (1-4) and click Next'}</span>
            ) : !isAnswerSubmitted ? (
              <span>{quizIsArabic ? 'اضغط 1-4 للاختيار، ثم Enter للتأكيد' : 'Press 1-4 to select, Enter to submit'}</span>
            ) : (
              <span>{quizIsArabic ? 'اضغط Enter للمتابعة' : 'Press Enter ↵ to continue'}</span>
            )}
          </div>

          {/* Action Buttons */}
          <div className="w-full sm:w-auto flex items-center justify-between sm:justify-end gap-3">
            {/* Exam Mode: Previous Question Button */}
            {feedbackMode === 'end' && currentIndex > 0 && (
              <button
                onClick={handleExamPrevious}
                className="inline-flex items-center gap-1.5 px-4 py-3 rounded-2xl text-xs sm:text-sm font-bold border border-slate-200 hover:bg-slate-100 text-slate-700 transition-all cursor-pointer"
              >
                <ChevronLeft className={`w-4 h-4 ${quizIsArabic ? 'rotate-180' : ''}`} />
                <span>{quizIsArabic ? 'السابق' : 'Previous'}</span>
              </button>
            )}

            {feedbackMode === 'end' ? (
              /* Exam Mode Next / Complete Button */
              <button
                onClick={handleExamNext}
                disabled={selectedOption === null}
                className="inline-flex items-center justify-center gap-2 px-8 py-3 rounded-2xl text-sm font-bold bg-blue-600 hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed text-white shadow-md shadow-blue-200 transition-all hover:scale-[1.02] active:scale-[0.98] cursor-pointer"
              >
                <span>
                  {isLastQuestion
                    ? (quizIsArabic ? 'إنهاء الاختبار وعرض النتيجة' : 'Submit Exam & View Results')
                    : (quizIsArabic ? 'السؤال التالي' : 'Next Question')}
                </span>
                <ArrowRight className={`w-4 h-4 ${quizIsArabic ? 'rotate-180' : ''}`} />
              </button>
            ) : !isAnswerSubmitted ? (
              /* Instant Mode Submit Button */
              <button
                onClick={handleSubmitInstantAnswer}
                disabled={selectedOption === null}
                className="inline-flex items-center justify-center gap-2 px-8 py-3 rounded-2xl text-sm font-bold bg-blue-600 hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed text-white shadow-md shadow-blue-200 transition-all hover:scale-[1.02] active:scale-[0.98] cursor-pointer"
              >
                <span>{quizIsArabic ? 'تأكيد الإجابة' : 'Submit Answer'}</span>
              </button>
            ) : (
              /* Instant Mode Next Question Button */
              <button
                onClick={handleNextInstantQuestion}
                className="inline-flex items-center justify-center gap-2 px-8 py-3 rounded-2xl text-sm font-bold bg-slate-900 hover:bg-slate-800 text-white shadow-md shadow-slate-200 transition-all hover:scale-[1.02] active:scale-[0.98] cursor-pointer"
              >
                <span>
                  {isLastQuestion
                    ? (quizIsArabic ? 'عرض النتيجة النهائية' : 'View Results')
                    : (quizIsArabic ? 'السؤال التالي' : 'Next Question')}
                </span>
                <ArrowRight className={`w-4 h-4 ${quizIsArabic ? 'rotate-180' : ''}`} />
              </button>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
};
