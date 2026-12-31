import React, { useState, useMemo } from 'react';
import {
  Play,
  Globe,
  User,
  FileQuestion,
  Shuffle,
  RotateCcw,
  History,
  Layers,
  Pencil,
  CheckCircle2,
  Clock,
} from 'lucide-react';
import { SharedLecture, Quiz, QuizAttempt } from '../types/quiz';
import { DynamicIcon } from '../services/iconService';
import { QuizPlayer } from './QuizPlayer';
import { CequLogo } from './CequLogo';
import { guestStorage } from '../services/guestStorage';

interface SharedSubjectExamViewProps {
  shared: SharedLecture;
  language: 'ar' | 'en';
  onToggleLanguage: () => void;
}

export const SharedSubjectExamView: React.FC<SharedSubjectExamViewProps> = ({
  shared,
  language,
  onToggleLanguage,
}) => {
  const isArabic = language === 'ar';
  const shareCode = shared.share_code;

  // Persistent guest name in localStorage (survives closing & reopening browser)
  const [guestName, setGuestName] = useState<string>(() => {
    return guestStorage.getGuestName(shareCode) || '';
  });
  const [nameInput, setNameInput] = useState<string>(() => {
    return guestStorage.getGuestName(shareCode) || '';
  });
  const [isEditingName, setIsEditingName] = useState<boolean>(() => {
    return !guestStorage.getGuestName(shareCode);
  });

  // Persistent guest attempts in localStorage
  const [attempts, setAttempts] = useState<QuizAttempt[]>(() => {
    return guestStorage.getAttempts(shareCode);
  });

  // Active tab in Subject Workspace
  const [activeTab, setActiveTab] = useState<'lectures' | 'history'>('lectures');

  // Active QuizPlayer state
  const [activeQuiz, setActiveQuiz] = useState<Quiz | null>(null);
  const [filterQuestionIds, setFilterQuestionIds] = useState<string[] | undefined>(undefined);
  const [initialShuffle, setInitialShuffle] = useState(false);

  // Build deterministic list of lectures (e.g., 50 by 50 by 50 by 50)
  const lectures: Quiz[] = useMemo(() => {
    const now = Date.now();
    if (shared.lectures_payload && shared.lectures_payload.length > 0) {
      return shared.lectures_payload.map((lec, idx) => ({
        id: `shared-${shareCode}-lec-${idx}`,
        subjectId: `shared-subj-${shareCode}`,
        title: lec.title,
        lecture_summary: lec.lecture_summary || '',
        tldr_points: lec.tldr_points || [],
        custom_notes: [],
        attachments: [],
        flashcards: lec.flashcards || [],
        questions: lec.questions || [],
        difficulty: lec.difficulty || shared.difficulty || 'medium',
        language: lec.language || shared.language || 'ar',
        createdAt: now,
        updatedAt: now,
      }));
    }

    return [
      {
        id: `shared-${shareCode}-lec-0`,
        subjectId: `shared-subj-${shareCode}`,
        title: shared.lecture_title || shared.course_title,
        lecture_summary: shared.lecture_summary || '',
        tldr_points: shared.tldr_points || [],
        custom_notes: [],
        attachments: [],
        flashcards: shared.flashcards || [],
        questions: shared.questions || [],
        difficulty: shared.difficulty || 'medium',
        language: shared.language || 'ar',
        createdAt: now,
        updatedAt: now,
      },
    ];
  }, [shared, shareCode]);

  // Combined all-questions virtual quiz (for "امتحان شامل" button)
  const combinedQuiz: Quiz = useMemo(() => {
    const now = Date.now();
    const allQuestions = lectures.flatMap(l => l.questions || []);
    return {
      id: `shared-${shareCode}-all`,
      subjectId: `shared-subj-${shareCode}`,
      title: `${shared.course_title} (${isArabic ? 'امتحان شامل' : 'Full Exam'})`,
      lecture_summary: '',
      tldr_points: [],
      custom_notes: [],
      attachments: [],
      flashcards: [],
      questions: allQuestions,
      difficulty: shared.difficulty || 'medium',
      language: shared.language || 'ar',
      createdAt: now,
      updatedAt: now,
    };
  }, [lectures, shareCode, shared.course_title, shared.difficulty, shared.language, isArabic]);

  const stats = useMemo(() => {
    const totalQuizzes = lectures.length;
    const totalQuestions = lectures.reduce((sum, q) => sum + (q.questions?.length || 0), 0);
    const quizMasteries: number[] = [];

    for (const q of lectures) {
      const qAttempts = attempts.filter(a => a.quizId === q.id);
      if (qAttempts.length > 0) {
        quizMasteries.push(qAttempts[0].accuracy);
      }
    }

    const avgMastery =
      quizMasteries.length > 0
        ? Math.round(quizMasteries.reduce((sum, val) => sum + val, 0) / quizMasteries.length)
        : 0;

    return { totalQuizzes, totalQuestions, avgMastery };
  }, [lectures, attempts]);

  const handleSaveName = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = nameInput.trim();
    if (!trimmed) return;
    guestStorage.setGuestName(shareCode, trimmed);
    setGuestName(trimmed);
    setIsEditingName(false);
  };

  const handleGuestAttemptSaved = (attempt: QuizAttempt) => {
    const updated = guestStorage.saveAttempt(shareCode, attempt);
    setAttempts(updated);
  };

  const handleStartQuiz = (
    quiz: Quiz,
    missedIds?: string[],
    shouldShuffle = false
  ) => {
    setActiveQuiz(quiz);
    setFilterQuestionIds(missedIds);
    setInitialShuffle(shouldShuffle);
  };

  const getQuizProgress = (quizId: string) => {
    const qAttempts = attempts.filter(a => a.quizId === quizId);
    if (qAttempts.length === 0) {
      return {
        attemptsCount: 0,
        lastAccuracy: null as number | null,
        bestAccuracy: null as number | null,
        missedQuestionIds: [] as string[],
      };
    }
    const latest = qAttempts[0];
    const bestAccuracy = Math.max(...qAttempts.map(a => a.accuracy));
    return {
      attemptsCount: qAttempts.length,
      lastAccuracy: latest.accuracy,
      bestAccuracy,
      missedQuestionIds: latest.missedQuestionIds || [],
    };
  };

  const getQuizTitleById = (quizId: string) => {
    if (quizId === combinedQuiz.id) return combinedQuiz.title;
    return lectures.find(l => l.id === quizId)?.title || shared.course_title;
  };

  const formatDuration = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  // Active Quiz Player Screen
  if (activeQuiz) {
    return (
      <QuizPlayer
        quiz={activeQuiz}
        filterQuestionIds={filterQuestionIds}
        initialShuffle={initialShuffle}
        guestMode={true}
        guestName={guestName}
        shareCode={shareCode}
        onGuestAttemptSaved={handleGuestAttemptSaved}
        onExit={() => {
          setActiveQuiz(null);
          setFilterQuestionIds(undefined);
          setInitialShuffle(false);
        }}
        onViewSummary={() => {}}
        isArabic={isArabic}
      />
    );
  }

  // Name Entry / Edit Screen
  if (isEditingName || !guestName) {
    return (
      <div
        dir={isArabic ? 'rtl' : 'ltr'}
        className={`min-h-[100dvh] w-full bg-[#FAFAFA] dark:bg-[#09090b] text-zinc-900 dark:text-zinc-100 flex flex-col justify-between p-4 sm:p-6 relative overflow-x-hidden ${
          isArabic ? 'font-arabic' : 'font-sans'
        }`}
      >
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[300px] bg-[#00bcff]/10 blur-[120px] rounded-full pointer-events-none" />

        <div className="w-full max-w-3xl mx-auto flex items-center justify-between z-10 pt-1">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex items-center justify-center p-1.5 shadow-xs">
              <CequLogo className="w-full h-full text-white" />
            </div>
            <span className="text-sm font-bold tracking-tight text-zinc-900 dark:text-white">
              cequ
            </span>
          </div>

          <button
            onClick={onToggleLanguage}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white transition-colors cursor-pointer"
          >
            <Globe className="w-3.5 h-3.5" />
            <span>{isArabic ? 'English' : 'العربية'}</span>
          </button>
        </div>

        <div className="w-full max-w-md mx-auto my-auto py-8 z-10">
          <div className="bg-white dark:bg-[#121214] border border-zinc-200/90 dark:border-zinc-800 rounded-2xl shadow-xl p-6 sm:p-7 space-y-6">
            <div className="flex flex-col items-center text-center space-y-3">
              <div
                className="w-14 h-14 rounded-2xl flex items-center justify-center text-white shadow-md"
                style={{ backgroundColor: shared.course_color || '#4F46E5' }}
              >
                <DynamicIcon name={shared.course_icon || 'BookOpen'} className="w-7 h-7 text-white" />
              </div>

              <div className="space-y-1.5">
                <h1 dir="auto" className="text-xl sm:text-2xl font-bold text-zinc-900 dark:text-white">
                  {shared.course_title}
                </h1>
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-zinc-100 dark:bg-zinc-800/80 border border-zinc-200/70 dark:border-zinc-700/70 text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  <FileQuestion className="w-3.5 h-3.5 text-[#00bcff]" />
                  <span>
                    {stats.totalQuizzes} {isArabic ? 'محاضرات' : 'Lectures'} • {stats.totalQuestions}{' '}
                    {isArabic ? 'سؤال' : 'Questions'}
                  </span>
                </div>
              </div>
            </div>

            <form onSubmit={handleSaveName} className="space-y-4">
              <div>
                <label
                  htmlFor="guest-name-input"
                  className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-2"
                >
                  {isArabic ? 'اكتب اسمك للدخول وحفظ تقدمك' : 'Enter your name to enter & save progress'}
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-zinc-400 absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
                  <input
                    id="guest-name-input"
                    type="text"
                    required
                    autoFocus
                    value={nameInput}
                    onChange={e => setNameInput(e.target.value)}
                    placeholder={isArabic ? 'مثال: أحمد محمد' : 'e.g. Alex Morgan'}
                    className="w-full h-11 ps-10 pe-4 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-sm text-zinc-900 dark:text-white placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-[#00bcff]/40 focus:border-[#00bcff] transition-all"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2">
                {guestName && (
                  <button
                    type="button"
                    onClick={() => setIsEditingName(false)}
                    className="btn-tactile-secondary h-11 px-4 rounded-xl text-sm font-semibold cursor-pointer"
                  >
                    {isArabic ? 'إلغاء' : 'Cancel'}
                  </button>
                )}
                <button
                  type="submit"
                  disabled={!nameInput.trim() || stats.totalQuestions === 0}
                  className="btn-tactile-primary flex-1 h-11 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>{isArabic ? 'دخول للمادة' : 'Enter Subject'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>

        <div className="h-4" />
      </div>
    );
  }

  // Full Subject Workspace View for Guest (shows 50 by 50 by 50 lectures, mastery, mistakes, history)
  return (
    <div
      dir={isArabic ? 'rtl' : 'ltr'}
      className={`min-h-[100dvh] bg-[#FAFAFA] dark:bg-[#09090b] text-zinc-900 dark:text-zinc-100 ${
        isArabic ? 'font-arabic' : 'font-sans'
      }`}
    >
      {/* Minimal Top Bar */}
      <header className="sticky top-0 z-30 bg-white/95 dark:bg-[#09090b]/95 backdrop-blur-xs border-b border-zinc-200/80 dark:border-zinc-800 px-4 sm:px-8 py-2.5">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex items-center justify-center p-1.5 shadow-xs">
              <CequLogo className="w-full h-full text-white" />
            </div>
            <span className="text-sm font-bold tracking-tight text-zinc-900 dark:text-white">
              cequ
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                setNameInput(guestName);
                setIsEditingName(true);
              }}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#00bcff]/10 border border-[#00bcff]/20 text-xs font-semibold text-[#00bcff] hover:bg-[#00bcff]/15 transition-colors cursor-pointer"
              title={isArabic ? 'تغيير الاسم' : 'Change Name'}
            >
              <User className="w-3.5 h-3.5" />
              <span>{guestName}</span>
              <Pencil className="w-3 h-3 opacity-70" />
            </button>

            <button
              onClick={onToggleLanguage}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white transition-colors cursor-pointer"
            >
              <Globe className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{isArabic ? 'English' : 'العربية'}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-3.5 py-5 sm:px-6 sm:py-6 md:px-8 space-y-5 sm:space-y-6">
        {/* Subject Header Banner */}
        <div className="p-4 sm:p-6 rounded-xl bg-white dark:bg-[#18181b] border border-zinc-200/90 dark:border-zinc-800 shadow-[0_1px_2px_rgba(0,0,0,0.03)] flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3 sm:gap-3.5 flex-1">
            <div
              className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl flex items-center justify-center text-white shrink-0 shadow-xs"
              style={{ backgroundColor: shared.course_color || '#4F46E5' }}
            >
              <DynamicIcon name={shared.course_icon || 'BookOpen'} className="w-5 h-5 text-white" />
            </div>

            <div>
              <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap mb-0.5">
                <span className="text-[10px] sm:text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">
                  {isArabic ? 'مادة دراسية' : 'Course Workspace'}
                </span>
                <span className="text-zinc-300 dark:text-zinc-700">•</span>
                <span className="text-[11px] sm:text-xs text-zinc-500 dark:text-zinc-400 font-medium">
                  {stats.totalQuizzes} {isArabic ? 'محاضرات' : 'lectures'} ({stats.totalQuestions}{' '}
                  {isArabic ? 'سؤالاً' : 'questions'})
                </span>
              </div>

              <h1 dir="auto" className="text-lg sm:text-2xl font-bold text-zinc-900 dark:text-zinc-100 tracking-tight">
                {shared.course_title}
              </h1>
            </div>
          </div>

          <div className="flex items-center justify-between md:justify-end gap-2.5 w-full md:w-auto flex-wrap">
            {attempts.length > 0 && (
              <div className="px-3 py-1.5 rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 text-start">
                <span className="text-[9px] sm:text-[10px] font-semibold text-zinc-400 dark:text-zinc-500 uppercase tracking-wider block">
                  {isArabic ? 'الإتقان' : 'Mastery'}
                </span>
                <span className="text-xs sm:text-sm font-bold text-zinc-900 dark:text-zinc-100">
                  {stats.avgMastery}%
                </span>
              </div>
            )}

            {lectures.length >= 2 && (
              <button
                onClick={() => handleStartQuiz(combinedQuiz, undefined, true)}
                className="btn-tactile-primary h-9 sm:h-10 px-3.5 sm:px-4 rounded-lg text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 cursor-pointer flex-1 md:flex-none"
              >
                <Layers className="w-3.5 h-3.5" />
                <span>
                  {isArabic
                    ? `اختبار شامل (${stats.totalQuestions} سؤال)`
                    : `Full Exam (${stats.totalQuestions})`}
                </span>
              </button>
            )}
          </div>
        </div>

        {/* Segmented Control Tabs */}
        <div className="flex items-center justify-between">
          <div className="segmented-control">
            <button
              onClick={() => setActiveTab('lectures')}
              className={`px-3 py-1.5 text-xs cursor-pointer transition-all ${
                activeTab === 'lectures' ? 'segmented-pill-active' : 'segmented-pill-inactive'
              }`}
            >
              <span>
                {isArabic ? `المحاضرات (${lectures.length})` : `Lectures (${lectures.length})`}
              </span>
            </button>

            <button
              onClick={() => setActiveTab('history')}
              className={`px-3 py-1.5 text-xs cursor-pointer transition-all ${
                activeTab === 'history' ? 'segmented-pill-active' : 'segmented-pill-inactive'
              }`}
            >
              <span>
                {isArabic ? `سجل المحاولات (${attempts.length})` : `History (${attempts.length})`}
              </span>
            </button>
          </div>
        </div>

        {/* Lectures Tab (50 by 50 by 50...) */}
        {activeTab === 'lectures' && (
          <div className="space-y-3">
            {lectures.map((quiz, idx) => {
              const progress = getQuizProgress(quiz.id);
              const qCount = quiz.questions?.length || 0;

              return (
                <div
                  key={quiz.id}
                  className="p-4 sm:p-5 rounded-xl bg-white dark:bg-[#18181b] border border-zinc-200/90 dark:border-zinc-800 shadow-[0_1px_2px_rgba(0,0,0,0.02)] hover:border-zinc-300 dark:hover:border-zinc-700 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="flex items-start gap-3 flex-1 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-zinc-100 dark:bg-zinc-800 border border-zinc-200/80 dark:border-zinc-700 flex items-center justify-center text-xs font-bold text-zinc-600 dark:text-zinc-300 shrink-0 mt-0.5">
                      {idx + 1}
                    </div>

                    <div className="min-w-0 flex-1 space-y-1.5">
                      <h3 dir="auto" className="text-sm sm:text-base font-bold text-zinc-900 dark:text-zinc-100 truncate">
                        {quiz.title}
                      </h3>

                      <div className="flex flex-wrap items-center gap-2 text-[11px]">
                        <span className="px-2 py-0.5 rounded-md bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 font-semibold">
                          {qCount} {isArabic ? 'سؤال' : 'Questions'}
                        </span>

                        {progress.lastAccuracy !== null && (
                          <span
                            className={`px-2 py-0.5 rounded-md font-semibold inline-flex items-center gap-1 ${
                              progress.lastAccuracy >= 70
                                ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                                : 'bg-amber-500/10 text-amber-600 dark:text-amber-400'
                            }`}
                          >
                            <CheckCircle2 className="w-3 h-3" />
                            {isArabic ? `آخر نتيجة: ${progress.lastAccuracy}%` : `Last: ${progress.lastAccuracy}%`}
                          </span>
                        )}

                        {progress.missedQuestionIds.length > 0 && (
                          <span className="px-2 py-0.5 rounded-md bg-rose-500/10 text-rose-600 dark:text-rose-400 font-semibold">
                            {progress.missedQuestionIds.length} {isArabic ? 'أخطاء' : 'Missed'}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Lecture Action Buttons */}
                  <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap shrink-0">
                    {progress.missedQuestionIds.length > 0 && (
                      <button
                        onClick={() => handleStartQuiz(quiz, progress.missedQuestionIds, false)}
                        className="h-9 px-3 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/20 text-amber-700 dark:text-amber-300 text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>{isArabic ? 'مراجعة الأخطاء' : 'Mistakes'}</span>
                      </button>
                    )}

                    <button
                      onClick={() => handleStartQuiz(quiz, undefined, true)}
                      className="btn-tactile-secondary h-9 px-3 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                      title={isArabic ? 'بدء بترتيب عشوائي' : 'Start Shuffled'}
                    >
                      <Shuffle className="w-3.5 h-3.5 text-zinc-500" />
                      <span>{isArabic ? 'عشوائي' : 'Shuffle'}</span>
                    </button>

                    <button
                      onClick={() => handleStartQuiz(quiz, undefined, false)}
                      className="btn-tactile-primary h-9 px-4 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer flex-1 sm:flex-none justify-center"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>{isArabic ? 'ابدأ الاختبار' : 'Start Quiz'}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Attempt History Tab */}
        {activeTab === 'history' && (
          <div className="space-y-2.5">
            {attempts.length === 0 ? (
              <div className="p-10 text-center rounded-xl bg-white dark:bg-[#18181b] border border-dashed border-zinc-300 dark:border-zinc-800 space-y-2">
                <History className="w-8 h-8 text-zinc-300 dark:text-zinc-600 mx-auto" />
                <p className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">
                  {isArabic ? 'لم تقم بأي محاولة بعد' : 'No attempts recorded yet'}
                </p>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  {isArabic
                    ? 'اختر أي محاضرة من القائمة وابدأ الاختبار ليتم حفظ نتيجتك وتقدمك هنا.'
                    : 'Start any lecture quiz to track your score and progress here.'}
                </p>
              </div>
            ) : (
              attempts.map(att => {
                const matchedQuiz =
                  att.quizId === combinedQuiz.id
                    ? combinedQuiz
                    : lectures.find(l => l.id === att.quizId);

                return (
                  <div
                    key={att.id}
                    className="p-4 rounded-xl bg-white dark:bg-[#18181b] border border-zinc-200/90 dark:border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <h4 dir="auto" className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                        {getQuizTitleById(att.quizId)}
                      </h4>
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-zinc-500 dark:text-zinc-400">
                        <span className="font-semibold text-zinc-800 dark:text-zinc-200">
                          {att.score} / {att.totalQuestions} ({att.accuracy}%)
                        </span>
                        <span>•</span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {formatDuration(att.timeSpentSeconds)}
                        </span>
                        <span>•</span>
                        <span>{new Date(att.timestamp).toLocaleString(isArabic ? 'ar-EG' : 'en-US')}</span>
                      </div>
                    </div>

                    {matchedQuiz && att.missedQuestionIds && att.missedQuestionIds.length > 0 && (
                      <button
                        onClick={() => handleStartQuiz(matchedQuiz, att.missedQuestionIds, false)}
                        className="h-8 px-3 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/20 text-amber-700 dark:text-amber-300 text-xs font-semibold flex items-center gap-1.5 cursor-pointer self-start sm:self-center"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>
                          {isArabic
                            ? `مراجعة الأخطاء (${att.missedQuestionIds.length})`
                            : `Review Missed (${att.missedQuestionIds.length})`}
                        </span>
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}
      </main>
    </div>
  );
};
