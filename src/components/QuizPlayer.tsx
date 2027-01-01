import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  XCircle,
  Clock,
  RotateCcw,
  BookOpen,
  Shuffle,
  Zap,
  GraduationCap,
  ChevronLeft,
  Flag,
  Pause,
  Play,
  LayoutGrid,
  Layers,
  Settings,
  Tag,
  ListOrdered,
  Square,
  PenTool,
  Highlighter,
  Eraser,
  Check,
  Eye,
  EyeOff,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import type { Quiz, Question, UserAnswer, QuizAttempt, FeedbackMode, DrawingStroke } from '../types/quiz';
import { storageService } from '../services/storage';
import { saveGuestAttempt } from '../services/shareService';
import { mistakeBank, createFlashcardsFromQuestions } from '../services/mistakeBank';
import { QuestionDrawingCanvas } from './QuestionDrawingCanvas';
import { renderHighlightedText } from '../utils/keywordHighlight';

interface QuizPlayerProps {
  quiz: Quiz;
  filterQuestionIds?: string[];
  initialMode?: FeedbackMode;
  initialShuffle?: boolean;
  initialShuffleOptions?: boolean;
  initialTimeLimitMinutes?: number;
  lockMode?: boolean;
  guestMode?: boolean;
  guestName?: string;
  shareCode?: string;
  onGuestAttemptSaved?: (attempt: QuizAttempt) => void;
  onRetakeSameConfig?: () => void;
  onExit: () => void;
  onViewSummary: (quiz: Quiz) => void;
  isArabic: boolean;
}

