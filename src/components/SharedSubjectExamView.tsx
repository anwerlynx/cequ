import React, { useState, useMemo } from 'react';
import { Play, Globe, User, FileQuestion } from 'lucide-react';
import { SharedLecture, Quiz } from '../types/quiz';
import { DynamicIcon } from '../services/iconService';
import { QuizPlayer } from './QuizPlayer';
import { CequLogo } from './CequLogo';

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
  const [guestName, setGuestName] = useState<string>(() => {
    try {
      return sessionStorage.getItem('cequ_guest_name') || '';
    } catch {
      return '';
    }
  });
  const [hasStarted, setHasStarted] = useState(false);

  const virtualQuiz: Quiz = useMemo(() => {
    const now = Date.now();
    return {
      id: shared.id || `shared-subj-${shared.share_code}`,
      subjectId: 'shared-guest-subject',
      title: shared.course_title || shared.lecture_title,
      lecture_summary: '',
      tldr_points: [],
      custom_notes: [],
      attachments: [],
      flashcards: [],
      questions: shared.questions || [],
      difficulty: shared.difficulty || 'medium',
      language: shared.language || 'ar',
      createdAt: now,
      updatedAt: now,
    };
  }, [shared]);

  const handleStart = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = guestName.trim();
    if (!trimmed) return;
    try {
      sessionStorage.setItem('cequ_guest_name', trimmed);
    } catch {}
    setHasStarted(true);
  };

  if (hasStarted) {
    return (
      <QuizPlayer
        quiz={virtualQuiz}
        guestMode={true}
        guestName={guestName.trim()}
        shareCode={shared.share_code}
        onExit={() => setHasStarted(false)}
        onViewSummary={() => {}}
        isArabic={isArabic}
      />
    );
  }

  const totalQuestions = shared.questions?.length || 0;

  return (
    <div
      dir={isArabic ? 'rtl' : 'ltr'}
      className={`min-h-[100dvh] w-full bg-[#FAFAFA] dark:bg-[#09090b] text-zinc-900 dark:text-zinc-100 flex flex-col justify-between p-4 sm:p-6 relative overflow-x-hidden ${
        isArabic ? 'font-arabic' : 'font-sans'
      }`}
    >
      {/* Subtle Ambient Glow */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[300px] bg-[#00bcff]/10 blur-[120px] rounded-full pointer-events-none" />

      {/* Minimal Top Bar: Brand & Language Toggle only (no account/login links) */}
      <div className="w-full max-w-3xl mx-auto flex items-center justify-between z-10 pt-1">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-zinc-900 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex items-center justify-center p-1.5 shadow-xs">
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

      {/* Centered Name Entry Card */}
      <div className="w-full max-w-md mx-auto my-auto py-8 z-10">
        <div className="bg-white dark:bg-[#121214] border border-zinc-200/90 dark:border-zinc-800 rounded-2xl shadow-xl p-6 sm:p-7 space-y-6">
          {/* Subject Info */}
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
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-zinc-100 dark:bg-zinc-800/80 border border-zinc-200/70 dark:border-zinc-700/70 text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                <FileQuestion className="w-3.5 h-3.5 text-[#00bcff]" />
                <span>
                  {totalQuestions} {isArabic ? 'سؤال' : 'Questions'}
                </span>
              </div>
            </div>
          </div>

          {/* Name-only Form */}
          <form onSubmit={handleStart} className="space-y-4">
            <div>
              <label
                htmlFor="guest-name-input"
                className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-2"
              >
                {isArabic ? 'اكتب اسمك للبدء' : 'Enter your name to start'}
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-zinc-400 absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
                <input
                  id="guest-name-input"
                  type="text"
                  required
                  autoFocus
                  value={guestName}
                  onChange={e => setGuestName(e.target.value)}
                  placeholder={isArabic ? 'مثال: أحمد محمد' : 'e.g. Alex Morgan'}
                  className="w-full h-11 ps-10 pe-4 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-sm text-zinc-900 dark:text-white placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-[#00bcff]/40 focus:border-[#00bcff] transition-all"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={!guestName.trim() || totalQuestions === 0}
              className="btn-tactile-primary w-full h-11 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>{isArabic ? 'ابدأ الاختبار الآن' : 'Start Exam Now'}</span>
            </button>
          </form>
        </div>
      </div>

      <div className="h-4" />
    </div>
  );
};
