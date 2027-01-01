import React, { useState, useMemo, useEffect } from 'react';
import {
  X,
  Play,
  Zap,
  ShieldCheck,
  Shuffle,
  Clock,
  Filter,
  RotateCcw,
} from 'lucide-react';
import { Quiz, QuizSetupConfig, QuizSourceFilter } from '../types/quiz';
import { storageService } from '../services/storage';
import { mistakeBank } from '../services/mistakeBank';

interface QuizSetupModalProps {
  isOpen: boolean;
  quiz: Quiz | null;
  initialSourceFilter?: QuizSourceFilter;
  onClose: () => void;
  onStart: (quiz: Quiz, config: QuizSetupConfig, resumeSaved?: boolean) => void;
  isArabic: boolean;
}

const DEFAULT_CONFIG: QuizSetupConfig = {
  mode: 'instant',
  questionCount: 0, // 0 = all
  shuffleQuestions: false,
  shuffleOptions: false,
  timeLimitMinutes: 0,
  sourceFilter: 'all',
  showKeywordHint: true,
};

function loadSubjectSetup(subjectId: string): QuizSetupConfig {
  try {
    const raw = localStorage.getItem(`cequ_quiz_setup_${subjectId}`);
    if (!raw) return DEFAULT_CONFIG;
    return { ...DEFAULT_CONFIG, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_CONFIG;
  }
}

function saveSubjectSetup(subjectId: string, config: QuizSetupConfig): void {
  try {
    localStorage.setItem(`cequ_quiz_setup_${subjectId}`, JSON.stringify(config));
  } catch {}
}

export const QuizSetupModal: React.FC<QuizSetupModalProps> = ({
  isOpen,
  quiz,
  initialSourceFilter,
  onClose,
  onStart,
  isArabic,
}) => {
  const [config, setConfig] = useState<QuizSetupConfig>(DEFAULT_CONFIG);
  const [customCount, setCustomCount] = useState('15');
  const [isCustomCount, setIsCustomCount] = useState(false);
  const [customTimer, setCustomTimer] = useState('25');
  const [isCustomTimer, setIsCustomTimer] = useState(false);

  // Check if there is saved mid-quiz progress
  const savedProgress = useMemo(() => {
    if (!quiz) return null;
    try {
      const raw = localStorage.getItem(`cequ_active_quiz_progress_${quiz.id}`);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (typeof parsed?.currentIndex === 'number') {
        return parsed as { currentIndex: number; answersMap?: Record<string, number>; userAnswers?: unknown[] };
      }
      return null;
    } catch {
      return null;
    }
  }, [quiz, isOpen]);

  // Compute source counts for this quiz
  const sourceCounts = useMemo(() => {
    if (!quiz) return { all: 0, mistakes: 0, unseen: 0, flagged: 0 };
    const attempts = storageService.getAttempts(quiz.id);
    const answeredIds = new Set<string>();
    for (const att of attempts) {
      for (const ans of att.userAnswers) {
        if (ans.selectedIndex >= 0) answeredIds.add(ans.questionId);
      }
    }
    const activeMistakeIds = new Set(
      mistakeBank.getActive().filter(m => m.quizId === quiz.id).map(m => m.questionId)
    );
    const latestMissed = attempts[0]?.missedQuestionIds || [];
    for (const id of latestMissed) activeMistakeIds.add(id);

    const flaggedSet = new Set(mistakeBank.getFlaggedIds());

    return {
      all: quiz.questions.length,
      mistakes: quiz.questions.filter(q => activeMistakeIds.has(q.id)).length,
      unseen: quiz.questions.filter(q => !answeredIds.has(q.id)).length,
      flagged: quiz.questions.filter(q => flaggedSet.has(q.id)).length,
    };
  }, [quiz, isOpen]);

  useEffect(() => {
    if (!isOpen || !quiz) return;
    const loaded = loadSubjectSetup(quiz.subjectId);
    if (initialSourceFilter) {
      loaded.sourceFilter = initialSourceFilter;
    }
    setConfig(loaded);
    const presetCounts = [0, 10, 20, 30];
    setIsCustomCount(!presetCounts.includes(loaded.questionCount));
    if (!presetCounts.includes(loaded.questionCount)) {
      setCustomCount(String(loaded.questionCount));
    }
    const presetTimers = [0, 5, 10, 15, 30];
    setIsCustomTimer(!presetTimers.includes(loaded.timeLimitMinutes));
    if (!presetTimers.includes(loaded.timeLimitMinutes)) {
      setCustomTimer(String(loaded.timeLimitMinutes));
    }
  }, [isOpen, quiz, initialSourceFilter]);

  if (!isOpen || !quiz) return null;

  const availableForSource = sourceCounts[config.sourceFilter];

  const handleStartFresh = () => {
    try {
      localStorage.removeItem(`cequ_active_quiz_progress_${quiz.id}`);
    } catch {}
    const finalConfig: QuizSetupConfig = {
      ...config,
      questionCount: isCustomCount ? Math.max(1, parseInt(customCount, 10) || 10) : config.questionCount,
      timeLimitMinutes: isCustomTimer ? Math.max(1, parseInt(customTimer, 10) || 15) : config.timeLimitMinutes,
    };
    saveSubjectSetup(quiz.subjectId, finalConfig);
    onStart(quiz, finalConfig, false);
  };

  const handleResume = () => {
    onStart(quiz, config, true);
  };

  return (
    <div className="fixed inset-0 z-60 flex items-center justify-center p-3 sm:p-4 bg-zinc-950/75 backdrop-blur-xs animate-fade-in">
      <div
        dir={isArabic ? 'rtl' : 'ltr'}
        className="w-full max-w-lg max-h-[92dvh] bg-white dark:bg-[#121214] border border-zinc-200 dark:border-zinc-800 rounded-2xl shadow-2xl flex flex-col overflow-hidden text-zinc-900 dark:text-zinc-100"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-zinc-100 dark:border-zinc-800/80 flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h3 dir="auto" className="text-sm sm:text-base font-bold truncate">
              {quiz.title}
            </h3>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
              {isArabic ? 'إعداد الاختبار قبل البدء' : 'Configure quiz settings before starting'}
            </p>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-5 overflow-y-auto">
          {/* Resume Saved Progress Banner */}
          {savedProgress && (
            <div className="p-3.5 rounded-xl bg-[#00bcff]/10 border border-[#00bcff]/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-xs font-bold text-zinc-900 dark:text-white">
                  {isArabic
                    ? `لديك محاولة غير مكتملة (السؤال ${savedProgress.currentIndex + 1})`
                    : `Unfinished attempt found (Question ${savedProgress.currentIndex + 1})`}
                </p>
                <p className="text-[11px] text-zinc-600 dark:text-zinc-400">
                  {isArabic ? 'يمكنك الاستكمال من حيث توقفت أو البدء من جديد.' : 'Resume where you left off or start fresh.'}
                </p>
              </div>
              <button
                type="button"
                onClick={handleResume}
                className="btn-tactile-primary h-9 px-3.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>
                  {isArabic
                    ? `استكمال من السؤال ${savedProgress.currentIndex + 1}`
                    : `Resume Q${savedProgress.currentIndex + 1}`}
                </span>
              </button>
            </div>
          )}

          {/* 1. Mode */}
          <div className="space-y-2">
            <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block">
              {isArabic ? 'نظام الاختبار' : 'Quiz Mode'}
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setConfig(prev => ({ ...prev, mode: 'instant' }))}
                className={`p-3 rounded-xl border text-start cursor-pointer transition-all ${
                  config.mode === 'instant'
                    ? 'border-[#00bcff] bg-[#00bcff]/8'
                    : 'border-zinc-200 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700'
                }`}
              >
                <div className="flex items-center gap-1.5 text-xs font-bold mb-1">
                  <Zap className="w-3.5 h-3.5 text-[#00bcff]" />
                  <span>{isArabic ? 'فوري' : 'Instant Study'}</span>
                </div>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400 leading-snug">
                  {isArabic ? 'تصحيح وشرح بعد كل سؤال' : 'Feedback & explanation after each question'}
                </p>
              </button>

              <button
                type="button"
                onClick={() => setConfig(prev => ({ ...prev, mode: 'end' }))}
                className={`p-3 rounded-xl border text-start cursor-pointer transition-all ${
                  config.mode === 'end'
                    ? 'border-[#00bcff] bg-[#00bcff]/8'
                    : 'border-zinc-200 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700'
                }`}
              >
                <div className="flex items-center gap-1.5 text-xs font-bold mb-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-amber-500" />
                  <span>{isArabic ? 'امتحان' : 'Exam Mode'}</span>
                </div>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400 leading-snug">
                  {isArabic ? 'النتيجة والشرح في الآخر، بدون ملخص' : 'Score & explanations at the end, no summary'}
                </p>
              </button>
            </div>
          </div>

          {/* 2. Source Filter */}
          <div className="space-y-2">
            <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 flex items-center gap-1.5">
              <Filter className="w-3.5 h-3.5 text-zinc-400" />
              <span>{isArabic ? 'مصدر الأسئلة' : 'Question Source'}</span>
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {(
                [
                  { id: 'all', label: isArabic ? 'الكل' : 'All', count: sourceCounts.all },
                  { id: 'mistakes', label: isArabic ? 'الغلطات بس' : 'Mistakes', count: sourceCounts.mistakes },
                  { id: 'unseen', label: isArabic ? 'اللي ما اتحلش' : 'Unseen', count: sourceCounts.unseen },
                  { id: 'flagged', label: isArabic ? 'المعلّمة' : 'Flagged', count: sourceCounts.flagged },
                ] as Array<{ id: QuizSourceFilter; label: string; count: number }>
              ).map(src => (
                <button
                  key={src.id}
                  type="button"
                  disabled={src.count === 0}
                  onClick={() => setConfig(prev => ({ ...prev, sourceFilter: src.id }))}
                  className={`px-2.5 py-2 rounded-lg border text-xs font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed transition-colors ${
                    config.sourceFilter === src.id
                      ? 'border-zinc-900 dark:border-white bg-zinc-900 dark:bg-white text-white dark:text-zinc-900'
                      : 'border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300'
                  }`}
                >
                  {src.label} ({src.count})
                </button>
              ))}
            </div>
          </div>

          {/* 3. Question Count */}
          <div className="space-y-2">
            <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block">
              {isArabic ? 'عدد الأسئلة' : 'Question Count'}
            </label>
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { val: 10, label: '10' },
                { val: 20, label: '20' },
                { val: 30, label: '30' },
                { val: 0, label: isArabic ? `الكل (${availableForSource})` : `All (${availableForSource})` },
              ].map(opt => (
                <button
                  key={opt.val}
                  type="button"
                  onClick={() => {
                    setIsCustomCount(false);
                    setConfig(prev => ({ ...prev, questionCount: opt.val }));
                  }}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                    !isCustomCount && config.questionCount === opt.val
                      ? 'border-[#00bcff] bg-[#00bcff]/10 text-[#00bcff]'
                      : 'border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setIsCustomCount(true)}
                className={`px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                  isCustomCount
                    ? 'border-[#00bcff] bg-[#00bcff]/10 text-[#00bcff]'
                    : 'border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300'
                }`}
              >
                {isArabic ? 'مخصص' : 'Custom'}
              </button>
              {isCustomCount && (
                <input
                  type="number"
                  min={1}
                  max={Math.max(1, availableForSource)}
                  value={customCount}
                  onChange={e => setCustomCount(e.target.value)}
                  className="w-20 h-8 px-2.5 rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-xs font-mono text-center"
                />
              )}
            </div>
          </div>

          {/* 4. Timer */}
          <div className="space-y-2">
            <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-zinc-400" />
              <span>{isArabic ? 'المؤقت (بالدقائق)' : 'Timer (minutes)'}</span>
            </label>
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { val: 0, label: isArabic ? 'بدون' : 'None' },
                { val: 5, label: '5' },
                { val: 10, label: '10' },
                { val: 15, label: '15' },
                { val: 30, label: '30' },
              ].map(opt => (
                <button
                  key={opt.val}
                  type="button"
                  onClick={() => {
                    setIsCustomTimer(false);
                    setConfig(prev => ({ ...prev, timeLimitMinutes: opt.val }));
                  }}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                    !isCustomTimer && config.timeLimitMinutes === opt.val
                      ? 'border-[#00bcff] bg-[#00bcff]/10 text-[#00bcff]'
                      : 'border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setIsCustomTimer(true)}
                className={`px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                  isCustomTimer
                    ? 'border-[#00bcff] bg-[#00bcff]/10 text-[#00bcff]'
                    : 'border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300'
                }`}
              >
                {isArabic ? 'مخصص' : 'Custom'}
              </button>
              {isCustomTimer && (
                <input
                  type="number"
                  min={1}
                  max={240}
                  value={customTimer}
                  onChange={e => setCustomTimer(e.target.value)}
                  className="w-20 h-8 px-2.5 rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-xs font-mono text-center"
                />
              )}
            </div>
          </div>

          {/* 5. Shuffle Toggles */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
            <label className="flex items-center justify-between p-3 rounded-xl border border-zinc-200 dark:border-zinc-800 cursor-pointer">
              <span className="text-xs font-semibold flex items-center gap-1.5">
                <Shuffle className="w-3.5 h-3.5 text-zinc-400" />
                {isArabic ? 'ترتيب عشوائي للأسئلة' : 'Shuffle Questions'}
              </span>
              <input
                type="checkbox"
                checked={config.shuffleQuestions}
                onChange={e => setConfig(prev => ({ ...prev, shuffleQuestions: e.target.checked }))}
                className="accent-[#00bcff] w-4 h-4"
              />
            </label>

            <label className="flex items-center justify-between p-3 rounded-xl border border-zinc-200 dark:border-zinc-800 cursor-pointer">
              <span className="text-xs font-semibold flex items-center gap-1.5">
                <Shuffle className="w-3.5 h-3.5 text-zinc-400" />
                {isArabic ? 'ترتيب عشوائي للاختيارات' : 'Shuffle Options'}
              </span>
              <input
                type="checkbox"
                checked={config.shuffleOptions}
                onChange={e => setConfig(prev => ({ ...prev, shuffleOptions: e.target.checked }))}
                className="accent-[#00bcff] w-4 h-4"
              />
            </label>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-zinc-100 dark:border-zinc-800/80 bg-zinc-50/50 dark:bg-zinc-900/30 flex items-center justify-between gap-2 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-xs font-semibold text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
          >
            {isArabic ? 'إلغاء' : 'Cancel'}
          </button>

          <button
            type="button"
            disabled={availableForSource === 0}
            onClick={handleStartFresh}
            className="btn-tactile-primary h-10 px-5 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>{savedProgress ? (isArabic ? 'بدء من جديد' : 'Start Fresh') : (isArabic ? 'ابدأ الاختبار' : 'Start Quiz')}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