export const QuizPlayer: React.FC<QuizPlayerProps> = ({
  quiz,
  filterQuestionIds,
  initialMode,
  initialShuffle = false,
  initialShuffleOptions = false,
  initialTimeLimitMinutes,
  lockMode = false,
  guestMode = false,
  guestName,
  shareCode,
  onGuestAttemptSaved,
  onRetakeSameConfig,
  onExit,
  onViewSummary,
  isArabic: appIsArabic,
}) => {
  const quizIsArabic = quiz.language === 'ar';

  const progressStorageKey = !guestMode && !filterQuestionIds ? `cequ_active_quiz_progress_${quiz.id}` : null;

  const savedProgress = useMemo(() => {
    if (!progressStorageKey) return null;
    try {
      const raw = localStorage.getItem(progressStorageKey);
      if (!raw) return null;
      return JSON.parse(raw) as {
        currentIndex?: number;
        answersMap?: Record<string, number>;
        userAnswers?: UserAnswer[];
        secondsElapsed?: number;
        feedbackMode?: FeedbackMode;
        strokesByQuestion?: Record<string, DrawingStroke[]>;
      };
    } catch {
      return null;
    }
  }, [progressStorageKey]);

  // Read saved feedback mode or default to initialMode or 'instant'
  const [feedbackMode, setFeedbackMode] = useState<FeedbackMode>(() => {
    if (savedProgress?.feedbackMode) return savedProgress.feedbackMode;
    if (initialMode) return initialMode;
    const saved = localStorage.getItem('smartquiz_feedback_mode');
    return (saved === 'end' || saved === 'instant') ? saved : 'instant';
  });

  // Default immediately into active quiz (no blocking pre-quiz screen)
  const [isShuffled, setIsShuffled] = useState(initialShuffle);
  const [shuffleSeed, setShuffleSeed] = useState(0);

  // Timer Configuration State: Untimed (0), 10, 20, 30, or custom minutes
  const [timeLimitMinutes, setTimeLimitMinutes] = useState<number>(() => {
    return initialTimeLimitMinutes && initialTimeLimitMinutes > 0 ? initialTimeLimitMinutes : 0;
  });
  const [showTimerSelector, setShowTimerSelector] = useState<boolean>(false);
  const [customMinutesInput, setCustomMinutesInput] = useState<string>('20');

  // Filter questions if in "mistakes only" mode
  const baseQuestions: Question[] = useMemo(() => {
    let list = quiz.questions;
    if (filterQuestionIds && filterQuestionIds.length > 0) {
      list = list.filter(q => filterQuestionIds.includes(q.id));
    }
    if (!initialShuffleOptions) return list;
    return list.map(q => {
      if (q.question_type === 'true_false' || q.options.length === 2) return q;
      const indexed = q.options.map((text, idx) => ({ text, isCorrect: idx === q.correct_index }));
      for (let i = indexed.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [indexed[i], indexed[j]] = [indexed[j], indexed[i]];
      }
      return {
        ...q,
        options: indexed.map(o => o.text),
        correct_index: Math.max(0, indexed.findIndex(o => o.isCorrect)),
      };
    });
  }, [quiz.questions, filterQuestionIds, initialShuffleOptions]);

  // Active questions with optional shuffle
  const activeQuestions: Question[] = useMemo(() => {
    if (!isShuffled) return baseQuestions;
    const copy = [...baseQuestions];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }, [baseQuestions, isShuffled, shuffleSeed]);

  const [currentIndex, setCurrentIndex] = useState(() => {
    const idx = savedProgress?.currentIndex ?? 0;
    return idx >= 0 && idx < baseQuestions.length ? idx : 0;
  });

  // For Exam Mode: stores selected option index per question
  const [answersMap, setAnswersMap] = useState<Record<string, number>>(
    () => savedProgress?.answersMap ?? {}
  );

  // For Instant Mode: stores single question state
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [isAnswerSubmitted, setIsAnswerSubmitted] = useState(false);
  const [userAnswers, setUserAnswers] = useState<UserAnswer[]>(
    () => savedProgress?.userAnswers ?? []
  );

  // P1 Controls: Pause, Navigator Grid, Flags, Exit Confirm, Per-Question Time, Shortcut Hint
  const [isPaused, setIsPaused] = useState(false);
  const [showNavigator, setShowNavigator] = useState(false);
  const [showExitConfirm, setShowExitConfirm] = useState(false);
  const [flaggedIds, setFlaggedIds] = useState<string[]>(() =>
    guestMode ? [] : mistakeBank.getFlaggedIds()
  );
  const [perQuestionTimeMs, setPerQuestionTimeMs] = useState<Record<string, number>>({});
  const questionEnteredAtRef = React.useRef<number>(Date.now());
  const [flashcardsCreatedMsg, setFlashcardsCreatedMsg] = useState<string | null>(null);
  const [showShortcutHint, setShowShortcutHint] = useState<boolean>(() => {
    try {
      return !localStorage.getItem('cequ_shortcut_hint_seen');
    } catch {
      return false;
    }
  });

  // P1.5 & P2 Controls: Drawing Mode, Normalized Strokes, In-Quiz Settings, Keyword Hint & Inline Bsmaja Editor
  const [isDrawingMode, setIsDrawingMode] = useState(false);
  const [drawTool, setDrawTool] = useState<'pen' | 'highlighter' | 'eraser'>('pen');
  const [drawColor, setDrawColor] = useState<string>('#ef4444');
  const [showAllStrokes, setShowAllStrokes] = useState(true);
  const [strokesByQuestion, setStrokesByQuestion] = useState<Record<string, DrawingStroke[]>>(
    () => savedProgress?.strokesByQuestion ?? {}
  );
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [displayMode, setDisplayMode] = useState<'single' | 'scroll'>(() => {
    try {
      const saved = localStorage.getItem('cequ_quiz_display_mode');
      return saved === 'scroll' ? 'scroll' : 'single';
    } catch {
      return 'single';
    }
  });
  const handleSetDisplayMode = (next: 'single' | 'scroll') => {
    setDisplayMode(next);
    try {
      localStorage.setItem('cequ_quiz_display_mode', next);
    } catch {}
  };
  const [showKeywordHint, setShowKeywordHint] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('cequ_show_keyword_hint');
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });
  const [editingKeywordForId, setEditingKeywordForId] = useState<string | null>(null);
  const [kwQuestion, setKwQuestion] = useState('');
  const [kwAnswer, setKwAnswer] = useState('');
  const [kwLink, setKwLink] = useState('');
  const [kwColor, setKwColor] = useState('#f59e0b');
  const [localKeywordOverrides, setLocalKeywordOverrides] = useState<
    Record<string, Question['keyword_hint']>
  >({});

  // Timer and Completion state
  const [secondsElapsed, setSecondsElapsed] = useState(
    () => savedProgress?.secondsElapsed ?? 0
  );
  const [isCompleted, setIsCompleted] = useState(false);
  const [completedAttempt, setCompletedAttempt] = useState<QuizAttempt | null>(null);

  // Auto-save mid-quiz progress on every change, clear on completion
  useEffect(() => {
    if (!progressStorageKey) return;
    if (isCompleted) {
      try {
        localStorage.removeItem(progressStorageKey);
      } catch {}
      return;
    }
    try {
      localStorage.setItem(
        progressStorageKey,
        JSON.stringify({
          currentIndex,
          answersMap,
          userAnswers,
          secondsElapsed,
          feedbackMode,
          strokesByQuestion,
          questionIds: activeQuestions.map(q => q.id),
        })
      );
    } catch {}
  }, [progressStorageKey, isCompleted, currentIndex, answersMap, userAnswers, secondsElapsed, feedbackMode, strokesByQuestion, activeQuestions]);

  // Remaining Countdown Seconds (for pressure timer)
  const remainingSeconds = useMemo(() => {
    if (timeLimitMinutes <= 0) return 0;
    return Math.max(0, timeLimitMinutes * 60 - secondsElapsed);
  }, [timeLimitMinutes, secondsElapsed]);

  const isTimeExpiringSoon = timeLimitMinutes > 0 && remainingSeconds <= 120 && remainingSeconds > 30;
  const isTimeCritical = timeLimitMinutes > 0 && remainingSeconds <= 30;

  // Review filter tab in completion screen
  const [reviewFilter, setReviewFilter] = useState<'all' | 'incorrect' | 'correct'>('all');

  const currentQuestion = activeQuestions[currentIndex];
  const totalQuestions = activeQuestions.length;
  const answeredCount = useMemo(() => {
    if (feedbackMode === 'end') {
      return activeQuestions.filter(q => answersMap[q.id] !== undefined).length;
    }
    return userAnswers.length;
  }, [feedbackMode, activeQuestions, answersMap, userAnswers]);
  const progressPercent =
    totalQuestions > 0
      ? displayMode === 'scroll'
        ? Math.round((answeredCount / totalQuestions) * 100)
        : Math.round(((currentIndex + (isAnswerSubmitted ? 1 : 0)) / totalQuestions) * 100)
      : 0;
  const isLastQuestion = currentIndex === totalQuestions - 1;

  // Track time spent on each question
  useEffect(() => {
    questionEnteredAtRef.current = Date.now();
    return () => {
      if (currentQuestion && !isPaused && !isCompleted) {
        const delta = Date.now() - questionEnteredAtRef.current;
        if (delta > 0 && delta < 3600000) {
          setPerQuestionTimeMs(prev => ({
            ...prev,
            [currentQuestion.id]: (prev[currentQuestion.id] || 0) + delta,
          }));
        }
      }
    };
  }, [currentIndex, currentQuestion?.id, isPaused, isCompleted]);

  const handleToggleFlag = useCallback((qId: string) => {
    if (guestMode) {
      setFlaggedIds(prev => (prev.includes(qId) ? prev.filter(id => id !== qId) : [...prev, qId]));
    } else {
      const next = mistakeBank.toggleFlag(qId);
      setFlaggedIds(next);
    }
  }, [guestMode]);

  // Persist feedback mode selection
  const handleSetFeedbackMode = (mode: FeedbackMode) => {
    if (lockMode) return;
    setFeedbackMode(mode);
    localStorage.setItem('smartquiz_feedback_mode', mode);
  };

  const handleToggleShowKeywordHint = (next: boolean) => {
    setShowKeywordHint(next);
    try {
      localStorage.setItem('cequ_show_keyword_hint', String(next));
    } catch {}
  };

  const openKeywordEditor = (q: Question) => {
    const existing = localKeywordOverrides[q.id] ?? q.keyword_hint;
    setEditingKeywordForId(q.id);
    setKwQuestion(existing?.question_keyword || '');
    setKwAnswer(existing?.answer_keyword || '');
    setKwLink(existing?.link_ar || '');
    setKwColor(existing?.color || '#f59e0b');
  };

  const handleSaveInlineKeywordHint = () => {
    if (!editingKeywordForId || guestMode) return;
    const hint =
      kwQuestion.trim() || kwAnswer.trim() || kwLink.trim()
        ? {
            question_keyword: kwQuestion.trim(),
            answer_keyword: kwAnswer.trim(),
            link_ar: kwLink.trim(),
            color: kwColor || '#f59e0b',
          }
        : undefined;

    setLocalKeywordOverrides(prev => ({
      ...prev,
      [editingKeywordForId]: hint,
    }));

    const updatedQuestions = quiz.questions.map(q =>
      q.id === editingKeywordForId ? { ...q, keyword_hint: hint } : q
    );
    storageService.updateQuiz(quiz.id, { questions: updatedQuestions });
    setEditingKeywordForId(null);
  };

  const handleToggleShuffle = () => {
    setIsShuffled(prev => !prev);
    setShuffleSeed(s => s + 1);
    setCurrentIndex(0);
    setSelectedOption(null);
    setIsAnswerSubmitted(false);
    setUserAnswers([]);
    setAnswersMap({});
  };

  // Timer: active while playing and not paused
  useEffect(() => {
    if (isCompleted || isPaused) return;
    const interval = setInterval(() => {
      setSecondsElapsed(prev => prev + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [isCompleted, isPaused]);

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

  // Keep selectedOption in sync with answersMap when moving between questions in Exam mode
  useEffect(() => {
    if (feedbackMode === 'end' && currentQuestion) {
      setSelectedOption(answersMap[currentQuestion.id] ?? null);
    }
  }, [currentIndex, feedbackMode, currentQuestion, answersMap]);

  // Handle Option Click
  const handleSelectOption = useCallback((optIndex: number) => {
    if (!currentQuestion) return;

    if (feedbackMode === 'instant') {
      if (isAnswerSubmitted) return;

      const isCorrect = optIndex === currentQuestion.correct_index;
      setSelectedOption(optIndex);
      setIsAnswerSubmitted(true);

      const newAnswer: UserAnswer = {
        questionId: currentQuestion.id,
        selectedIndex: optIndex,
        isCorrect,
      };

      setUserAnswers(prev => [...prev.filter(a => a.questionId !== currentQuestion.id), newAnswer]);
      return;
    }

    // Exam Mode (feedbackMode === 'end')
    setSelectedOption(optIndex);
    setAnswersMap(prev => ({
      ...prev,
      [currentQuestion.id]: optIndex,
    }));
  }, [feedbackMode, isAnswerSubmitted, currentQuestion]);

  // Scroll / Stacked Mode: Select option for any question card
  const handleSelectOptionForQuestion = useCallback((question: Question, optIndex: number) => {
    if (feedbackMode === 'instant') {
      if (userAnswers.some(a => a.questionId === question.id)) return;
      const isCorrect = optIndex === question.correct_index;
      const newAnswer: UserAnswer = {
        questionId: question.id,
        selectedIndex: optIndex,
        isCorrect,
      };
      setUserAnswers(prev => [...prev.filter(a => a.questionId !== question.id), newAnswer]);
      if (currentQuestion?.id === question.id) {
        setSelectedOption(optIndex);
        setIsAnswerSubmitted(true);
      }
      return;
    }

    setAnswersMap(prev => ({
      ...prev,
      [question.id]: optIndex,
    }));
    if (currentQuestion?.id === question.id) {
      setSelectedOption(optIndex);
    }
  }, [feedbackMode, userAnswers, currentQuestion?.id]);

  // Scroll / Stacked Mode: Finish & save attempt (works for both Instant and Exam)
  const handleFinishScrollQuiz = useCallback(() => {
    const finalAnswers: UserAnswer[] = activeQuestions.map(q => {
      if (feedbackMode === 'instant') {
        const existing = userAnswers.find(a => a.questionId === q.id);
        return {
          questionId: q.id,
          selectedIndex: existing ? existing.selectedIndex : -1,
          isCorrect: existing ? existing.isCorrect : false,
          timeMs: perQuestionTimeMs[q.id],
          flagged: flaggedIds.includes(q.id),
          strokes: strokesByQuestion[q.id],
        };
      }
      const selected = answersMap[q.id] ?? -1;
      return {
        questionId: q.id,
        selectedIndex: selected,
        isCorrect: selected !== -1 && selected === q.correct_index,
        timeMs: perQuestionTimeMs[q.id],
        flagged: flaggedIds.includes(q.id),
        strokes: strokesByQuestion[q.id],
      };
    });

    const correctCount = finalAnswers.filter(a => a.isCorrect).length;
    const accuracy = totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0;
    const missedIds = finalAnswers.filter(a => !a.isCorrect).map(a => a.questionId);

    const attemptData = {
      quizId: quiz.id,
      mode: feedbackMode,
      totalQuestions,
      score: correctCount,
      accuracy,
      timeSpentSeconds: secondsElapsed,
      userAnswers: finalAnswers,
      missedQuestionIds: missedIds,
      timeExpired: false,
      timeLimitMinutes: timeLimitMinutes > 0 ? timeLimitMinutes : undefined,
    };

    const attempt: QuizAttempt = guestMode
      ? {
          ...attemptData,
          id: `guest-att-${Date.now().toString(36)}`,
          timestamp: Date.now(),
        }
      : storageService.saveAttempt(attemptData);

    if (!guestMode && missedIds.length > 0) {
      mistakeBank.recordWrongBatch(quiz, missedIds);
    }

    if (guestMode) {
      onGuestAttemptSaved?.(attempt);
      if (shareCode) {
        saveGuestAttempt({
          shareCode,
          guestName: guestName || 'Guest',
          totalQuestions,
          score: correctCount,
          accuracy,
          timeSpentSeconds: secondsElapsed,
          userAnswers: finalAnswers,
        }).catch(() => {});
      }
    }

    setUserAnswers(finalAnswers);
    setCompletedAttempt(attempt);
    setIsCompleted(true);

    try {
      if (accuracy >= 70) {
        confetti({ particleCount: 70, spread: 70, origin: { y: 0.6 } });
      }
    } catch {}
  }, [activeQuestions, feedbackMode, userAnswers, answersMap, perQuestionTimeMs, flaggedIds, strokesByQuestion, totalQuestions, quiz, secondsElapsed, timeLimitMinutes, guestMode, onGuestAttemptSaved, shareCode, guestName]);

  // Exam Mode: Submit entire exam
  const handleSubmitExamAtEnd = useCallback(() => {
    const finalAnswers: UserAnswer[] = activeQuestions.map(q => {
      const selected = answersMap[q.id] ?? -1;
      return {
        questionId: q.id,
        selectedIndex: selected,
        isCorrect: selected === q.correct_index,
        timeMs: perQuestionTimeMs[q.id],
        flagged: flaggedIds.includes(q.id),
        strokes: strokesByQuestion[q.id],
      };
    });

    const correctCount = finalAnswers.filter(a => a.isCorrect).length;
    const accuracy = totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0;
    const missedIds = finalAnswers.filter(a => !a.isCorrect).map(a => a.questionId);

    const attemptData = {
      quizId: quiz.id,
      mode: feedbackMode,
      totalQuestions,
      score: correctCount,
      accuracy,
      timeSpentSeconds: secondsElapsed,
      userAnswers: finalAnswers,
      missedQuestionIds: missedIds,
      timeExpired: false,
      timeLimitMinutes: timeLimitMinutes > 0 ? timeLimitMinutes : undefined,
    };

    const attempt: QuizAttempt = guestMode
      ? {
          ...attemptData,
          id: `guest-att-${Date.now().toString(36)}`,
          timestamp: Date.now(),
        }
      : storageService.saveAttempt(attemptData);

    if (!guestMode && missedIds.length > 0) {
      mistakeBank.recordWrongBatch(quiz, missedIds);
    }

    if (guestMode) {
      onGuestAttemptSaved?.(attempt);
      if (shareCode) {
        saveGuestAttempt({
          shareCode,
          guestName: guestName || 'Guest',
          totalQuestions,
          score: correctCount,
          accuracy,
          timeSpentSeconds: secondsElapsed,
          userAnswers: finalAnswers,
        }).catch(() => {});
      }
    }

    setUserAnswers(finalAnswers);
    setCompletedAttempt(attempt);
    setIsCompleted(true);

    try {
      if (accuracy >= 70) {
        confetti({ particleCount: 70, spread: 70, origin: { y: 0.6 } });
      }
    } catch {}
  }, [activeQuestions, answersMap, totalQuestions, quiz.id, secondsElapsed, timeLimitMinutes, guestMode, guestName, shareCode, onGuestAttemptSaved, strokesByQuestion, perQuestionTimeMs, flaggedIds, feedbackMode, quiz]);

  // Instant Mode: Proceed to next question or complete
  const handleNextInstantQuestion = useCallback(() => {
    if (isLastQuestion) {
      const correctCount = userAnswers.filter(a => a.isCorrect).length;
      const accuracy = totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0;
      const missedIds = userAnswers.filter(a => !a.isCorrect).map(a => a.questionId);

      const enrichedAnswers = userAnswers.map(a => ({
        ...a,
        timeMs: perQuestionTimeMs[a.questionId] ?? a.timeMs,
        flagged: flaggedIds.includes(a.questionId),
        strokes: strokesByQuestion[a.questionId],
      }));

      const attemptData = {
        quizId: quiz.id,
        mode: feedbackMode,
        totalQuestions,
        score: correctCount,
        accuracy,
        timeSpentSeconds: secondsElapsed,
        userAnswers: enrichedAnswers,
        missedQuestionIds: missedIds,
        timeExpired: false,
        timeLimitMinutes: timeLimitMinutes > 0 ? timeLimitMinutes : undefined,
      };

      const attempt: QuizAttempt = guestMode
        ? {
            ...attemptData,
            id: `guest-att-${Date.now().toString(36)}`,
            timestamp: Date.now(),
          }
        : storageService.saveAttempt(attemptData);

      if (!guestMode && missedIds.length > 0) {
        mistakeBank.recordWrongBatch(quiz, missedIds);
      }

      if (guestMode) {
        onGuestAttemptSaved?.(attempt);
        if (shareCode) {
          saveGuestAttempt({
            shareCode,
            guestName: guestName || 'Guest',
            totalQuestions,
            score: correctCount,
            accuracy,
            timeSpentSeconds: secondsElapsed,
            userAnswers,
          }).catch(() => {});
        }
      }

      setCompletedAttempt(attempt);
      setIsCompleted(true);

      try {
        if (accuracy >= 70) {
          confetti({ particleCount: 70, spread: 70, origin: { y: 0.6 } });
        }
      } catch {}
    } else {
      setCurrentIndex(prev => prev + 1);
      setSelectedOption(null);
      setIsAnswerSubmitted(false);
    }
  }, [isLastQuestion, userAnswers, totalQuestions, quiz.id, secondsElapsed, timeLimitMinutes, guestMode, guestName, shareCode, onGuestAttemptSaved]);

  // Countdown Timer: Auto-submit when time runs out (00:00)
  const handleTimeExpiredAutoSubmit = useCallback(() => {
    if (isCompleted) return;

    let finalAnswers: UserAnswer[] = [];

    if (feedbackMode === 'end') {
      finalAnswers = activeQuestions.map(q => {
        const selected = answersMap[q.id] ?? -1;
        return {
          questionId: q.id,
          selectedIndex: selected,
          isCorrect: selected !== -1 && selected === q.correct_index,
        };
      });
    } else {
      // Instant mode: combine answered questions with unanswered
      finalAnswers = activeQuestions.map(q => {
        const existing = userAnswers.find(a => a.questionId === q.id);
        if (existing) return existing;
        return {
          questionId: q.id,
          selectedIndex: -1,
          isCorrect: false,
        };
      });
    }

    const correctCount = finalAnswers.filter(a => a.isCorrect).length;
    const accuracy = totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0;
    const missedIds = finalAnswers.filter(a => !a.isCorrect).map(a => a.questionId);

    const attemptData = {
      quizId: quiz.id,
      totalQuestions,
      score: correctCount,
      accuracy,
      timeSpentSeconds: timeLimitMinutes * 60,
      userAnswers: finalAnswers,
      missedQuestionIds: missedIds,
      timeExpired: true,
      timeLimitMinutes,
    };

    const attempt: QuizAttempt = guestMode
      ? {
          ...attemptData,
          id: `guest-att-${Date.now().toString(36)}`,
          timestamp: Date.now(),
        }
      : storageService.saveAttempt(attemptData);

    if (guestMode) {
      onGuestAttemptSaved?.(attempt);
      if (shareCode) {
        saveGuestAttempt({
          shareCode,
          guestName: guestName || 'Guest',
          totalQuestions,
          score: correctCount,
          accuracy,
          timeSpentSeconds: timeLimitMinutes * 60,
          userAnswers: finalAnswers,
        }).catch(() => {});
      }
    }

    setUserAnswers(finalAnswers);
    setCompletedAttempt(attempt);
    setIsCompleted(true);
  }, [
    isCompleted,
    feedbackMode,
    activeQuestions,
    answersMap,
    userAnswers,
    totalQuestions,
    quiz.id,
    timeLimitMinutes,
    guestMode,
    guestName,
    shareCode,
    onGuestAttemptSaved,
  ]);

  // Effect: Auto-submit quiz when countdown hits 00:00
  useEffect(() => {
    if (
      timeLimitMinutes > 0 &&
      remainingSeconds === 0 &&
      !isCompleted &&
      totalQuestions > 0 &&
      secondsElapsed > 0
    ) {
      handleTimeExpiredAutoSubmit();
    }
  }, [
    timeLimitMinutes,
    remainingSeconds,
    isCompleted,
    totalQuestions,
    secondsElapsed,
    handleTimeExpiredAutoSubmit,
  ]);

  // Exam Mode Navigation
  const handleExamNext = useCallback(() => {
    if (isLastQuestion) {
      handleSubmitExamAtEnd();
    } else {
      setCurrentIndex(prev => prev + 1);
    }
  }, [isLastQuestion, handleSubmitExamAtEnd]);

  const handleExamPrevious = () => {
    if (currentIndex > 0) {
      setCurrentIndex(prev => prev - 1);
    }
  };

  // Keyboard navigation shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isCompleted) return;
      const target = e.target as HTMLElement | null;
      const isTyping = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);

      if (e.key === 'Escape') {
        if (isDrawingMode) setIsDrawingMode(false);
        else if (editingKeywordForId) setEditingKeywordForId(null);
        else if (showSettingsModal) setShowSettingsModal(false);
        else if (showExitConfirm) setShowExitConfirm(false);
        else if (showNavigator) setShowNavigator(false);
        else if (isPaused) setIsPaused(false);
        return;
      }
      if (isTyping || isPaused || showExitConfirm || showSettingsModal) return;

      if (e.key.toLowerCase() === 'd') {
        e.preventDefault();
        setIsDrawingMode(prev => !prev);
        return;
      }
      if (isDrawingMode) return;

      if (e.key === '1' || e.key.toLowerCase() === 'a') {
        if (currentQuestion && currentQuestion.options.length > 0) handleSelectOption(0);
      } else if (e.key === '2' || e.key.toLowerCase() === 'b') {
        if (currentQuestion && currentQuestion.options.length > 1) handleSelectOption(1);
      } else if (e.key === '3' || e.key.toLowerCase() === 'c') {
        if (currentQuestion && currentQuestion.options.length > 2) handleSelectOption(2);
      } else if (e.key === '4' || e.key.toLowerCase() === 'd') {
        if (currentQuestion && currentQuestion.options.length > 3) handleSelectOption(3);
      } else if (e.key.toLowerCase() === 'f' && currentQuestion) {
        handleToggleFlag(currentQuestion.id);
      } else if (e.key === 'ArrowRight') {
        if (quizIsArabic) {
          if (currentIndex > 0) setCurrentIndex(prev => prev - 1);
        } else if (currentIndex < totalQuestions - 1) {
          setCurrentIndex(prev => prev + 1);
        }
      } else if (e.key === 'ArrowLeft') {
        if (quizIsArabic) {
          if (currentIndex < totalQuestions - 1) setCurrentIndex(prev => prev + 1);
        } else if (currentIndex > 0) {
          setCurrentIndex(prev => prev - 1);
        }
      } else if (e.key === 'Enter') {
        if (feedbackMode === 'instant') {
          if (isAnswerSubmitted) {
            handleNextInstantQuestion();
          }
        } else {
          if (selectedOption !== null) {
            handleExamNext();
          }
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    isCompleted,
    isPaused,
    showExitConfirm,
    showNavigator,
    feedbackMode,
    isAnswerSubmitted,
    currentQuestion,
    currentIndex,
    totalQuestions,
    quizIsArabic,
    selectedOption,
    handleSelectOption,
    handleNextInstantQuestion,
    handleExamNext,
    handleToggleFlag,
  ]);

  // Retake handlers
  const handleRetakeFull = (shuffle = false) => {
    setIsShuffled(shuffle);
    setShuffleSeed(s => s + 1);
    setCurrentIndex(0);
    setSelectedOption(null);
    setIsAnswerSubmitted(false);
    setUserAnswers([]);
    setAnswersMap({});
    setSecondsElapsed(0);
    setIsCompleted(false);
    setCompletedAttempt(null);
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
  };

  const optionLetters = quizIsArabic ? ['أ', 'ب', 'ج', 'د', 'هـ'] : ['A', 'B', 'C', 'D', 'E'];

  // ==========================================
  // RESULTS SCREEN (When Quiz Completed)
  // ==========================================
  if (isCompleted && completedAttempt) {
    const hasMissed = completedAttempt.missedQuestionIds.length > 0;
    const reviewQuestions = completedAttempt.userAnswers.map(ans => {
      const q = activeQuestions.find(item => item.id === ans.questionId) || quiz.questions.find(item => item.id === ans.questionId);
      return { answer: ans, question: q };
    }).filter(item => item.question !== undefined);

    const filteredReview = reviewQuestions.filter(item => {
      if (reviewFilter === 'incorrect') return !item.answer.isCorrect;
      if (reviewFilter === 'correct') return item.answer.isCorrect;
      return true;
    });

    return (
      <div
        dir={appIsArabic ? 'rtl' : 'ltr'}
        className={`min-h-screen bg-[#FAFAFA] dark:bg-[#09090b] text-zinc-900 dark:text-zinc-100 flex flex-col justify-between ${
          appIsArabic ? 'font-arabic' : 'font-sans'
        }`}
      >
        <header className="px-4 sm:px-8 py-3.5 border-b border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-[#09090b] sticky top-0 z-30">
          <div className="max-w-4xl mx-auto flex items-center justify-between">
            <button
              onClick={onExit}
              className="btn-tactile-secondary flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer"
            >
              <ArrowLeft className={`w-3.5 h-3.5 ${appIsArabic ? 'rotate-180' : ''}`} />
              <span>
                {guestMode
                  ? (appIsArabic ? 'العودة' : 'Back')
                  : (appIsArabic ? 'الخروج إلى المادة' : 'Back to Course')}
              </span>
            </button>

            <div className="flex items-center gap-2">
              {guestMode && guestName && (
                <span className="text-xs font-semibold px-2.5 py-1 rounded-md bg-[#00bcff]/10 border border-[#00bcff]/20 text-[#00bcff]">
                  {guestName}
                </span>
              )}
              <span className="text-xs font-medium px-2.5 py-1 rounded-md bg-zinc-100 dark:bg-zinc-800 border border-zinc-200/60 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300">
                {appIsArabic ? 'نتيجة الاختبار' : 'Quiz Results'}
              </span>
            </div>
          </div>
        </header>

        <main className="max-w-3xl mx-auto px-3.5 py-6 sm:px-4 sm:py-10 w-full space-y-4 sm:space-y-6">
          {/* Time Expired Notice (Pressure Simulation Mode) */}
          {completedAttempt.timeExpired && (
            <div className="p-4 rounded-xl bg-rose-50/90 dark:bg-rose-950/40 border border-rose-200/90 dark:border-rose-900/60 flex items-center gap-3.5 text-rose-900 dark:text-rose-200 animate-fade-in shadow-xs">
              <div className="w-10 h-10 rounded-xl bg-rose-100 dark:bg-rose-900/60 flex items-center justify-center text-rose-600 dark:text-rose-400 shrink-0">
                <Clock className="w-5 h-5 animate-pulse" />
              </div>
              <div className="text-start">
                <h4 className="text-xs sm:text-sm font-bold text-rose-950 dark:text-rose-100">
                  {appIsArabic ? 'انتهى الوقت المحدد للاختبار!' : 'Time Limit Reached!'}
                </h4>
                <p className="text-[11px] sm:text-xs text-rose-700 dark:text-rose-300 mt-0.5 leading-relaxed">
                  {appIsArabic
                    ? `تم تسليم إجاباتك تلقائياً واحتساب النتيجة بعد انتهاء وقت الامتحان المحدد (${completedAttempt.timeLimitMinutes || formatTime(completedAttempt.timeSpentSeconds)} دقيقة).`
                    : `Your quiz was automatically submitted after the ${completedAttempt.timeLimitMinutes || formatTime(completedAttempt.timeSpentSeconds)} minute timer expired.`}
                </p>
              </div>
            </div>
          )}

          {/* Score Header Card */}
          <div className="p-4 sm:p-8 rounded-xl bg-white dark:bg-[#18181b] border border-zinc-200/80 dark:border-zinc-800 shadow-xs text-center space-y-3 sm:space-y-4">
            <div>
              <span className="text-4xl sm:text-6xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
                {completedAttempt.accuracy}%
              </span>
              <p className="text-[11px] sm:text-xs text-zinc-500 dark:text-zinc-400 font-medium uppercase tracking-wider mt-1">
                {completedAttempt.score} / {completedAttempt.totalQuestions} {appIsArabic ? 'إجابات صحيحة' : 'correct answers'}
              </p>
            </div>

            <div className="max-w-md mx-auto">
              <h2 className="text-base sm:text-xl font-semibold text-zinc-900 dark:text-zinc-100">
                {completedAttempt.accuracy >= 80
                  ? (appIsArabic ? 'أداء ممتاز ومتقن! 🏆' : 'Excellent Mastery! 🏆')
                  : completedAttempt.accuracy >= 50
                    ? (appIsArabic ? 'بداية جيدة! استمر في التطور 👏' : 'Good Effort! Keep Improving 👏')
                    : (appIsArabic ? 'تحتاج إلى مراجعة المحاضرة 📚' : 'Review Needed — Practice Again 📚')}
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                {appIsArabic
                  ? `أكملت اختبار "${quiz.title}" في ${formatTime(completedAttempt.timeSpentSeconds)} دقيقة.`
                  : `Completed in ${formatTime(completedAttempt.timeSpentSeconds)}.`}
              </p>
            </div>

            {/* Quick Metrics */}
            <div className="grid grid-cols-3 gap-2 sm:gap-3 max-w-sm mx-auto pt-2 border-t border-zinc-100 dark:border-zinc-800 text-center">
              <div>
                <span className="text-[10px] sm:text-[11px] text-zinc-400 dark:text-zinc-500 block">{appIsArabic ? 'الصحيحة' : 'Correct'}</span>
                <span className="text-sm sm:text-base font-semibold text-emerald-700 dark:text-emerald-400">{completedAttempt.score}</span>
              </div>
              <div>
                <span className="text-[10px] sm:text-[11px] text-zinc-400 dark:text-zinc-500 block">{appIsArabic ? 'الخاطئة' : 'Incorrect'}</span>
                <span className="text-sm sm:text-base font-semibold text-rose-700 dark:text-rose-400">{completedAttempt.totalQuestions - completedAttempt.score}</span>
              </div>
              <div>
                <span className="text-[10px] sm:text-[11px] text-zinc-400 dark:text-zinc-500 block">{appIsArabic ? 'الوقت' : 'Time'}</span>
                <span className="text-sm sm:text-base font-semibold font-mono text-zinc-800 dark:text-zinc-200">
                  {formatTime(completedAttempt.timeSpentSeconds)}
                  {completedAttempt.timeLimitMinutes && (
                    <span className="text-[10px] font-normal text-zinc-400 ms-1">
                      / {completedAttempt.timeLimitMinutes}m
                    </span>
                  )}
                </span>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-2.5 pt-2 sm:pt-3">
              {hasMissed && (
                <button
                  onClick={handleRetakeMissed}
                  className="btn-tactile-secondary inline-flex items-center justify-center gap-1.5 h-9 px-3 sm:px-4 rounded-lg text-xs font-medium text-amber-900 dark:text-amber-300 border-amber-300/80 dark:border-amber-800/80 bg-amber-50/70 dark:bg-amber-950/40 hover:bg-amber-100/70 dark:hover:bg-amber-900/50 cursor-pointer flex-1 sm:flex-none"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400" />
                  <span>
                    {appIsArabic
                      ? `راجع الغلطات بس (${completedAttempt.missedQuestionIds.length})`
                      : `Review Missed (${completedAttempt.missedQuestionIds.length})`}
                  </span>
                </button>
              )}

              <button
                onClick={() => (onRetakeSameConfig ? onRetakeSameConfig() : handleRetakeFull(isShuffled))}
                className="btn-tactile-primary inline-flex items-center justify-center gap-1.5 h-9 px-3.5 sm:px-4 rounded-lg text-xs font-medium cursor-pointer flex-1 sm:flex-none"
              >
                <Shuffle className="w-3.5 h-3.5" />
                <span>{appIsArabic ? 'امتحان جديد بنفس الإعدادات' : 'New Quiz (Same Settings)'}</span>
              </button>

              {!guestMode && hasMissed && (
                <button
                  onClick={() => {
                    const missedQs = activeQuestions.filter(q =>
                      completedAttempt.missedQuestionIds.includes(q.id)
                    );
                    const cards = createFlashcardsFromQuestions(missedQs);
                    for (const c of cards) {
                      storageService.addFlashcard(quiz.id, c);
                    }
                    setFlashcardsCreatedMsg(
                      appIsArabic
                        ? `تم تحويل ${cards.length} خطأ إلى بطاقات استذكار!`
                        : `Added ${cards.length} flashcards from mistakes!`
                    );
                  }}
                  className="btn-tactile-secondary inline-flex items-center justify-center gap-1.5 h-9 px-3 sm:px-3.5 rounded-lg text-xs font-medium cursor-pointer flex-1 sm:flex-none"
                >
                  <Layers className="w-3.5 h-3.5 text-[#00bcff]" />
                  <span>{appIsArabic ? 'حوّل الغلطات لبطاقات' : 'Mistakes → Flashcards'}</span>
                </button>
              )}

              {!guestMode && (
                <button
                  onClick={() => onViewSummary(quiz)}
                  className="btn-tactile-secondary inline-flex items-center justify-center gap-1.5 h-9 px-3 sm:px-3.5 rounded-lg text-xs font-medium cursor-pointer flex-1 sm:flex-none"
                >
                  <BookOpen className="w-3.5 h-3.5 text-zinc-500 dark:text-zinc-400" />
                  <span>{appIsArabic ? 'الملخص' : 'Notes'}</span>
                </button>
              )}
            </div>

            {flashcardsCreatedMsg && (
              <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 pt-1">
                {flashcardsCreatedMsg}
              </p>
            )}
          </div>

          {/* Slowest 5 Questions Breakdown */}
          {(() => {
            const timed = completedAttempt.userAnswers
              .filter(a => typeof a.timeMs === 'number' && a.timeMs > 0)
              .sort((a, b) => (b.timeMs || 0) - (a.timeMs || 0))
              .slice(0, 5);
            if (timed.length === 0) return null;
            return (
              <div className="p-4 rounded-xl bg-white dark:bg-[#18181b] border border-zinc-200/80 dark:border-zinc-800 text-start space-y-2">
                <h4 className="text-xs font-bold text-zinc-800 dark:text-zinc-200 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-amber-500" />
                  <span>{appIsArabic ? 'أبطأ 5 أسئلة في الوقت:' : 'Slowest 5 Questions:'}</span>
                </h4>
                <div className="space-y-1.5">
                  {timed.map((t, i) => {
                    const q = activeQuestions.find(item => item.id === t.questionId);
                    const secs = Math.max(1, Math.round((t.timeMs || 0) / 1000));
                    return (
                      <div key={t.questionId} className="flex items-center justify-between gap-2 text-xs py-1 border-b border-zinc-100 dark:border-zinc-800/60 last:border-0">
                        <span dir="auto" className="truncate text-zinc-700 dark:text-zinc-300">
                          {i + 1}. {q?.question_text || t.questionId}
                        </span>
                        <span dir="ltr" className="font-mono font-semibold text-amber-600 dark:text-amber-400 shrink-0">
                          {secs}s
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })()}

          {/* Detailed Question Review */}
          <div className="space-y-3 pt-2 text-start">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                {appIsArabic ? 'مراجعة وتفسير الأسئلة' : 'Question Breakdown & Explanations'}
              </h3>

              {/* Review Filter Pills: Segmented Control */}
              <div className="segmented-control">
                <button
                  onClick={() => setReviewFilter('all')}
                  className={`px-2.5 py-1 text-xs cursor-pointer ${
                    reviewFilter === 'all' ? 'segmented-pill-active' : 'segmented-pill-inactive'
                  }`}
                >
                  {appIsArabic ? 'الكل' : 'All'} ({totalQuestions})
                </button>
                <button
                  onClick={() => setReviewFilter('incorrect')}
                  className={`px-2.5 py-1 text-xs cursor-pointer ${
                    reviewFilter === 'incorrect' ? 'segmented-pill-active text-rose-700 dark:text-rose-400' : 'segmented-pill-inactive'
                  }`}
                >
                  {appIsArabic ? 'الخاطئة' : 'Missed'} ({completedAttempt.missedQuestionIds.length})
                </button>
                <button
                  onClick={() => setReviewFilter('correct')}
                  className={`px-2.5 py-1 text-xs cursor-pointer ${
                    reviewFilter === 'correct' ? 'segmented-pill-active text-emerald-700 dark:text-emerald-400' : 'segmented-pill-inactive'
                  }`}
                >
                  {appIsArabic ? 'الصحيحة' : 'Correct'} ({completedAttempt.score})
                </button>
              </div>
            </div>

            <div className="space-y-3">
              {filteredReview.map(({ answer, question }, idx) => {
                if (!question) return null;
                const isCorrect = answer.isCorrect;

                return (
                  <div
                    key={question.id || idx}
                    className={`p-4 rounded-xl border bg-white dark:bg-[#18181b] space-y-3 ${
                      isCorrect ? 'border-zinc-200/80 dark:border-zinc-800' : 'border-rose-200 dark:border-rose-800/80'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <span className={`text-[11px] font-semibold px-2 py-0.5 rounded ${
                          isCorrect ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400' : 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400'
                        }`}>
                          {isCorrect ? (appIsArabic ? '✓ إجابة صحيحة' : '✓ Correct') : (appIsArabic ? '✕ إجابة خاطئة' : '✕ Missed')}
                        </span>
                        <span className="text-xs text-zinc-400 dark:text-zinc-500">
                          #{idx + 1}
                        </span>
                      </div>
                    </div>

                    <h4 dir="auto" className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 leading-snug">
                      {question.question_text}
                    </h4>

                    {/* Choices Review */}
                    <div className="space-y-1.5 text-xs">
                      {question.options.map((opt, optIdx) => {
                        const isChosen = answer.selectedIndex === optIdx;
                        const isRightChoice = question.correct_index === optIdx;

                        let optClasses = 'border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/50 text-zinc-700 dark:text-zinc-300';
                        if (isRightChoice) {
                          optClasses = 'border-emerald-500 dark:border-emerald-700 bg-emerald-50/60 dark:bg-emerald-950/40 text-emerald-950 dark:text-emerald-200 font-medium';
                        } else if (isChosen && !isRightChoice) {
                          optClasses = 'border-rose-400 dark:border-rose-800 bg-rose-50/60 dark:bg-rose-950/40 text-rose-950 dark:text-rose-200 line-through';
                        }

                        return (
                          <div
                            key={optIdx}
                            className={`px-3 py-2 rounded-lg border flex items-center justify-between ${optClasses}`}
                          >
                            <span dir="auto">{optionLetters[optIdx]}. {opt}</span>
                            {isRightChoice && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 flex-shrink-0" />}
                            {isChosen && !isRightChoice && <XCircle className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 flex-shrink-0" />}
                          </div>
                        );
                      })}
                    </div>

                    {/* Explanation */}
                    <div className="p-3 rounded-lg bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200/80 dark:border-zinc-800 text-xs text-zinc-700 dark:text-zinc-300 leading-relaxed">
                      <strong className="block text-zinc-900 dark:text-zinc-100 mb-0.5 font-medium">{appIsArabic ? 'التفسير والتعليل:' : 'Explanation:'}</strong>
                      <p
                        dir="auto"
                        style={{ unicodeBidi: 'plaintext', whiteSpace: 'pre-line' }}
                        className="m-0 text-[15px] leading-[1.8]"
                      >
                        {question.explanation}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </main>
      </div>
    );
  }

  // ==========================================
  // ACTIVE QUESTION SCREEN (Instant or Exam Mode)
  // ==========================================
  if (!currentQuestion) return null;

  return (
    <div
      dir={quizIsArabic ? 'rtl' : 'ltr'}
      className={`h-[100dvh] bg-[#FAFAFA] dark:bg-[#09090b] text-zinc-900 dark:text-zinc-100 flex flex-col overflow-hidden ${
        quizIsArabic ? 'font-arabic' : 'font-sans'
      }`}
    >
      {/* 1. Header Bar: Responsive across Mobile / Tablet / Desktop */}
      <header className="shrink-0 sticky top-0 bg-white/95 dark:bg-[#09090b]/95 backdrop-blur-xs border-b border-zinc-200/80 dark:border-zinc-800 py-2 sm:py-2.5 px-3 sm:px-6 lg:px-8 z-30">
        <div className="max-w-4xl mx-auto flex items-center justify-between gap-2 sm:gap-3">
          {/* Exit with confirmation */}
          <button
            onClick={() => (guestMode ? onExit() : setShowExitConfirm(true))}
            className="btn-tactile-secondary flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer shrink-0"
            title={quizIsArabic ? 'مغادرة الاختبار' : 'Exit Quiz'}
          >
            <ArrowLeft className={`w-3.5 h-3.5 ${quizIsArabic ? 'rotate-180' : ''}`} />
            <span>{quizIsArabic ? 'خروج' : 'Exit'}</span>
          </button>

          {/* Central Progress Bar & Counter */}
          <div className="flex-1 min-w-0 max-w-xs sm:max-w-md flex flex-col items-center gap-1">
            <div className="w-full bg-zinc-100 dark:bg-zinc-800 rounded-full h-1.5 overflow-hidden">
              <div
                className="bg-zinc-900 dark:bg-[#00bcff] h-full rounded-full transition-all duration-300 ease-out"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
            <div className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 flex items-center gap-1.5 truncate max-w-full">
              {guestMode && guestName && (
                <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#00bcff]/10 text-[#00bcff] shrink-0">
                  {guestName}
                </span>
              )}
              <span className="tabular-nums font-semibold text-zinc-700 dark:text-zinc-200">
                {displayMode === 'scroll'
                  ? (quizIsArabic ? `${answeredCount} من ${totalQuestions}` : `${answeredCount} of ${totalQuestions}`)
                  : (quizIsArabic ? `السؤال ${currentIndex + 1} من ${totalQuestions}` : `Question ${currentIndex + 1} of ${totalQuestions}`)}
              </span>
              {filterQuestionIds && (
                <span className="bg-amber-100 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200/60 dark:border-amber-800/60 text-[10px] font-semibold px-1.5 rounded shrink-0">
                  {quizIsArabic ? 'الأخطاء' : 'Missed'}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Display Mode Toggle (Desktop/Tablet) */}
            <div className="segmented-control hidden sm:flex">
              <button
                type="button"
                onClick={() => handleSetDisplayMode('single')}
                className={`flex items-center gap-1 px-2 py-1 text-xs cursor-pointer ${
                  displayMode === 'single' ? 'segmented-pill-active' : 'segmented-pill-inactive'
                }`}
                title={quizIsArabic ? 'سؤال بسؤال' : 'One by one'}
              >
                <Square className="w-3 h-3" />
                <span className="hidden lg:inline">{quizIsArabic ? 'سؤال بسؤال' : 'Single'}</span>
              </button>
              <button
                type="button"
                onClick={() => handleSetDisplayMode('scroll')}
                className={`flex items-center gap-1 px-2 py-1 text-xs cursor-pointer ${
                  displayMode === 'scroll' ? 'segmented-pill-active' : 'segmented-pill-inactive'
                }`}
                title={quizIsArabic ? 'كل الأسئلة تحت بعض (ورقة امتحان)' : 'All stacked (Exam paper)'}
              >
                <ListOrdered className="w-3 h-3" />
                <span className="hidden lg:inline">{quizIsArabic ? 'ورقة امتحان' : 'Stacked'}</span>
              </button>
            </div>

            {/* Navigator Grid Toggle (Desktop/Tablet) */}
            <button
              type="button"
              onClick={() => setShowNavigator(prev => !prev)}
              className={`hidden sm:inline-flex p-1.5 rounded-lg cursor-pointer ${showNavigator ? 'btn-tactile-primary' : 'btn-tactile-secondary'}`}
              title={quizIsArabic ? 'شبكة الأسئلة' : 'Question Navigator'}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
            </button>

            {/* Flag / Bookmark Toggle (Desktop/Tablet) */}
            {displayMode === 'single' && (
              <button
                type="button"
                onClick={() => currentQuestion && handleToggleFlag(currentQuestion.id)}
                className={`hidden sm:inline-flex p-1.5 rounded-lg cursor-pointer border transition-colors ${
                  currentQuestion && flaggedIds.includes(currentQuestion.id)
                    ? 'bg-amber-500/15 border-amber-500/40 text-amber-500'
                    : 'btn-tactile-secondary text-zinc-500'
                }`}
                title={quizIsArabic ? 'تعلّيم السؤال (F)' : 'Flag Question (F)'}
              >
                <Flag className="w-3.5 h-3.5" />
              </button>
            )}

            {/* Pause Button (Desktop/Tablet) */}
            <button
              type="button"
              onClick={() => setIsPaused(true)}
              className="hidden sm:inline-flex btn-tactile-secondary p-1.5 rounded-lg cursor-pointer"
              title={quizIsArabic ? 'إيقاف مؤقت' : 'Pause'}
            >
              <Pause className="w-3.5 h-3.5" />
            </button>

            {/* Feedback Mode Toggle: Locked if started from Setup Sheet */}
            {!lockMode && (
              <div className="segmented-control hidden md:flex">
                <button
                  type="button"
                  onClick={() => handleSetFeedbackMode('instant')}
                  className={`flex items-center gap-1.5 px-2.5 py-1 text-xs cursor-pointer ${
                    feedbackMode === 'instant'
                      ? 'segmented-pill-active'
                      : 'segmented-pill-inactive'
                  }`}
                  title={quizIsArabic ? 'تصحيح فوري بعد كل سؤال' : 'Instant feedback'}
                >
                  <Zap className="w-3 h-3 text-amber-500" />
                  <span>{quizIsArabic ? 'فوري' : 'Instant'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleSetFeedbackMode('end')}
                  className={`flex items-center gap-1.5 px-2.5 py-1 text-xs cursor-pointer ${
                    feedbackMode === 'end'
                      ? 'segmented-pill-active'
                      : 'segmented-pill-inactive'
                  }`}
                  title={quizIsArabic ? 'النتيجة في النهاية' : 'Show at end'}
                >
                  <GraduationCap className="w-3 h-3 text-zinc-700" />
                  <span>{quizIsArabic ? 'امتحان' : 'Exam'}</span>
                </button>
              </div>
            )}

            {/* Shuffle Toggle Button (Desktop) */}
            {!lockMode && (
              <button
                type="button"
                onClick={handleToggleShuffle}
                className={`hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer ${
                  isShuffled
                    ? 'btn-tactile-primary'
                    : 'btn-tactile-secondary'
                }`}
                title={quizIsArabic ? 'ترتيب عشوائي للأسئلة' : 'Shuffle questions'}
              >
                <Shuffle className="w-3 h-3" />
                <span>{quizIsArabic ? 'عشوائي' : 'Shuffle'}</span>
              </button>
            )}

            {/* Live Countdown Timer Pill */}
            <button
              type="button"
              onClick={() => setShowTimerSelector(prev => !prev)}
              className={`flex items-center gap-1 px-2 sm:px-2.5 py-1 rounded-lg text-xs font-mono font-medium border transition-all cursor-pointer ${
                timeLimitMinutes > 0
                  ? isTimeCritical
                    ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-300 dark:border-rose-800 animate-pulse shadow-2xs ring-1 ring-rose-400/40'
                    : isTimeExpiringSoon
                      ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-800 shadow-2xs'
                      : 'bg-zinc-100 dark:bg-zinc-800/90 text-zinc-800 dark:text-zinc-200 border-zinc-200/80 dark:border-zinc-700'
                  : 'bg-zinc-100/90 dark:bg-zinc-800/60 text-zinc-600 dark:text-zinc-400 border-zinc-200/60 dark:border-zinc-800 hover:text-zinc-900 dark:hover:text-zinc-100'
              }`}
              title={
                quizIsArabic
                  ? timeLimitMinutes > 0
                    ? `الوقت المتبقي: ${formatCountdown(remainingSeconds)} (اضغط لضبط المؤقت)`
                    : 'مؤقت الاختبار (اضغط لضبط وقت محدد)'
                  : timeLimitMinutes > 0
                    ? `Time remaining: ${formatCountdown(remainingSeconds)} (click to edit)`
                    : 'Timer (click to set limit)'
              }
            >
              <Clock
                className={`w-3.5 h-3.5 shrink-0 ${
                  timeLimitMinutes > 0
                    ? isTimeCritical
                      ? 'text-rose-600 dark:text-rose-400'
                      : isTimeExpiringSoon
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-zinc-700 dark:text-zinc-300'
                    : 'text-zinc-400'
                }`}
              />
              <span className="tabular-nums font-semibold tracking-tight">
                {timeLimitMinutes > 0 ? formatCountdown(remainingSeconds) : formatTime(secondsElapsed)}
              </span>
            </button>

            {/* Read Lecture Summary (hidden in Exam mode) */}
            {!guestMode && feedbackMode !== 'end' && (
              <button
                onClick={() => onViewSummary(quiz)}
                className="hidden sm:inline-flex btn-tactile-secondary p-1.5 rounded-lg cursor-pointer"
                title={quizIsArabic ? 'ملخص المحاضرة' : 'Lecture Summary'}
              >
                <BookOpen className="w-3.5 h-3.5 text-zinc-600" />
              </button>
            )}

            {/* In-Quiz Settings Button */}
            <button
              type="button"
              onClick={() => setShowSettingsModal(true)}
              className="btn-tactile-secondary p-1.5 rounded-lg cursor-pointer"
              title={quizIsArabic ? 'إعدادات الاختبار' : 'Quiz Settings'}
            >
              <Settings className="w-3.5 h-3.5 text-zinc-600 dark:text-zinc-300" />
            </button>
          </div>
        </div>

        {/* Mobile Quick Controls Strip (prevents crowding on small phones) */}
        <div className="sm:hidden max-w-4xl mx-auto mt-2 pt-2 border-t border-zinc-100 dark:border-zinc-800/80 flex items-center justify-between gap-1">
          <div className="segmented-control shrink-0">
            <button
              type="button"
              onClick={() => handleSetDisplayMode('single')}
              className={`flex items-center gap-1 px-1.5 py-1 text-[11px] cursor-pointer ${
                displayMode === 'single' ? 'segmented-pill-active' : 'segmented-pill-inactive'
              }`}
            >
              <Square className="w-3 h-3" />
              <span>{quizIsArabic ? 'سؤال بسؤال' : 'Single'}</span>
            </button>
            <button
              type="button"
              onClick={() => handleSetDisplayMode('scroll')}
              className={`flex items-center gap-1 px-1.5 py-1 text-[11px] cursor-pointer ${
                displayMode === 'scroll' ? 'segmented-pill-active' : 'segmented-pill-inactive'
              }`}
            >
              <ListOrdered className="w-3 h-3" />
              <span>{quizIsArabic ? 'ورقة امتحان' : 'Stacked'}</span>
            </button>
          </div>

          {!lockMode && (
            <div className="segmented-control shrink-0">
              <button
                type="button"
                onClick={() => handleSetFeedbackMode('instant')}
                className={`px-1.5 py-1 text-[11px] cursor-pointer ${
                  feedbackMode === 'instant' ? 'segmented-pill-active' : 'segmented-pill-inactive'
                }`}
              >
                {quizIsArabic ? 'فوري' : 'Instant'}
              </button>
              <button
                type="button"
                onClick={() => handleSetFeedbackMode('end')}
                className={`px-1.5 py-1 text-[11px] cursor-pointer ${
                  feedbackMode === 'end' ? 'segmented-pill-active' : 'segmented-pill-inactive'
                }`}
              >
                {quizIsArabic ? 'امتحان' : 'Exam'}
              </button>
            </div>
          )}

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setShowNavigator(prev => !prev)}
              className={`p-1.5 rounded-lg cursor-pointer ${showNavigator ? 'btn-tactile-primary' : 'btn-tactile-secondary'}`}
              title={quizIsArabic ? 'شبكة الأسئلة' : 'Navigator'}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
            </button>
            {displayMode === 'single' && (
              <button
                type="button"
                onClick={() => currentQuestion && handleToggleFlag(currentQuestion.id)}
                className={`p-1.5 rounded-lg cursor-pointer border ${
                  currentQuestion && flaggedIds.includes(currentQuestion.id)
                    ? 'bg-amber-500/15 border-amber-500/40 text-amber-500'
                    : 'btn-tactile-secondary text-zinc-500'
                }`}
                title={quizIsArabic ? 'تعلّيم' : 'Flag'}
              >
                <Flag className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setIsPaused(true)}
              className="btn-tactile-secondary p-1.5 rounded-lg cursor-pointer"
              title={quizIsArabic ? 'إيقاف مؤقت' : 'Pause'}
            >
              <Pause className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </header>

      {/* 2. Central Question Card */}
      <main className="flex-1 overflow-y-auto w-full">
        <div className={`max-w-3xl w-full mx-auto px-3.5 sm:px-6 pt-2.5 pb-20 sm:py-6 sm:pb-24 min-h-full flex flex-col ${displayMode === 'single' ? 'justify-start sm:justify-center' : 'justify-start'} animate-quiz-slide-in`}>
        {/* Timer Configuration Bar: Sleek Segmented Selector */}
        {showTimerSelector && (
          <div className="mb-3.5 p-3 sm:p-3.5 rounded-xl bg-white dark:bg-[#18181b] border border-zinc-200 dark:border-zinc-800 shadow-xs animate-fade-in text-start">
            <div className="flex items-center justify-between gap-2 mb-2">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#00bcff]" />
                <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                  {quizIsArabic ? 'ضبط وقت الاختبار ومحاكاة الضغط:' : 'Exam Timer & Pressure Mode:'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowTimerSelector(false)}
                className="w-6 h-6 rounded-md flex items-center justify-center text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors text-xs cursor-pointer"
                title={quizIsArabic ? 'إغلاق' : 'Close'}
              >
                ✕
              </button>
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              {[
                { value: 0, labelAr: '∞ بلا وقت', labelEn: '∞ Untimed' },
                { value: 10, labelAr: '10 دقائق', labelEn: '10 min' },
                { value: 20, labelAr: '20 دقيقة', labelEn: '20 min' },
                { value: 30, labelAr: '30 دقيقة', labelEn: '30 min' },
                { value: -1, labelAr: 'مخصص ⏱️', labelEn: 'Custom ⏱️' },
              ].map(item => {
                const isSelected = item.value === -1
                  ? (timeLimitMinutes > 0 && ![10, 20, 30].includes(timeLimitMinutes))
                  : timeLimitMinutes === item.value;

                return (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => {
                      if (item.value === -1) {
                        const parsed = parseInt(customMinutesInput, 10);
                        const mins = parsed > 0 && parsed <= 300 ? parsed : 25;
                        setTimeLimitMinutes(mins);
                        setSecondsElapsed(0);
                      } else {
                        setTimeLimitMinutes(item.value);
                        setSecondsElapsed(0);
                        if (item.value > 0) setShowTimerSelector(false);
                      }
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-[#00bcff] text-white border-[#00bcff] shadow-2xs'
                        : 'bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                    }`}
                  >
                    {quizIsArabic ? item.labelAr : item.labelEn}
                  </button>
                );
              })}

              {(timeLimitMinutes > 0 && ![10, 20, 30].includes(timeLimitMinutes)) && (
                <div className="flex items-center gap-1.5 ms-1 animate-fade-in">
                  <input
                    type="number"
                    min={1}
                    max={300}
                    value={customMinutesInput}
                    onChange={(e) => setCustomMinutesInput(e.target.value)}
                    className="w-18 h-7.5 px-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-mono text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-1 focus:ring-[#00bcff]"
                    placeholder="25"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const parsed = parseInt(customMinutesInput, 10);
                      if (parsed > 0 && parsed <= 300) {
                        setTimeLimitMinutes(parsed);
                        setSecondsElapsed(0);
                        setShowTimerSelector(false);
                      }
                    }}
                    className="btn-tactile-primary h-7.5 px-2.5 rounded-md text-xs font-semibold cursor-pointer"
                  >
                    {quizIsArabic ? 'تطبيق' : 'Apply'}
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
        {displayMode === 'single' ? (
        <div className="bg-white dark:bg-[#141417] border border-zinc-200/80 dark:border-zinc-800/90 rounded-2xl p-4 sm:p-6 shadow-2xs">
          {(() => {
            const currentHint = localKeywordOverrides[currentQuestion.id] ?? currentQuestion.keyword_hint;
            const hintsVisible = feedbackMode !== 'end' && showKeywordHint;
            const hintColor = currentHint?.color || '#f59e0b';

            return (
              <>
                {/* Question + Options Area with Pen Drawing Overlay */}
                <div className="relative">
                  {/* Question Title & Tag */}
                  <div className="mb-2.5 sm:mb-4 text-start">
                    <div className="flex items-center justify-between gap-2 mb-1 sm:mb-1.5 flex-wrap">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] sm:text-[11px] font-medium text-zinc-500 dark:text-zinc-400 px-2 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800">
                          {quiz.title}
                        </span>
                        <span className="text-[10px] sm:text-[11px] text-zinc-400 dark:text-zinc-500">
                          {feedbackMode === 'end'
                            ? (quizIsArabic ? 'وضع الاختبار' : 'Exam Mode')
                            : (quizIsArabic ? 'وضع التدريب الفوري' : 'Instant Practice')}
                        </span>
                        {(currentQuestion.question_type === 'true_false' || currentQuestion.options.length === 2) && (
                          <span className="text-[10px] sm:text-[11px] font-semibold px-2 py-0.5 rounded bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 border border-sky-200/70 dark:border-sky-800">
                            {quizIsArabic ? 'صح / خطأ' : 'True / False'}
                          </span>
                        )}
                      </div>

                      {!guestMode && feedbackMode !== 'end' && (
                        <button
                          type="button"
                          onClick={() =>
                            editingKeywordForId === currentQuestion.id
                              ? setEditingKeywordForId(null)
                              : openKeywordEditor(currentQuestion)
                          }
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium border transition-colors cursor-pointer ${
                            currentHint?.question_keyword || currentHint?.answer_keyword
                              ? 'border-amber-300/80 dark:border-amber-700/70 bg-amber-50/80 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300'
                              : 'border-zinc-200 dark:border-zinc-800 text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                          }`}
                          title={quizIsArabic ? 'تحديد كلمة مميزة للبصمجة' : 'Set memorization keyword hint'}
                        >
                          <Tag className="w-3 h-3" />
                          <span>{quizIsArabic ? 'بصمجة' : 'Keyword'}</span>
                        </button>
                      )}
                    </div>

                    {/* Inline Manual Bsmaja Editor */}
                    {editingKeywordForId === currentQuestion.id && (
                      <div className="mb-3 p-3 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-2 text-start">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-zinc-900 dark:text-zinc-100">
                            {quizIsArabic ? 'تعديل الكلمة المميزة (بصمجة)' : 'Edit Memorization Keyword'}
                          </span>
                          <div className="flex items-center gap-1.5">
                            {['#f59e0b', '#10b981', '#00bcff', '#ec4899', '#8b5cf6'].map(c => (
                              <button
                                key={c}
                                type="button"
                                onClick={() => setKwColor(c)}
                                className={`w-4.5 h-4.5 rounded-full border cursor-pointer ${
                                  kwColor === c ? 'ring-2 ring-zinc-900 dark:ring-white ring-offset-1' : 'border-zinc-300 dark:border-zinc-700'
                                }`}
                                style={{ backgroundColor: c }}
                                title={c}
                              />
                            ))}
                            <input
                              type="text"
                              dir="ltr"
                              value={kwColor}
                              onChange={e => setKwColor(e.target.value)}
                              className="w-20 h-6 px-1.5 text-[11px] font-mono rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100"
                              placeholder="#f59e0b"
                            />
                          </div>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <input
                            type="text"
                            dir="auto"
                            value={kwQuestion}
                            onChange={e => setKwQuestion(e.target.value)}
                            placeholder={quizIsArabic ? 'كلمة من السؤال' : 'Question keyword'}
                            className="h-8 px-2.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100"
                          />
                          <input
                            type="text"
                            dir="auto"
                            value={kwAnswer}
                            onChange={e => setKwAnswer(e.target.value)}
                            placeholder={quizIsArabic ? 'كلمة من الإجابة' : 'Answer keyword'}
                            className="h-8 px-2.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100"
                          />
                          <input
                            type="text"
                            dir="rtl"
                            value={kwLink}
                            onChange={e => setKwLink(e.target.value)}
                            placeholder={quizIsArabic ? 'الرابط بالعربي (مثال: X يعني Y)' : 'Short link'}
                            className="h-8 px-2.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100"
                          />
                        </div>
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingKeywordForId(null)}
                            className="px-2.5 py-1 text-xs text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200 cursor-pointer"
                          >
                            {quizIsArabic ? 'إلغاء' : 'Cancel'}
                          </button>
                          <button
                            type="button"
                            onClick={handleSaveInlineKeywordHint}
                            className="btn-tactile-primary px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer"
                          >
                            {quizIsArabic ? 'حفظ' : 'Save'}
                          </button>
                        </div>
                      </div>
                    )}

                    <h1 dir="auto" className="text-base sm:text-xl font-semibold text-zinc-900 dark:text-zinc-100 leading-snug sm:leading-relaxed">
                      {hintsVisible
                        ? renderHighlightedText(currentQuestion.question_text, currentHint?.question_keyword, hintColor)
                        : currentQuestion.question_text}
                    </h1>
                  </div>

                  {/* 3. Tactile Option Rows */}
                  <div className={`space-y-2 sm:space-y-3 ${isDrawingMode ? 'pointer-events-none select-none' : ''}`}>
                    {currentQuestion.options.map((optionText, optIndex) => {
                      const letter = optionLetters[optIndex] || `${optIndex + 1}`;
                      const isSelected = selectedOption === optIndex;
                      const isCorrectAnswer = optIndex === currentQuestion.correct_index;

                      let cardClasses = 'bg-white dark:bg-[#18181b] border border-zinc-200/90 dark:border-zinc-800 border-b-2 border-b-zinc-300/80 dark:border-b-zinc-700 hover:bg-zinc-50/80 dark:hover:bg-zinc-800/80 hover:border-zinc-300 dark:hover:border-zinc-700 active:translate-y-[1px] text-zinc-800 dark:text-zinc-200';
                      let badgeClasses = 'text-zinc-600 dark:text-zinc-400';
                      let textClasses = 'text-zinc-800 dark:text-zinc-200 font-normal';
                      let animationClass = '';

                      if (feedbackMode === 'end') {
                        if (isSelected) {
                          cardClasses = 'bg-zinc-900/[0.03] dark:bg-[#00bcff]/10 border border-zinc-900 dark:border-[#00bcff] border-b-2 border-b-zinc-900 dark:border-b-[#00bcff] ring-1 ring-zinc-900 dark:ring-[#00bcff] text-zinc-950 dark:text-white font-semibold';
                          badgeClasses = 'bg-zinc-900 dark:bg-[#00bcff] text-white border-zinc-900 dark:border-[#00bcff]';
                          textClasses = 'text-zinc-950 dark:text-white font-semibold';
                        }
                      } else {
                        if (!isAnswerSubmitted) {
                          if (isSelected) {
                            cardClasses = 'bg-zinc-900/[0.03] dark:bg-[#00bcff]/10 border border-zinc-900 dark:border-[#00bcff] border-b-2 border-b-zinc-900 dark:border-b-[#00bcff] ring-1 ring-zinc-900 dark:ring-[#00bcff] text-zinc-950 dark:text-white font-semibold';
                            badgeClasses = 'bg-zinc-900 dark:bg-[#00bcff] text-white border-zinc-900 dark:border-[#00bcff]';
                            textClasses = 'text-zinc-950 dark:text-white font-semibold';
                          }
                        } else {
                          if (isCorrectAnswer) {
                            cardClasses = 'bg-emerald-50/60 dark:bg-emerald-950/40 border border-emerald-600 dark:border-emerald-500 border-b-2 border-b-emerald-700 dark:border-b-emerald-600 text-emerald-950 dark:text-emerald-200 font-semibold';
                            badgeClasses = 'bg-emerald-600 text-white border-emerald-700';
                            textClasses = 'text-emerald-950 dark:text-emerald-200 font-semibold';
                          } else if (isSelected && !isCorrectAnswer) {
                            cardClasses = 'bg-rose-50/60 dark:bg-rose-950/40 border border-rose-600 dark:border-rose-500 border-b-2 border-b-rose-700 dark:border-b-rose-600 text-rose-950 dark:text-rose-200 font-semibold animate-answer-nudge';
                            badgeClasses = 'bg-rose-600 text-white border-rose-700';
                            textClasses = 'text-rose-950 dark:text-rose-200 font-semibold';
                          } else {
                            cardClasses = 'border border-zinc-200/60 dark:border-zinc-800/60 bg-white/60 dark:bg-zinc-900/40 opacity-40 cursor-not-allowed text-zinc-500 dark:text-zinc-500';
                          }
                        }
                      }

                      const showOptionHighlight =
                        hintsVisible && isAnswerSubmitted && isCorrectAnswer && currentHint?.answer_keyword;

                      return (
                        <button
                          key={optIndex}
                          disabled={feedbackMode === 'instant' && isAnswerSubmitted}
                          onClick={() => handleSelectOption(optIndex)}
                          className={`w-full text-start px-3 py-2.5 sm:px-4 sm:py-3.5 rounded-lg sm:rounded-xl transition-all text-xs sm:text-base flex items-center justify-between group focus:outline-none focus-visible:ring-1 focus-visible:ring-zinc-900 cursor-pointer ${cardClasses} ${animationClass}`}
                        >
                          <div className="flex items-center gap-2.5 sm:gap-3.5 flex-1">
                            <span className={`kbd-keycap flex-shrink-0 text-[10px] sm:text-xs min-w-5 h-5 sm:min-w-5.5 sm:h-5.5 ${badgeClasses}`}>
                              {letter}
                            </span>

                            <span
                              dir={!/[\u0600-\u06FF]/.test(optionText) ? 'ltr' : 'auto'}
                              className={`text-xs sm:text-base leading-relaxed flex-1 ${
                                !/[\u0600-\u06FF]/.test(optionText) ? 'text-left' : 'text-start'
                              } ${textClasses}`}
                            >
                              {showOptionHighlight
                                ? renderHighlightedText(optionText, currentHint?.answer_keyword, hintColor)
                                : optionText}
                            </span>
                          </div>

                          {/* Status Indicator Icon */}
                          <div className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0 ms-2 sm:ms-3">
                            {feedbackMode === 'instant' && isAnswerSubmitted ? (
                              isCorrectAnswer ? (
                                <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                              ) : isSelected ? (
                                <XCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
                              ) : null
                            ) : (
                              <span className="hidden sm:inline-block text-[11px] font-mono text-zinc-400 group-hover:text-zinc-600">
                                {optIndex + 1}
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* P2: Pen Drawing Canvas Overlay (covers only Question + Options) */}
                  <QuestionDrawingCanvas
                    strokes={strokesByQuestion[currentQuestion.id] || []}
                    onChangeStrokes={next =>
                      setStrokesByQuestion(prev => ({
                        ...prev,
                        [currentQuestion.id]: next,
                      }))
                    }
                    isDrawingMode={isDrawingMode}
                    onToggleDrawingMode={() => setIsDrawingMode(prev => !prev)}
                    isArabic={quizIsArabic}
                  />
                </div>

                {/* 4. Explanation Box & Immediate Mobile Action Button */}
                {feedbackMode === 'instant' && isAnswerSubmitted && (
                  <div className="mt-2.5 sm:mt-4 p-3 sm:p-4 rounded-xl bg-zinc-100/90 dark:bg-zinc-900/90 border border-zinc-200 dark:border-zinc-800 text-zinc-800 dark:text-zinc-200 text-xs sm:text-sm animate-slide-up-fade text-start space-y-2">
                    <div className="flex items-center gap-2 font-semibold text-xs text-zinc-900 dark:text-zinc-100">
                      {selectedOption === currentQuestion.correct_index ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                          <span className="text-emerald-700 dark:text-emerald-400">{quizIsArabic ? 'إجابة صحيحة' : 'Correct Answer'}</span>
                        </>
                      ) : (
                        <>
                          <XCircle className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
                          <span className="text-rose-700 dark:text-rose-400">{quizIsArabic ? 'إجابة غير صحيحة' : 'Incorrect Answer'}</span>
                        </>
                      )}
                    </div>

                    {hintsVisible && currentHint?.link_ar && (
                      <div
                        className="px-3 py-1.5 rounded-lg text-xs font-semibold border flex items-center gap-2 flex-wrap"
                        style={{
                          backgroundColor: `${hintColor}18`,
                          borderColor: `${hintColor}55`,
                        }}
                      >
                        {currentHint.question_keyword && (
                          <span dir="auto" className="font-mono">{currentHint.question_keyword}</span>
                        )}
                        <span className="opacity-60">←</span>
                        <span dir="rtl">{currentHint.link_ar}</span>
                        <span className="opacity-60">→</span>
                        {currentHint.answer_keyword && (
                          <span dir="auto" className="font-mono">{currentHint.answer_keyword}</span>
                        )}
                      </div>
                    )}

                    <p
                      dir="auto"
                      style={{ unicodeBidi: 'plaintext', whiteSpace: 'pre-line' }}
                      className="text-[15px] text-zinc-700 dark:text-zinc-300 leading-[1.8] m-0 font-normal"
                    >
                      {currentQuestion.explanation}
                    </p>

                </div>
              )}
            </>
          );
        })()}
        </div>
        ) : (
          /* Stacked / Scroll Exam Paper Mode (ورقة امتحان) */
          <div className="space-y-4 sm:space-y-6 pb-6">
            {/* Top Status Banner for Scroll Mode */}
            <div className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-white dark:bg-[#141417] border border-zinc-200 dark:border-zinc-800 shadow-2xs">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-zinc-900 dark:text-zinc-100">
                  {quiz.title}
                </span>
                <span className="text-[11px] px-2 py-0.5 rounded-md bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 font-medium">
                  {feedbackMode === 'end'
                    ? (quizIsArabic ? 'اختبار عادي' : 'Exam Mode')
                    : (quizIsArabic ? 'تصحيح فوري' : 'Instant Mode')}
                </span>
              </div>
              <span className="text-xs font-bold tabular-nums px-2.5 py-1 rounded-lg bg-[#00bcff]/10 text-[#00bcff]">
                {quizIsArabic
                  ? `${answeredCount} من ${totalQuestions}`
                  : `${answeredCount} of ${totalQuestions}`}
              </span>
            </div>

            {activeQuestions.map((q, qIdx) => {
              const qHint = localKeywordOverrides[q.id] ?? q.keyword_hint;
              const qHintsVisible = feedbackMode !== 'end' && showKeywordHint;
              const qHintColor = qHint?.color || '#f59e0b';
              const instantAnswer = feedbackMode === 'instant'
                ? userAnswers.find(a => a.questionId === q.id)
                : undefined;
              const examSelected = feedbackMode === 'end' ? (answersMap[q.id] ?? null) : null;
              const isQSubmitted = feedbackMode === 'instant' && Boolean(instantAnswer);
              const qSelected = feedbackMode === 'instant' ? (instantAnswer?.selectedIndex ?? null) : examSelected;
              const isQFlagged = flaggedIds.includes(q.id);

              return (
                <div
                  key={q.id}
                  id={`scroll-q-${q.id}`}
                  className="bg-white dark:bg-[#141417] border border-zinc-200/90 dark:border-zinc-800 rounded-2xl p-4 sm:p-6 shadow-2xs space-y-3"
                >
                  <div className="relative">
                    {/* Card Header */}
                    <div className="flex items-center justify-between gap-2 mb-2.5 flex-wrap">
                      <div className="flex items-center gap-2">
                        <span className="px-2.5 py-0.5 rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-bold tabular-nums">
                          {quizIsArabic ? `سؤال ${qIdx + 1}` : `Q${qIdx + 1}`}
                        </span>
                        {(q.question_type === 'true_false' || q.options.length === 2) && (
                          <span className="text-[10px] sm:text-[11px] font-semibold px-2 py-0.5 rounded bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 border border-sky-200/70 dark:border-sky-800">
                            {quizIsArabic ? 'صح / خطأ' : 'True / False'}
                          </span>
                        )}
                        {isQSubmitted && (
                          <span
                            className={`text-[11px] font-bold px-2 py-0.5 rounded-md ${
                              instantAnswer?.isCorrect
                                ? 'bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400'
                                : 'bg-rose-100 dark:bg-rose-950/50 text-rose-700 dark:text-rose-400'
                            }`}
                          >
                            {instantAnswer?.isCorrect
                              ? (quizIsArabic ? 'صحيح' : 'Correct')
                              : (quizIsArabic ? 'خطأ' : 'Wrong')}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleToggleFlag(q.id)}
                          className={`p-1.5 rounded-lg border text-xs cursor-pointer transition-colors ${
                            isQFlagged
                              ? 'bg-amber-500/15 border-amber-500/40 text-amber-500'
                              : 'border-zinc-200 dark:border-zinc-800 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200'
                          }`}
                          title={quizIsArabic ? 'تعلّيم السؤال' : 'Flag'}
                        >
                          <Flag className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Question Text */}
                    <h2 dir="auto" className="text-base sm:text-lg font-semibold text-zinc-900 dark:text-zinc-100 leading-relaxed mb-3.5">
                      {qHintsVisible
                        ? renderHighlightedText(q.question_text, qHint?.question_keyword, qHintColor)
                        : q.question_text}
                    </h2>

                    {/* Options */}
                    <div className={`space-y-2 ${isDrawingMode ? 'pointer-events-none select-none' : ''}`}>
                      {q.options.map((optionText, optIndex) => {
                        const letter = optionLetters[optIndex] || `${optIndex + 1}`;
                        const isSelected = qSelected === optIndex;
                        const isCorrectAnswer = optIndex === q.correct_index;

                        let cardClasses = 'bg-zinc-50/70 dark:bg-[#18181b] border border-zinc-200/90 dark:border-zinc-800 hover:bg-zinc-100/70 dark:hover:bg-zinc-800/80 text-zinc-800 dark:text-zinc-200';
                        let badgeClasses = 'text-zinc-600 dark:text-zinc-400';
                        let textClasses = 'text-zinc-800 dark:text-zinc-200 font-normal';

                        if (feedbackMode === 'end') {
                          if (isSelected) {
                            cardClasses = 'bg-zinc-900/[0.04] dark:bg-[#00bcff]/10 border border-zinc-900 dark:border-[#00bcff] ring-1 ring-zinc-900 dark:ring-[#00bcff] text-zinc-950 dark:text-white font-semibold';
                            badgeClasses = 'bg-zinc-900 dark:bg-[#00bcff] text-white border-zinc-900 dark:border-[#00bcff]';
                            textClasses = 'text-zinc-950 dark:text-white font-semibold';
                          }
                        } else if (isQSubmitted) {
                          if (isCorrectAnswer) {
                            cardClasses = 'bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-600 dark:border-emerald-500 text-emerald-950 dark:text-emerald-200 font-semibold';
                            badgeClasses = 'bg-emerald-600 text-white border-emerald-700';
                            textClasses = 'text-emerald-950 dark:text-emerald-200 font-semibold';
                          } else if (isSelected && !isCorrectAnswer) {
                            cardClasses = 'bg-rose-50/70 dark:bg-rose-950/40 border border-rose-600 dark:border-rose-500 text-rose-950 dark:text-rose-200 font-semibold';
                            badgeClasses = 'bg-rose-600 text-white border-rose-700';
                            textClasses = 'text-rose-950 dark:text-rose-200 font-semibold';
                          } else {
                            cardClasses = 'border border-zinc-200/60 dark:border-zinc-800/60 bg-white/50 dark:bg-zinc-900/30 opacity-45 cursor-not-allowed';
                          }
                        }

                        const showOptHighlight =
                          qHintsVisible && isQSubmitted && isCorrectAnswer && qHint?.answer_keyword;

                        return (
                          <button
                            key={optIndex}
                            type="button"
                            disabled={feedbackMode === 'instant' && isQSubmitted}
                            onClick={() => handleSelectOptionForQuestion(q, optIndex)}
                            className={`w-full text-start px-3.5 py-3 rounded-xl transition-all text-xs sm:text-base flex items-center justify-between cursor-pointer ${cardClasses}`}
                          >
                            <div className="flex items-center gap-3 flex-1">
                              <span className={`kbd-keycap shrink-0 text-[10px] sm:text-xs min-w-5 h-5 sm:min-w-5.5 sm:h-5.5 ${badgeClasses}`}>
                                {letter}
                              </span>
                              <span
                                dir={!/[\u0600-\u06FF]/.test(optionText) ? 'ltr' : 'auto'}
                                className={`text-xs sm:text-base leading-relaxed flex-1 ${
                                  !/[\u0600-\u06FF]/.test(optionText) ? 'text-left' : 'text-start'
                                } ${textClasses}`}
                              >
                                {showOptHighlight
                                  ? renderHighlightedText(optionText, qHint?.answer_keyword, qHintColor)
                                  : optionText}
                              </span>
                            </div>

                            {isQSubmitted && (
                              <div className="shrink-0 ms-2">
                                {isCorrectAnswer ? (
                                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                                ) : isSelected ? (
                                  <XCircle className="w-4 h-4 text-rose-600" />
                                ) : null}
                              </div>
                            )}
                          </button>
                        );
                      })}
                    </div>

                    <QuestionDrawingCanvas
                      strokes={strokesByQuestion[q.id] || []}
                      onChangeStrokes={next =>
                        setStrokesByQuestion(prev => ({
                          ...prev,
                          [q.id]: next,
                        }))
                      }
                      isDrawingMode={isDrawingMode}
                      onToggleDrawingMode={() => setIsDrawingMode(prev => !prev)}
                      isArabic={quizIsArabic}
                      showControls={false}
                      tool={drawTool}
                      onChangeTool={setDrawTool}
                      color={drawColor}
                      onChangeColor={setDrawColor}
                      showStrokes={showAllStrokes}
                      onToggleShowStrokes={() => setShowAllStrokes(prev => !prev)}
                    />
                  </div>

                  {/* Instant Explanation per question in Scroll mode */}
                  {feedbackMode === 'instant' && isQSubmitted && (
                    <div className="mt-3 p-3.5 rounded-xl bg-zinc-100/90 dark:bg-zinc-900/90 border border-zinc-200 dark:border-zinc-800 space-y-2 text-start">
                      {qHintsVisible && qHint?.link_ar && (
                        <div
                          className="px-3 py-1.5 rounded-lg text-xs font-semibold border flex items-center gap-2 flex-wrap"
                          style={{
                            backgroundColor: `${qHintColor}18`,
                            borderColor: `${qHintColor}55`,
                          }}
                        >
                          {qHint.question_keyword && <span dir="auto" className="font-mono">{qHint.question_keyword}</span>}
                          <span className="opacity-60">←</span>
                          <span dir="rtl">{qHint.link_ar}</span>
                          <span className="opacity-60">→</span>
                          {qHint.answer_keyword && <span dir="auto" className="font-mono">{qHint.answer_keyword}</span>}
                        </div>
                      )}
                      <p
                        dir="auto"
                        style={{ unicodeBidi: 'plaintext', whiteSpace: 'pre-line' }}
                        className="text-[15px] text-zinc-700 dark:text-zinc-300 leading-[1.8] m-0"
                      >
                        {q.explanation}
                      </p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
        </div>
      </main>

      {/* Floating Pen Palette in Scroll Mode when Drawing Mode is active */}
      {displayMode === 'scroll' && isDrawingMode && (
        <div className="fixed bottom-16 sm:bottom-18 end-3 sm:end-6 z-40 flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-white/95 dark:bg-zinc-900/95 border border-zinc-200 dark:border-zinc-700 shadow-xl backdrop-blur-sm animate-fade-in max-w-[calc(100vw-1.5rem)] flex-wrap">
          <button
            type="button"
            onClick={() => setDrawTool('pen')}
            className={`p-1.5 rounded-full cursor-pointer transition-colors ${
              drawTool === 'pen' ? 'bg-zinc-900 text-white dark:bg-[#00bcff] dark:text-zinc-950' : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-white'
            }`}
            title={quizIsArabic ? 'قلم' : 'Pen'}
          >
            <PenTool className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setDrawTool('highlighter')}
            className={`p-1.5 rounded-full cursor-pointer transition-colors ${
              drawTool === 'highlighter' ? 'bg-zinc-900 text-white dark:bg-[#00bcff] dark:text-zinc-950' : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-white'
            }`}
            title={quizIsArabic ? 'هايلايتر' : 'Highlighter'}
          >
            <Highlighter className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setDrawTool('eraser')}
            className={`p-1.5 rounded-full cursor-pointer transition-colors ${
              drawTool === 'eraser' ? 'bg-rose-600 text-white' : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-white'
            }`}
            title={quizIsArabic ? 'ممحاة' : 'Eraser'}
          >
            <Eraser className="w-3.5 h-3.5" />
          </button>
          <span className="w-px h-4 bg-zinc-200 dark:bg-zinc-700 mx-0.5" />
          {['#ef4444', '#f59e0b', '#00bcff'].map(c => (
            <button
              key={c}
              type="button"
              onClick={() => {
                setDrawColor(c);
                if (drawTool === 'eraser') setDrawTool('pen');
              }}
              className={`w-4 h-4 rounded-full cursor-pointer transition-transform ${
                drawColor === c && drawTool !== 'eraser' ? 'scale-125 ring-2 ring-zinc-900 dark:ring-white' : ''
              }`}
              style={{ backgroundColor: c }}
            />
          ))}
        </div>
      )}

      {/* 5. Bottom Navigation Bar (Single Clear Action) */}
      <footer className="shrink-0 sticky bottom-0 bg-white/95 dark:bg-[#09090b]/95 backdrop-blur-xs border-t border-zinc-200/80 dark:border-zinc-800 py-2.5 px-3.5 sm:px-8 z-30 pb-[max(0.6rem,env(safe-area-inset-bottom))]">
        <div className="max-w-3xl mx-auto flex items-center justify-between gap-2 sm:gap-3">
          {displayMode === 'scroll' ? (
            <>
              <div className="flex items-center gap-2 min-w-0">
                <div className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 tabular-nums truncate">
                  {quizIsArabic
                    ? `تم حل ${answeredCount} من ${totalQuestions}`
                    : `${answeredCount} of ${totalQuestions} answered`}
                </div>
                {Object.values(strokesByQuestion).some(arr => arr.length > 0) && !isDrawingMode && (
                  <button
                    type="button"
                    onClick={() => setShowAllStrokes(prev => !prev)}
                    className="btn-tactile-secondary w-8 h-8 rounded-lg flex items-center justify-center cursor-pointer shrink-0"
                    title={showAllStrokes ? (quizIsArabic ? 'إخفاء الرسم' : 'Hide marks') : (quizIsArabic ? 'إظهار الرسم' : 'Show marks')}
                  >
                    {showAllStrokes ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                  </button>
                )}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setIsDrawingMode(prev => !prev)}
                  className={`h-10 px-3 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
                    isDrawingMode
                      ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                      : 'btn-tactile-secondary'
                  }`}
                  title={quizIsArabic ? 'وضع الرسم بالقلم (D)' : 'Drawing Mode (D)'}
                >
                  {isDrawingMode ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>{quizIsArabic ? 'تم' : 'Done'}</span>
                    </>
                  ) : (
                    <>
                      <PenTool className="w-3.5 h-3.5" />
                      <span>{quizIsArabic ? 'رسم' : 'Draw'}</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleFinishScrollQuiz}
                  className="btn-tactile-primary inline-flex items-center justify-center gap-1.5 h-10 px-4 sm:px-6 rounded-xl text-xs sm:text-sm font-semibold cursor-pointer"
                >
                  <span>{quizIsArabic ? 'إنهاء الاختبار وعرض النتيجة' : 'Finish & View Results'}</span>
                  <ArrowRight className={`w-4 h-4 ${quizIsArabic ? 'rotate-180' : ''}`} />
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="hidden sm:flex items-center gap-2 text-xs text-zinc-400 font-normal">
                {feedbackMode === 'end' ? (
                  <span>{quizIsArabic ? 'اختر إجابة ثم اضغط التالي' : 'Select an option and click Next'}</span>
                ) : !isAnswerSubmitted ? (
                  <span>{quizIsArabic ? 'اختر إجابة أو اضغط 1-4 للتقييم الفوري' : 'Select an option or press 1-4 for instant feedback'}</span>
                ) : (
                  <span>{quizIsArabic ? 'اضغط Enter أو التالي للمتابعة' : 'Press Enter ↵ or Next to continue'}</span>
                )}
              </div>

              <div className="w-full sm:w-auto flex items-center justify-between sm:justify-end gap-2.5">
                {currentIndex > 0 && (
                  <button
                    onClick={handleExamPrevious}
                    className="btn-tactile-secondary inline-flex items-center gap-1.5 h-10 px-3.5 rounded-xl text-xs font-medium cursor-pointer shrink-0"
                  >
                    <ChevronLeft className={`w-3.5 h-3.5 ${quizIsArabic ? 'rotate-180' : ''}`} />
                    <span>{quizIsArabic ? 'السابق' : 'Previous'}</span>
                  </button>
                )}

                {feedbackMode === 'end' ? (
                  <button
                    onClick={handleExamNext}
                    disabled={selectedOption === null}
                    className="btn-tactile-primary inline-flex items-center justify-center gap-1.5 h-10 px-5 sm:px-6 rounded-xl text-xs sm:text-sm font-semibold cursor-pointer flex-1 sm:flex-none disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <span>
                      {isLastQuestion
                        ? (quizIsArabic ? 'إنهاء الاختبار وعرض النتيجة' : 'Submit Exam & View Results')
                        : (quizIsArabic ? 'السؤال التالي' : 'Next Question')}
                    </span>
                    <ArrowRight className={`w-4 h-4 ${quizIsArabic ? 'rotate-180' : ''}`} />
                  </button>
                ) : !isAnswerSubmitted ? (
                  <button
                    disabled
                    className="btn-tactile-secondary inline-flex items-center justify-center gap-1.5 h-10 px-5 sm:px-6 rounded-xl text-xs sm:text-sm font-medium opacity-50 cursor-not-allowed flex-1 sm:flex-none"
                  >
                    <span>{quizIsArabic ? 'اختر إجابة' : 'Select an answer'}</span>
                    <ArrowRight className={`w-4 h-4 ${quizIsArabic ? 'rotate-180' : ''}`} />
                  </button>
                ) : (
                  <button
                    onClick={handleNextInstantQuestion}
                    className="btn-tactile-primary inline-flex items-center justify-center gap-1.5 h-10 px-5 sm:px-6 rounded-xl text-xs sm:text-sm font-semibold cursor-pointer flex-1 sm:flex-none"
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
            </>
          )}
        </div>

        {/* One-time Keyboard Shortcut Hint */}
        {showShortcutHint && (
          <div className="max-w-3xl mx-auto mt-1.5 hidden sm:flex items-center justify-between text-[11px] text-zinc-500 dark:text-zinc-400 bg-zinc-100/80 dark:bg-zinc-900/70 px-3 py-1 rounded-lg">
            <span>
              {quizIsArabic
                ? 'اختصارات: 1-4 أو A-D للاختيار • الأسهم للتنقل • F للتعلّيم • Esc لإغلاق النوافذ'
                : 'Shortcuts: 1-4 / A-D select • Arrows navigate • F flag • Esc close'}
            </span>
            <button
              type="button"
              onClick={() => {
                setShowShortcutHint(false);
                try {
                  localStorage.setItem('cequ_shortcut_hint_seen', '1');
                } catch {}
              }}
              className="text-[#00bcff] font-semibold cursor-pointer"
            >
              {quizIsArabic ? 'فهمت' : 'Got it'}
            </button>
          </div>
        )}
      </footer>

      {/* Question Navigator Grid Drawer */}
      {showNavigator && (
        <div
          className="fixed inset-0 z-50 bg-zinc-950/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setShowNavigator(false)}
        >
          <div
            onClick={e => e.stopPropagation()}
            className="w-full max-w-md bg-white dark:bg-[#121214] border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 sm:p-5 space-y-3 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold">
                {quizIsArabic ? 'شبكة الأسئلة' : 'Question Navigator'}
              </h3>
              <button
                type="button"
                onClick={() => setShowNavigator(false)}
                className="text-xs font-semibold text-zinc-500 hover:text-zinc-900 dark:hover:text-white cursor-pointer"
              >
                {quizIsArabic ? 'إغلاق' : 'Close'}
              </button>
            </div>
            <div className="grid grid-cols-6 sm:grid-cols-8 gap-1.5 max-h-[55dvh] overflow-y-auto">
              {activeQuestions.map((qItem, idx) => {
                const isCurr = idx === currentIndex;
                const isFlagged = flaggedIds.includes(qItem.id);
                const isAnswered =
                  feedbackMode === 'end'
                    ? answersMap[qItem.id] !== undefined
                    : userAnswers.some(a => a.questionId === qItem.id);

                return (
                  <button
                    key={qItem.id}
                    type="button"
                    onClick={() => {
                      setCurrentIndex(idx);
                      setSelectedOption(null);
                      setIsAnswerSubmitted(false);
                      setShowNavigator(false);
                      if (displayMode === 'scroll') {
                        setTimeout(() => {
                          document.getElementById(`scroll-q-${qItem.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                        }, 50);
                      }
                    }}
                    className={`h-9 rounded-lg text-xs font-semibold border relative cursor-pointer transition-colors ${
                      isCurr
                        ? 'border-[#00bcff] bg-[#00bcff]/15 text-[#00bcff]'
                        : isAnswered
                          ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                          : 'border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400'
                    }`}
                  >
                    {idx + 1}
                    {isFlagged && (
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-500 absolute top-1 end-1" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Pause Overlay (Timer Stopped, Screen Blurred) */}
      {isPaused && (
        <div className="fixed inset-0 z-50 bg-zinc-950/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#121214] border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 max-w-sm w-full text-center space-y-4 shadow-2xl">
            <Pause className="w-10 h-10 text-[#00bcff] mx-auto" />
            <div>
              <h3 className="text-base font-bold">
                {quizIsArabic ? 'الاختبار متوقف مؤقتاً' : 'Quiz Paused'}
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                {quizIsArabic ? 'تم إيقاف المؤقت. اضغط استكمال للمتابعة.' : 'Timer is paused. Click resume to continue.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setIsPaused(false)}
              className="btn-tactile-primary w-full h-10 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>{quizIsArabic ? 'استكمال الاختبار' : 'Resume Quiz'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Exit Confirmation Modal */}
      {showExitConfirm && (
        <div className="fixed inset-0 z-50 bg-zinc-950/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#121214] border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 max-w-sm w-full space-y-4 shadow-2xl">
            <h3 className="text-sm font-bold">
              {quizIsArabic ? 'مغادرة الاختبار؟' : 'Leave Quiz?'}
            </h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
              {quizIsArabic
                ? 'يمكنك حفظ تقدمك الحالي والاستكمال لاحقاً من نفس السؤال، أو الخروج بدون حفظ.'
                : 'Save your current progress to resume later, or exit without saving.'}
            </p>
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowExitConfirm(false);
                  onExit();
                }}
                className="btn-tactile-primary h-10 rounded-xl text-xs font-semibold cursor-pointer"
              >
                {quizIsArabic ? 'حفظ واستكمال لاحقاً' : 'Save & Resume Later'}
              </button>
              <button
                type="button"
                onClick={() => {
                  if (progressStorageKey) {
                    try {
                      localStorage.removeItem(progressStorageKey);
                    } catch {}
                  }
                  setShowExitConfirm(false);
                  onExit();
                }}
                className="h-9 rounded-xl border border-rose-200 dark:border-rose-900/60 text-rose-600 dark:text-rose-400 text-xs font-semibold hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
              >
                {quizIsArabic ? 'خروج بدون حفظ' : 'Exit Without Saving'}
              </button>
              <button
                type="button"
                onClick={() => setShowExitConfirm(false)}
                className="h-9 rounded-xl text-xs font-semibold text-zinc-500 hover:text-zinc-900 dark:hover:text-white cursor-pointer"
              >
                {quizIsArabic ? 'إلغاء' : 'Cancel'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* In-Quiz Settings Modal (accessible anytime via ⚙️) */}
      {showSettingsModal && (
        <div
          className="fixed inset-0 z-50 bg-zinc-950/75 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setShowSettingsModal(false)}
        >
          <div
            className="bg-white dark:bg-[#121214] border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 max-w-md w-full space-y-4 shadow-2xl text-start"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold flex items-center gap-2 text-zinc-900 dark:text-zinc-100">
                <Settings className="w-4 h-4 text-[#00bcff]" />
                <span>{quizIsArabic ? 'إعدادات الاختبار' : 'Quiz Settings'}</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowSettingsModal(false)}
                className="w-7 h-7 rounded-lg flex items-center justify-center text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-xs cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Display Mode */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-zinc-600 dark:text-zinc-400 block">
                {quizIsArabic ? 'طريقة عرض الأسئلة' : 'Question Layout'}
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handleSetDisplayMode('single')}
                  className={`p-2.5 rounded-xl border text-start transition-all cursor-pointer ${
                    displayMode === 'single'
                      ? 'border-[#00bcff] bg-[#00bcff]/10 text-zinc-900 dark:text-white'
                      : 'border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400'
                  }`}
                >
                  <div className="text-xs font-bold">{quizIsArabic ? 'سؤال بسؤال' : 'One by One'}</div>
                  <div className="text-[11px] opacity-75 mt-0.5">
                    {quizIsArabic ? 'تركيز على سؤال واحد' : 'Focused single card'}
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => handleSetDisplayMode('scroll')}
                  className={`p-2.5 rounded-xl border text-start transition-all cursor-pointer ${
                    displayMode === 'scroll'
                      ? 'border-[#00bcff] bg-[#00bcff]/10 text-zinc-900 dark:text-white'
                      : 'border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400'
                  }`}
                >
                  <div className="text-xs font-bold">{quizIsArabic ? 'تحت بعض (امتحان)' : 'All Stacked'}</div>
                  <div className="text-[11px] opacity-75 mt-0.5">
                    {quizIsArabic ? 'كل الأسئلة في صفحة واحدة' : 'Full exam paper scroll'}
                  </div>
                </button>
              </div>
            </div>

            {/* Mode */}
            {!lockMode && (
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-zinc-600 dark:text-zinc-400 block">
                  {quizIsArabic ? 'وضع التصحيح' : 'Feedback Mode'}
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleSetFeedbackMode('instant')}
                    className={`p-2.5 rounded-xl border text-start transition-all cursor-pointer ${
                      feedbackMode === 'instant'
                        ? 'border-[#00bcff] bg-[#00bcff]/10 text-zinc-900 dark:text-white'
                        : 'border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400'
                    }`}
                  >
                    <div className="text-xs font-bold">{quizIsArabic ? 'فوري' : 'Instant'}</div>
                    <div className="text-[11px] opacity-75 mt-0.5">
                      {quizIsArabic ? 'تصحيح وشرح بعد كل سؤال' : 'Explain after each question'}
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSetFeedbackMode('end')}
                    className={`p-2.5 rounded-xl border text-start transition-all cursor-pointer ${
                      feedbackMode === 'end'
                        ? 'border-[#00bcff] bg-[#00bcff]/10 text-zinc-900 dark:text-white'
                        : 'border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400'
                    }`}
                  >
                    <div className="text-xs font-bold">{quizIsArabic ? 'امتحان' : 'Exam'}</div>
                    <div className="text-[11px] opacity-75 mt-0.5">
                      {quizIsArabic ? 'النتيجة والشرح في الآخر' : 'Results & review at end'}
                    </div>
                  </button>
                </div>
              </div>
            )}

            {/* Shuffle & Keyword Hint Toggles */}
            <div className="space-y-2">
              {!lockMode && (
                <button
                  type="button"
                  onClick={handleToggleShuffle}
                  className="w-full flex items-center justify-between p-3 rounded-xl border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-900/50 cursor-pointer"
                >
                  <div className="text-start">
                    <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                      {quizIsArabic ? 'ترتيب عشوائي للأسئلة' : 'Shuffle Questions'}
                    </div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${
                      isShuffled
                        ? 'bg-[#00bcff]/15 text-[#00bcff]'
                        : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-500'
                    }`}
                  >
                    {isShuffled ? (quizIsArabic ? 'مفعّل' : 'ON') : (quizIsArabic ? 'متوقف' : 'OFF')}
                  </span>
                </button>
              )}

              {feedbackMode !== 'end' && (
                <button
                  type="button"
                  onClick={() => handleToggleShowKeywordHint(!showKeywordHint)}
                  className="w-full flex items-center justify-between p-3 rounded-xl border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-900/50 cursor-pointer"
                >
                  <div className="text-start">
                    <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                      {quizIsArabic ? 'إظهار الكلمة المميزة (بصمجة)' : 'Show Keyword Hint'}
                    </div>
                    <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                      {quizIsArabic ? 'تمييز الكلمة الدلالية داخل السؤال والإجابة' : 'Highlight linking keywords'}
                    </div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${
                      showKeywordHint
                        ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                        : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-500'
                    }`}
                  >
                    {showKeywordHint ? (quizIsArabic ? 'مفعّل' : 'ON') : (quizIsArabic ? 'متوقف' : 'OFF')}
                  </span>
                </button>
              )}
            </div>

            {/* Timer */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-zinc-600 dark:text-zinc-400 block">
                {quizIsArabic ? 'المؤقت' : 'Timer'}
              </label>
              <div className="flex items-center gap-1.5 flex-wrap">
                {[
                  { value: 0, label: quizIsArabic ? 'بدون' : 'Off' },
                  { value: 5, label: '5m' },
                  { value: 10, label: '10m' },
                  { value: 15, label: '15m' },
                  { value: 30, label: '30m' },
                ].map(t => (
                  <button
                    key={t.value}
                    type="button"
                    onClick={() => {
                      setTimeLimitMinutes(t.value);
                      if (t.value > 0) setSecondsElapsed(0);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                      timeLimitMinutes === t.value
                        ? 'border-[#00bcff] bg-[#00bcff]/10 text-[#00bcff]'
                        : 'border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowSettingsModal(false)}
              className="btn-tactile-primary w-full h-10 rounded-xl text-xs font-semibold cursor-pointer"
            >
              {quizIsArabic ? 'تم' : 'Done'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
