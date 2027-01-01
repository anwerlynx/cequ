import React, { useState, useEffect, useRef } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Shuffle,
  Zap,
  RotateCcw,
  FileQuestion,
  History,
  MoreVertical,
  Play,
  Code2,
  Layers,
  Share2,
  GitMerge,
  Search,
  TrendingUp,
  ArrowUp,
  ArrowDown,
  Trash2,
  Sparkles,
} from 'lucide-react';
import type { Subject, Quiz, QuizAttempt } from '../types/quiz';
import { storageService } from '../services/storage';
import { ContextMenu } from './ContextMenu';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import { DynamicIcon } from '../services/iconService';
import { SmartCodeModal } from './SmartCodeModal';
import { MixedExamModal } from './MixedExamModal';
import { ShareQuizModal } from './ShareQuizModal';
import { ShareSubjectModal } from './ShareSubjectModal';
import { AttemptReviewModal } from './AttemptReviewModal';
import { MemorizationModeModal } from './MemorizationModeModal';

interface SubjectWorkspaceProps {
  subject: Subject;
  onBack: () => void;
  onOpenSmartPrompt: () => void;
  onStartQuiz: (quiz: Quiz, filterQuestionIds?: string[], shouldShuffle?: boolean, timeLimitMinutes?: number) => void;
  onViewSummary: (quiz: Quiz) => void;
  onRefreshStats: () => void;
  isArabic: boolean;
}

export const SubjectWorkspace: React.FC<SubjectWorkspaceProps> = ({
  subject,
  onBack,
  onOpenSmartPrompt,
  onStartQuiz,
  onViewSummary,
  onRefreshStats,
  isArabic,
}) => {
  const [quizzes, setQuizzes] = useState<Quiz[]>(() => storageService.getQuizzes(subject.id));
  const [attempts, setAttempts] = useState<QuizAttempt[]>(() => storageService.getAttempts());
  const [activeTab, setActiveTab] = useState<'lectures' | 'history'>('lectures');

  // Lecture Context Menu State
  const [contextMenuState, setContextMenuState] = useState<{
    isOpen: boolean;
    x: number;
    y: number;
    quiz: Quiz | null;
  }>({ isOpen: false, x: 0, y: 0, quiz: null });

  // Lecture Inline Rename State
  const [renamingQuizId, setRenamingQuizId] = useState<string | null>(null);
  const [renamingText, setRenamingText] = useState('');
  const renameInputRef = useRef<HTMLInputElement>(null);

  // Lecture Delete Confirm State
  const [deletingQuiz, setDeletingQuiz] = useState<Quiz | null>(null);

  // Smart Code View Modal State
  const [smartCodeQuiz, setSmartCodeQuiz] = useState<Quiz | null>(null);

  // Mixed Exam Modal State
  const [isMixedExamOpen, setIsMixedExamOpen] = useState(false);

  // Share Exam Modal State
  const [sharingQuiz, setSharingQuiz] = useState<Quiz | null>(null);

  // Memorization Mode (وضع البصمجة) State
  const [memorizingQuiz, setMemorizingQuiz] = useState<Quiz | null>(null);

  // Share Entire Subject Modal State
  const [isShareSubjectOpen, setIsShareSubjectOpen] = useState(false);

  // Attempt Review & History Filter State
  const [reviewingAttempt, setReviewingAttempt] = useState<QuizAttempt | null>(null);
  const [historySearch, setHistorySearch] = useState('');
  const [historyQuizFilter, setHistoryQuizFilter] = useState<string>('all');

  // Merge Duplicate Subject Modal State
  const [isMergeModalOpen, setIsMergeModalOpen] = useState(false);
  const [mergeTargetId, setMergeTargetId] = useState<string>('');
  const [mergeConfirmText, setMergeConfirmText] = useState<string>('');

  const otherSubjects = storageService.getSubjects().filter(s => s.id !== subject.id);
  const subjectQuizIds = new Set(quizzes.map(q => q.id));
  const subjectAttempts = attempts.filter(a => subjectQuizIds.has(a.quizId));
  const stats = storageService.getSubjectStats(subject.id);
  const inProgressQuizzes = storageService.getInProgressQuizzes(subject.id);

  const reloadData = () => {
    setQuizzes(storageService.getQuizzes(subject.id));
    setAttempts(storageService.getAttempts());
    onRefreshStats();
  };

  const handleMoveLecture = (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= quizzes.length) return;
    const ids = quizzes.map(q => q.id);
    [ids[index], ids[targetIdx]] = [ids[targetIdx], ids[index]];
    storageService.saveLectureOrder(subject.id, ids);
    setQuizzes(storageService.getQuizzes(subject.id));
  };

  // Immediately reset state whenever subject.id changes (prevents stale sidebar data)
  useEffect(() => {
    setQuizzes(storageService.getQuizzes(subject.id));
    setAttempts(storageService.getAttempts());
    setActiveTab('lectures');
    setHistorySearch('');
    setHistoryQuizFilter('all');
    setReviewingAttempt(null);
    setIsMergeModalOpen(false);
    setMergeTargetId('');
    setMergeConfirmText('');
  }, [subject.id]);

  useEffect(() => {
    const handleDataUpdated = () => {
      setQuizzes(storageService.getQuizzes(subject.id));
      setAttempts(storageService.getAttempts());
      onRefreshStats();
    };
    window.addEventListener('cequ_quiz_updated', handleDataUpdated);
    window.addEventListener('cequ_data_changed', handleDataUpdated);
    return () => {
      window.removeEventListener('cequ_quiz_updated', handleDataUpdated);
      window.removeEventListener('cequ_data_changed', handleDataUpdated);
    };
  }, [subject.id, onRefreshStats]);

  // Focus rename input when active
  useEffect(() => {
    if (renamingQuizId && renameInputRef.current) {
      renameInputRef.current.focus();
      renameInputRef.current.select();
    }
  }, [renamingQuizId]);

  // Context Menu Trigger
  const handleOpenLectureContextMenu = (quiz: Quiz, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setContextMenuState({
      isOpen: true,
      x: e.clientX,
      y: e.clientY,
      quiz,
    });
  };

  // Start Inline Rename
  const handleStartRename = (quiz: Quiz) => {
    setRenamingQuizId(quiz.id);
    setRenamingText(quiz.title);
  };

  // Save Inline Rename
  const handleSaveRename = (quizId: string) => {
    if (!renamingText.trim()) {
      setRenamingQuizId(null);
      return;
    }
    storageService.updateQuiz(quizId, { title: renamingText.trim() });
    setRenamingQuizId(null);
    reloadData();
  };

  // Delete Quiz
  const handleConfirmDelete = () => {
    if (!deletingQuiz) return;
    storageService.deleteQuiz(deletingQuiz.id);
    setDeletingQuiz(null);
    reloadData();
  };

  const getQuizAttempts = (quizId: string) => {
    return attempts.filter(a => a.quizId === quizId);
  };

  return (
    <div className="max-w-5xl mx-auto px-3.5 py-4 sm:px-6 sm:py-6 md:px-8 space-y-4 sm:space-y-6">
      {/* Back button */}
      <div>
        <button
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100 transition-colors p-1 group cursor-pointer"
        >
          <ArrowLeft className={`w-3.5 h-3.5 transition-transform group-hover:-translate-x-0.5 ${isArabic ? 'rotate-180 group-hover:translate-x-0.5' : ''}`} />
          <span>{isArabic ? 'العودة لجميع المواد' : 'Back to All Subjects'}</span>
        </button>
      </div>

      {/* Subject Header Banner */}
      <div className="p-4 sm:p-6 rounded-xl bg-white dark:bg-[#18181b] border border-zinc-200/90 dark:border-zinc-800 shadow-[0_1px_2px_rgba(0,0,0,0.03)] flex flex-col lg:flex-row lg:items-center justify-between gap-3.5 sm:gap-5">
        <div className="flex items-center gap-3 sm:gap-3.5 flex-1 min-w-0">
          <div
            className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg flex items-center justify-center text-white flex-shrink-0 font-bold text-base shadow-xs"
            style={{ backgroundColor: subject.color || '#18181b' }}
          >
            <DynamicIcon name={subject.icon} className="w-4.5 h-4.5 sm:w-5 sm:h-5 text-white" />
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap mb-0.5">
              <span className="text-[10px] sm:text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">
                {isArabic ? 'مادة دراسية' : 'Course Workspace'}
              </span>
              <span className="text-zinc-300 dark:text-zinc-700">•</span>
              <span className="text-[11px] sm:text-xs text-zinc-500 dark:text-zinc-400 font-medium">
                {stats.totalQuizzes} {isArabic ? 'محاضرات' : 'lectures'} ({stats.totalQuestions} {isArabic ? 'سؤالاً' : 'questions'})
              </span>
            </div>

            <h1 dir="auto" className="text-lg sm:text-2xl font-bold text-zinc-900 dark:text-zinc-100 tracking-tight break-words">
              {subject.title}
            </h1>
          </div>
        </div>

        {/* Header Right Actions */}
        <div className="flex items-center justify-between lg:justify-end gap-2.5 w-full lg:w-auto flex-wrap">
          {stats.totalQuizzes > 0 && (
            <div
              className="px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 text-start"
              title={
                isArabic
                  ? 'الإتقان = متوسط دقة المحاولات الكاملة × نسبة تغطية المحاضرات'
                  : 'Mastery = average full-attempt accuracy × lecture coverage'
              }
            >
              <span className="text-[9px] sm:text-[10px] font-semibold text-zinc-400 dark:text-zinc-500 uppercase tracking-wider block">
                {isArabic ? 'الإتقان' : 'Mastery'}
              </span>
              <div className="flex items-center gap-1.5">
                <span dir="ltr" className="text-xs sm:text-sm font-bold text-zinc-900 dark:text-zinc-100">
                  {stats.avgMastery}%
                </span>
                <span className="text-[10px] text-zinc-500 dark:text-zinc-400">
                  ({isArabic ? `اتحل ${stats.testedLectures} من ${stats.totalQuizzes}` : `${stats.testedLectures}/${stats.totalQuizzes}`})
                </span>
              </div>
            </div>
          )}

          {otherSubjects.length > 0 && (
            <button
              onClick={() => {
                setMergeTargetId('');
                setMergeConfirmText('');
                setIsMergeModalOpen(true);
              }}
              className="btn-tactile-secondary h-9 sm:h-10 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              title={isArabic ? 'دمج هذه المادة مع مادة أخرى مكررة' : 'Merge this subject into another duplicate'}
            >
              <GitMerge className="w-3.5 h-3.5 text-zinc-500" />
              <span className="hidden sm:inline">{isArabic ? 'دمج مكرر' : 'Merge'}</span>
            </button>
          )}

          {quizzes.length >= 1 && stats.totalQuestions > 0 && (
            <button
              onClick={() => setIsShareSubjectOpen(true)}
              className="btn-tactile-secondary h-9 sm:h-10 px-3 sm:px-3.5 rounded-lg text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 cursor-pointer flex-1 md:flex-none"
              title={isArabic ? 'مشاركة المادة بالكامل وجميع أسئلتها' : 'Share entire subject and all its questions'}
            >
              <Share2 className="w-3.5 h-3.5 text-[#00bcff]" />
              <span>{isArabic ? 'مشاركة المادة' : 'Share Subject'}</span>
            </button>
          )}

          {quizzes.length >= 2 && (
            <button
              onClick={() => setIsMixedExamOpen(true)}
              className="btn-tactile-secondary h-9 sm:h-10 px-3 sm:px-3.5 rounded-lg text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 cursor-pointer flex-1 md:flex-none"
              title={isArabic ? 'توليد امتحان يخلط بين أكثر من محاضرة' : 'Generate mixed exam from multiple lectures'}
            >
              <Layers className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
              <span>{isArabic ? 'امتحان مجمع (Mix)' : 'Mixed Exam'}</span>
            </button>
          )}

          <button
            onClick={onOpenSmartPrompt}
            className="btn-tactile-primary min-h-9 sm:min-h-10 py-1.5 px-3.5 sm:px-4 rounded-lg text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 cursor-pointer flex-1 md:flex-none whitespace-nowrap"
          >
            <Zap className="w-3.5 h-3.5 text-zinc-300 shrink-0" />
            <span>{isArabic ? 'اختبار ذكي عبر البرومبت' : 'Smart Prompt Quiz'}</span>
          </button>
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
            <span>{isArabic ? `المحاضرات (${quizzes.length})` : `Lectures (${quizzes.length})`}</span>
          </button>

          <button
            onClick={() => setActiveTab('history')}
            className={`px-3 py-1.5 text-xs cursor-pointer transition-all ${
              activeTab === 'history' ? 'segmented-pill-active' : 'segmented-pill-inactive'
            }`}
          >
            <span>{isArabic ? 'سجل المحاولات' : 'Attempt History'}</span>
          </button>
        </div>
      </div>

      {/* Ordered Lectures View */}
      {activeTab === 'lectures' && (
        <div className="space-y-3">
          {/* Resume In-Progress Quiz Banner */}
          {inProgressQuizzes.length > 0 && (
            <div className="p-3.5 rounded-xl bg-[#00bcff]/10 border border-[#00bcff]/30 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="text-xs">
                <span className="font-bold text-zinc-900 dark:text-white block">
                  {isArabic
                    ? `استكمال الاختبار: ${inProgressQuizzes[0].quiz.title}`
                    : `Resume Quiz: ${inProgressQuizzes[0].quiz.title}`}
                </span>
                <span className="text-[11px] text-zinc-600 dark:text-zinc-400">
                  {isArabic
                    ? `توقفت عند السؤال ${inProgressQuizzes[0].currentIndex + 1} من ${inProgressQuizzes[0].totalQuestions} (تم حل ${inProgressQuizzes[0].answeredCount})`
                    : `Stopped at Q${inProgressQuizzes[0].currentIndex + 1} of ${inProgressQuizzes[0].totalQuestions}`}
                </span>
              </div>
              <button
                onClick={() => onStartQuiz(inProgressQuizzes[0].quiz)}
                className="btn-tactile-primary h-8.5 px-3.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>
                  {isArabic
                    ? `استكمال من السؤال ${inProgressQuizzes[0].currentIndex + 1}`
                    : `Resume Q${inProgressQuizzes[0].currentIndex + 1}`}
                </span>
              </button>
            </div>
          )}

          {quizzes.length === 0 ? (
            <div className="p-8 sm:p-12 text-center rounded-xl bg-white dark:bg-[#18181b] border border-dashed border-zinc-300 dark:border-zinc-800 space-y-3">
              <FileQuestion className="w-9 h-9 sm:w-10 sm:h-10 text-zinc-300 dark:text-zinc-600 mx-auto" />
              <h3 className="text-sm font-semibold text-zinc-800 dark:text-zinc-200">
                {isArabic ? 'لا توجد محاضرات محفوظة بعد في هذه المادة' : 'No lectures or quizzes added yet'}
              </h3>
              <button
                onClick={onOpenSmartPrompt}
                className="btn-tactile-primary h-9 px-4 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer mt-2"
              >
                <Zap className="w-3.5 h-3.5" />
                <span>{isArabic ? 'إنشاء أول محاضرة واختبار' : 'Create First Lecture Quiz'}</span>
              </button>
            </div>
          ) : (
            quizzes.map((quiz, index) => {
              const quizAttempts = getQuizAttempts(quiz.id);
              const fullAttempts = quizAttempts.filter(
                a => quiz.questions.length > 0 && a.totalQuestions >= quiz.questions.length
              );
              const latestFull = fullAttempts[0] || null;
              const latestAny = quizAttempts[0] || null;
              const hasMissed = latestAny && latestAny.missedQuestionIds.length > 0;
              const bestScore = fullAttempts.length > 0
                ? Math.max(...fullAttempts.map(a => a.accuracy))
                : null;
              const hasOnlyPartial = quizAttempts.length > 0 && fullAttempts.length === 0;
              const savedForThisQuiz = inProgressQuizzes.find(p => p.quiz.id === quiz.id);
              const isRenaming = renamingQuizId === quiz.id;

              return (
                <div
                  key={quiz.id}
                  onContextMenu={(e) => handleOpenLectureContextMenu(quiz, e)}
                  className="group p-3.5 sm:p-5 rounded-xl bg-white dark:bg-[#18181b] border border-zinc-200/90 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700 shadow-[0_1px_2px_rgba(0,0,0,0.03)] hover:shadow-md transition-all flex flex-col lg:flex-row lg:items-center justify-between gap-3 sm:gap-4"
                >
                  <div className="flex-1 min-w-0">
                    {/* Ordered Lecture Tag & Metadata */}
                    <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap mb-1.5">
                      <span className="text-[10px] sm:text-[11px] font-bold px-2 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200">
                        {isArabic ? `المحاضرة ${index + 1}` : `Lecture ${index + 1}`}
                      </span>

                      <span className="text-[10px] sm:text-[11px] text-zinc-500 dark:text-zinc-400 font-medium">
                        {quiz.questions.length} {isArabic ? 'أسئلة' : 'Questions'} (~{Math.max(1, quiz.questions.length)} {isArabic ? 'د' : 'm'})
                      </span>

                      <span className="text-zinc-300 dark:text-zinc-700">•</span>

                      {/* Attempts count */}
                      <span className="text-[10px] sm:text-[11px] text-zinc-500 dark:text-zinc-400 font-medium">
                        {quizAttempts.length === 0
                          ? (isArabic ? 'لم يُختبر بعد' : 'Not tested yet')
                          : (isArabic ? `${quizAttempts.length} محاولات` : `${quizAttempts.length} attempts`)}
                      </span>

                      {hasOnlyPartial && (
                        <span className="text-[10px] sm:text-[11px] font-semibold px-2 py-0.5 rounded bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200/70 dark:border-amber-800">
                          {isArabic ? 'محاولة جزئية' : 'Partial only'}
                        </span>
                      )}

                      {savedForThisQuiz && (
                        <button
                          type="button"
                          onClick={() => onStartQuiz(quiz)}
                          className="text-[10px] sm:text-[11px] font-bold px-2 py-0.5 rounded bg-[#00bcff]/15 text-[#00bcff] hover:bg-[#00bcff]/25 cursor-pointer"
                        >
                          {isArabic
                            ? `استكمال من السؤال ${savedForThisQuiz.currentIndex + 1}`
                            : `Resume Q${savedForThisQuiz.currentIndex + 1}`}
                        </button>
                      )}

                      {/* Best & Last Score (Full attempts only) */}
                      {bestScore !== null && latestFull && (
                        <>
                          <span className="text-zinc-300 dark:text-zinc-700">•</span>
                          <span className={`text-[10px] sm:text-[11px] font-semibold px-2 py-0.5 rounded ${
                            bestScore >= 80
                              ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800'
                              : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300'
                          }`}>
                            {isArabic ? 'أعلى:' : 'Best:'} <span dir="ltr">{bestScore}%</span>
                          </span>
                          <span className="text-[10px] sm:text-[11px] font-medium px-2 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300">
                            {isArabic ? 'آخر:' : 'Last:'} <span dir="ltr">{latestFull.accuracy}%</span>
                          </span>
                          <span className="text-[10px] text-zinc-400 dark:text-zinc-500">
                            {new Date(latestFull.timestamp).toLocaleDateString(isArabic ? 'ar-EG' : 'en-US', { month: 'short', day: 'numeric' })}
                          </span>
                        </>
                      )}

                      {/* Notebook Indicators: Custom Notes & Attachments */}
                      {quiz.custom_notes && quiz.custom_notes.length > 0 && (
                        <>
                          <span className="text-zinc-300 dark:text-zinc-700">•</span>
                          <span className="text-[10px] sm:text-[11px] font-medium px-2 py-0.5 rounded bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200/70 dark:border-amber-800 inline-flex items-center gap-1">
                            <span>💡</span>
                            <span>{quiz.custom_notes.length} {isArabic ? 'ملاحظات' : 'notes'}</span>
                          </span>
                        </>
                      )}

                      {quiz.attachments && quiz.attachments.length > 0 && (
                        <>
                          <span className="text-zinc-300 dark:text-zinc-700">•</span>
                          <span className="text-[10px] sm:text-[11px] font-medium px-2 py-0.5 rounded bg-sky-50 dark:bg-sky-950/40 text-sky-800 dark:text-sky-300 border border-sky-200/70 dark:border-sky-800 inline-flex items-center gap-1">
                            <span>🖼️</span>
                            <span>{quiz.attachments.length} {isArabic ? 'مرفقات' : 'attachments'}</span>
                          </span>
                        </>
                      )}
                    </div>

                    {/* Lecture Title or Inline Rename */}
                    {isRenaming ? (
                      <div className="my-1.5">
                        <input
                          ref={renameInputRef}
                          type="text"
                          value={renamingText}
                          onChange={(e) => setRenamingText(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') handleSaveRename(quiz.id);
                            if (e.key === 'Escape') setRenamingQuizId(null);
                          }}
                          onBlur={() => handleSaveRename(quiz.id)}
                          className="w-full px-2.5 py-1 text-sm sm:text-base font-bold text-zinc-900 dark:text-zinc-100 bg-white dark:bg-zinc-900 border border-zinc-900 dark:border-zinc-400 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#00bcff]/20"
                        />
                        <p className="text-[10px] text-zinc-400 dark:text-zinc-500 mt-1">
                          {isArabic ? 'اضغط Enter للحفظ أو Esc للإلغاء' : 'Press Enter to save, Esc to cancel'}
                        </p>
                      </div>
                    ) : (
                      <h3 dir="auto" className="text-sm sm:text-base font-bold text-zinc-900 dark:text-zinc-100 text-start line-clamp-2">
                        {quiz.title}
                      </h3>
                    )}
                  </div>

                  {/* Actions Buttons with Tactile Classes */}
                  <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap w-full lg:w-auto pt-2.5 lg:pt-0 border-t border-zinc-100 dark:border-zinc-800 lg:border-0 justify-end">
                    {/* Open Notebook */}
                    <button
                      onClick={() => onViewSummary(quiz)}
                      className="btn-tactile-secondary h-8.5 sm:h-9 px-2.5 sm:px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                      title={isArabic ? 'فتح دفتر وملخص ومرفقات المحاضرة' : 'Open Lecture Notebook & Summary'}
                    >
                      <BookOpen className="w-3.5 h-3.5 text-zinc-500 dark:text-zinc-400" />
                      <span>{isArabic ? 'دفتر المحاضرة' : 'Notebook'}</span>
                    </button>

                    {/* Memorization Mode (وضع البصمجة) */}
                    <button
                      type="button"
                      onClick={() => setMemorizingQuiz(quiz)}
                      className="h-8.5 sm:h-9 px-2.5 sm:px-3 rounded-lg text-xs font-semibold border border-amber-300/80 dark:border-amber-700/70 bg-amber-50/70 dark:bg-amber-950/30 hover:bg-amber-100 dark:hover:bg-amber-900/40 text-amber-800 dark:text-amber-300 transition-colors cursor-pointer flex items-center justify-center gap-1"
                      title={isArabic ? 'وضع البصمجة: مراجعة سريعة بالكلمة المميزة' : 'Memorization Mode'}
                    >
                      <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                      <span>{isArabic ? 'بصمجة' : 'Memorize'}</span>
                    </button>

                    {/* Retake Missed Only if any */}
                    {hasMissed && latestAny && (
                      <button
                        onClick={() => onStartQuiz(quiz, latestAny.missedQuestionIds)}
                        className="h-8.5 sm:h-9 px-2.5 sm:px-3 rounded-lg text-xs font-semibold border border-amber-200 dark:border-amber-800/80 bg-amber-50 dark:bg-amber-950/40 hover:bg-amber-100 dark:hover:bg-amber-900/50 text-amber-900 dark:text-amber-300 transition-colors cursor-pointer flex items-center justify-center gap-1"
                        title={isArabic ? 'إعادة الأسئلة الخاطئة فقط' : 'Retake Missed Only'}
                      >
                        <RotateCcw className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400" />
                        <span>{isArabic ? `الأخطاء (${latestAny.missedQuestionIds.length})` : `Missed (${latestAny.missedQuestionIds.length})`}</span>
                      </button>
                    )}

                    {/* Manual Reorder Up/Down */}
                    {quizzes.length > 1 && (
                      <div className="flex items-center gap-0.5">
                        <button
                          type="button"
                          disabled={index === 0}
                          onClick={() => handleMoveLecture(index, -1)}
                          className="w-7 h-8 flex items-center justify-center rounded-lg text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-30 cursor-pointer"
                          title={isArabic ? 'تحريك لأعلى' : 'Move up'}
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={index === quizzes.length - 1}
                          onClick={() => handleMoveLecture(index, 1)}
                          className="w-7 h-8 flex items-center justify-center rounded-lg text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-30 cursor-pointer"
                          title={isArabic ? 'تحريك لأسفل' : 'Move down'}
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}

                    {/* Practice Again (Shuffle) Button */}
                    <button
                      onClick={() => onStartQuiz(quiz, undefined, true)}
                      className="btn-tactile-primary h-8.5 sm:h-9 px-3 sm:px-3.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer flex-1 sm:flex-none"
                      title={isArabic ? 'بدء الاختبار بترتيب عشوائي' : 'Practice with Shuffled Questions'}
                    >
                      <Shuffle className="w-3.5 h-3.5" />
                      <span>
                        {quizAttempts.length > 0
                          ? (isArabic ? 'إعادة الاختبار' : 'Practice Again')
                          : (isArabic ? 'بدء الاختبار' : 'Practice Quiz')}
                      </span>
                    </button>

                    {/* Share Exam Button */}
                    <button
                      onClick={() => setSharingQuiz(quiz)}
                      className="w-8.5 h-8.5 flex items-center justify-center rounded-lg text-zinc-400 hover:text-[#00bcff] hover:bg-sky-50 dark:hover:bg-sky-950/30 transition-colors cursor-pointer"
                      title={isArabic ? 'مشاركة الامتحان عبر رابط أو كود' : 'Share Exam via Link or Code'}
                    >
                      <Share2 className="w-4 h-4" />
                    </button>

                    {/* Context Menu Trigger */}
                    <button
                      onClick={(e) => handleOpenLectureContextMenu(quiz, e)}
                      className="w-8.5 h-8.5 flex items-center justify-center rounded-lg text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                      title={isArabic ? 'خيارات المحاضرة (كليك يمين)' : 'Lecture options (right-click)'}
                    >
                      <MoreVertical className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* History Tab */}
      {activeTab === 'history' && (() => {
        const filteredHistory = subjectAttempts.filter(att => {
          if (historyQuizFilter !== 'all' && att.quizId !== historyQuizFilter) return false;
          if (historySearch.trim()) {
            const q = quizzes.find(qz => qz.id === att.quizId);
            const title = (q?.title || '').toLowerCase();
            if (!title.includes(historySearch.trim().toLowerCase())) return false;
          }
          return true;
        });

        const trendPoints = [...filteredHistory].slice(0, 12).reverse();

        return (
          <div className="space-y-3">
            {/* Search & Quiz Filter */}
            {subjectAttempts.length > 0 && (
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                <div className="relative flex-1">
                  <Search className="w-3.5 h-3.5 text-zinc-400 absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
                  <input
                    type="text"
                    value={historySearch}
                    onChange={e => setHistorySearch(e.target.value)}
                    placeholder={isArabic ? 'بحث باسم المحاضرة...' : 'Search by lecture...'}
                    className="w-full h-9 ps-8 pe-3 rounded-lg bg-white dark:bg-[#18181b] border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-800 dark:text-zinc-200 focus:outline-none focus:border-[#00bcff]"
                  />
                </div>
                <select
                  value={historyQuizFilter}
                  onChange={e => setHistoryQuizFilter(e.target.value)}
                  className="h-9 px-3 rounded-lg bg-white dark:bg-[#18181b] border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-800 dark:text-zinc-200 focus:outline-none focus:border-[#00bcff]"
                >
                  <option value="all">{isArabic ? 'كل المحاضرات' : 'All Lectures'}</option>
                  {quizzes.map(q => (
                    <option key={q.id} value={q.id}>{q.title}</option>
                  ))}
                </select>
              </div>
            )}

            {/* Simple Score Trend Line */}
            {trendPoints.length >= 2 && (
              <div className="p-3.5 rounded-xl bg-white dark:bg-[#18181b] border border-zinc-200/90 dark:border-zinc-800 flex items-center justify-between gap-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  <TrendingUp className="w-4 h-4 text-[#00bcff]" />
                  <span>{isArabic ? 'تطور الدرجات' : 'Score Trend'}</span>
                </div>
                <svg viewBox="0 0 200 40" className="w-44 h-10 overflow-visible">
                  <polyline
                    fill="none"
                    stroke="#00bcff"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={trendPoints
                      .map((pt, i) => {
                        const x = (i / Math.max(1, trendPoints.length - 1)) * 192 + 4;
                        const y = 36 - (pt.accuracy / 100) * 32;
                        return `${x},${y}`;
                      })
                      .join(' ')}
                  />
                </svg>
              </div>
            )}

            {filteredHistory.length === 0 ? (
              <div className="p-8 text-center rounded-xl bg-white dark:bg-[#18181b] border border-zinc-200 dark:border-zinc-800 text-zinc-500 dark:text-zinc-400 text-xs">
                <History className="w-8 h-8 text-zinc-300 dark:text-zinc-600 mx-auto mb-2" />
                <p className="font-medium">
                  {subjectAttempts.length === 0
                    ? (isArabic ? 'لم يتم إجراء أي اختبارات في هذه المادة بعد' : 'No quiz attempts recorded for this subject yet.')
                    : (isArabic ? 'لا توجد محاولات مطابقة للبحث' : 'No matching attempts found.')}
                </p>
              </div>
            ) : (
              filteredHistory.map(att => {
                const relatedQuiz = quizzes.find(q => q.id === att.quizId) || storageService.getQuiz(att.quizId);
                const dateStr = new Date(att.timestamp).toLocaleDateString(isArabic ? 'ar-EG' : 'en-US', {
                  month: 'short',
                  day: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit'
                });

                return (
                  <button
                    key={att.id}
                    type="button"
                    onClick={() => setReviewingAttempt(att)}
                    className="w-full text-start p-4 rounded-xl bg-white dark:bg-[#18181b] border border-zinc-200/90 dark:border-zinc-800 hover:border-[#00bcff]/60 shadow-2xs flex items-center justify-between gap-4 cursor-pointer transition-colors"
                  >
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-xs text-zinc-400 dark:text-zinc-500 font-mono">{dateStr}</span>
                        <span className="text-zinc-300 dark:text-zinc-700">•</span>
                        <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                          {Math.floor(att.timeSpentSeconds / 60)}m {att.timeSpentSeconds % 60}s
                        </span>
                      </div>

                      <h4 dir="auto" className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                        {relatedQuiz ? relatedQuiz.title : (isArabic ? 'محاضرة محذوفة' : 'Deleted Quiz')}
                      </h4>

                      <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                        {att.score} / {att.totalQuestions} {isArabic ? 'إجابات صحيحة' : 'correct answers'}
                        {att.missedQuestionIds.length > 0 && (
                          <span className="text-rose-600 dark:text-rose-400 font-medium ms-2">
                            ({att.missedQuestionIds.length} {isArabic ? 'خاطئة' : 'missed'})
                          </span>
                        )}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span dir="ltr" className={`text-sm font-bold px-2.5 py-1 rounded-md ${
                        att.accuracy >= 80
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-800/60'
                          : att.accuracy >= 50
                          ? 'bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/40 dark:text-amber-400 dark:border-amber-800/60'
                          : 'bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-950/40 dark:text-rose-400 dark:border-rose-800/60'
                      }`}>
                        {att.accuracy}%
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        );
      })()}

      {/* Lecture Context Menu */}
      <ContextMenu
        isOpen={contextMenuState.isOpen}
        x={contextMenuState.x}
        y={contextMenuState.y}
        title={contextMenuState.quiz?.title}
        onClose={() => setContextMenuState(prev => ({ ...prev, isOpen: false }))}
        onRename={() => {
          if (contextMenuState.quiz) handleStartRename(contextMenuState.quiz);
        }}
        onDelete={() => {
          if (contextMenuState.quiz) setDeletingQuiz(contextMenuState.quiz);
        }}
        customActions={
          contextMenuState.quiz
            ? [
                {
                  label: isArabic ? 'بدء الاختبار' : 'Practice Quiz',
                  icon: <Play className="w-3.5 h-3.5 text-zinc-600 dark:text-zinc-400" />,
                  onClick: () => onStartQuiz(contextMenuState.quiz!, undefined, true),
                },
                {
                  label: isArabic ? 'فتح الدفتر والملخص' : 'Open Notebook',
                  icon: <BookOpen className="w-3.5 h-3.5 text-zinc-600 dark:text-zinc-400" />,
                  onClick: () => onViewSummary(contextMenuState.quiz!),
                },
                {
                  label: isArabic ? 'مشاركة الامتحان (رابط)' : 'Share Exam Link',
                  icon: <Share2 className="w-3.5 h-3.5 text-[#00bcff]" />,
                  onClick: () => setSharingQuiz(contextMenuState.quiz!),
                },
                {
                  label: isArabic ? 'عرض البرومبت الذكي (Smart Code)' : 'View Smart Prompt / Code',
                  icon: <Code2 className="w-3.5 h-3.5 text-[#00bcff]" />,
                  onClick: () => setSmartCodeQuiz(contextMenuState.quiz!),
                },
              ]
            : undefined
        }
        isArabic={isArabic}
      />

      {/* Confirm Delete Modal */}
      <ConfirmDeleteModal
        isOpen={!!deletingQuiz}
        title={isArabic ? `حذف محاضرة "${deletingQuiz?.title}"` : `Delete lecture "${deletingQuiz?.title}"`}
        description={
          isArabic
            ? 'هل أنت متأكد من حذف هذه المحاضرة وجميع أسئلتها وملاحظاتها؟ لن تتمكن من استعادتها.'
            : 'Are you sure you want to permanently delete this lecture and all of its questions and notes?'
        }
        onConfirm={handleConfirmDelete}
        onClose={() => setDeletingQuiz(null)}
        isArabic={isArabic}
      />

      {/* Smart Code View Modal */}
      <SmartCodeModal
        quiz={smartCodeQuiz}
        subject={subject}
        isOpen={!!smartCodeQuiz}
        onClose={() => setSmartCodeQuiz(null)}
        isArabic={isArabic}
      />

      {/* Mixed Exam Modal */}
      <MixedExamModal
        isOpen={isMixedExamOpen}
        onClose={() => setIsMixedExamOpen(false)}
        subjects={[subject]}
        initialSubjectId={subject.id}
        onStartMixedQuiz={(mixed, timeLimit) => onStartQuiz(mixed, undefined, true, timeLimit)}
        isArabic={isArabic}
      />

      {/* Share Quiz Modal */}
      {sharingQuiz && (
        <ShareQuizModal
          isOpen={!!sharingQuiz}
          subject={subject}
          quiz={sharingQuiz}
          onClose={() => setSharingQuiz(null)}
          isArabic={isArabic}
        />
      )}

      {/* Share Entire Subject Modal */}
      <ShareSubjectModal
        isOpen={isShareSubjectOpen}
        onClose={() => setIsShareSubjectOpen(false)}
        subject={subject}
        quizzes={quizzes}
        isArabic={isArabic}
      />

      {/* Full Attempt Review Modal */}
      <AttemptReviewModal
        isOpen={!!reviewingAttempt}
        onClose={() => setReviewingAttempt(null)}
        attempt={reviewingAttempt}
        quiz={
          reviewingAttempt
            ? quizzes.find(q => q.id === reviewingAttempt.quizId) ||
              storageService.getQuiz(reviewingAttempt.quizId)
            : null
        }
        onRetryMissed={(q, missed) => onStartQuiz(q, missed, false)}
        isArabic={isArabic}
      />

      {/* Merge Duplicate Subject Modal */}
      {isMergeModalOpen && (
        <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-zinc-950/70 backdrop-blur-xs animate-fade-in">
          <div
            dir={isArabic ? 'rtl' : 'ltr'}
            className="w-full max-w-md bg-white dark:bg-[#18181b] border border-zinc-200 dark:border-zinc-800 rounded-2xl shadow-2xl p-5 space-y-4"
          >
            <div className="flex items-center gap-2.5">
              <GitMerge className="w-5 h-5 text-[#00bcff]" />
              <h3 className="text-sm font-bold text-zinc-900 dark:text-white">
                {isArabic ? 'دمج أو حذف مادة مكررة' : 'Merge or Delete Duplicate Subject'}
              </h3>
            </div>

            {quizzes.length === 0 && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/60 space-y-2">
                <p className="text-xs text-rose-700 dark:text-rose-300 font-medium">
                  {isArabic
                    ? `هذه المادة ("${subject.title}") فارغة تماماً (0 محاضرات / 0 أسئلة). يمكنك حذفها مباشرة:`
                    : `This subject ("${subject.title}") is an empty shell (0/0). You can delete it directly:`}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    storageService.deleteSubject(subject.id);
                    setIsMergeModalOpen(false);
                    onRefreshStats();
                    onBack();
                  }}
                  className="h-8 px-3 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{isArabic ? 'حذف النسخة الفارغة (0/0)' : 'Delete Empty Shell (0/0)'}</span>
                </button>
              </div>
            )}

            <div className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed space-y-1">
              <p>
                {isArabic
                  ? `المصدر: "${subject.title}" (${quizzes.length} محاضرات • ${stats.totalQuestions} سؤال • ${subjectAttempts.length} محاولات)`
                  : `Source: "${subject.title}" (${quizzes.length} lectures • ${stats.totalQuestions} Qs • ${subjectAttempts.length} attempts)`}
              </p>
              {mergeTargetId && (() => {
                const target = otherSubjects.find(s => s.id === mergeTargetId);
                if (!target) return null;
                const tStats = storageService.getSubjectStats(target.id);
                return (
                  <p className="font-semibold text-[#00bcff]">
                    {isArabic
                      ? `← الهدف: "${target.title}" (${tStats.totalQuizzes} محاضرات • ${tStats.totalQuestions} سؤال)`
                      : `→ Target: "${target.title}" (${tStats.totalQuizzes} lectures • ${tStats.totalQuestions} Qs)`}
                  </p>
                );
              })()}
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                {isArabic ? 'اختر المادة المستهدفة (يجب الاختيار يدوياً):' : 'Select target subject (explicit choice required):'}
              </label>
              <select
                value={mergeTargetId}
                onChange={e => setMergeTargetId(e.target.value)}
                className="w-full h-10 px-3 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-xs text-zinc-900 dark:text-zinc-100"
              >
                <option value="">{isArabic ? '— اختر المادة المستهدفة —' : '— Select target subject —'}</option>
                {otherSubjects.map(s => {
                  const sStats = storageService.getSubjectStats(s.id);
                  const createdDate = s.createdAt
                    ? new Date(s.createdAt).toLocaleDateString(isArabic ? 'ar-EG' : 'en-US', { month: 'short', day: 'numeric' })
                    : '';
                  return (
                    <option key={s.id} value={s.id}>
                      {s.title} ({sStats.totalQuizzes} {isArabic ? 'محاضرات' : 'lec'} • {sStats.totalQuestions} {isArabic ? 'سؤال' : 'Q'} • {createdDate} • #{s.id.slice(-4)})
                    </option>
                  );
                })}
              </select>
            </div>

            {mergeTargetId && (
              <div>
                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                  {isArabic ? 'اكتب كلمة "تأكيد" للمتابعة:' : 'Type "confirm" to proceed:'}
                </label>
                <input
                  type="text"
                  value={mergeConfirmText}
                  onChange={e => setMergeConfirmText(e.target.value)}
                  placeholder={isArabic ? 'تأكيد' : 'confirm'}
                  className="w-full h-9 px-3 rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-xs"
                />
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsMergeModalOpen(false)}
                className="px-3.5 py-2 rounded-lg text-xs font-semibold text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
              >
                {isArabic ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={
                  !mergeTargetId ||
                  (mergeConfirmText.trim() !== 'تأكيد' && mergeConfirmText.trim().toLowerCase() !== 'confirm')
                }
                onClick={() => {
                  if (!mergeTargetId) return;
                  storageService.mergeSubjects(mergeTargetId, subject.id);
                  setIsMergeModalOpen(false);
                  onRefreshStats();
                  onBack();
                }}
                className="btn-tactile-primary px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {isArabic ? 'تأكيد الدمج' : 'Confirm Merge'}
              </button>
            </div>
          </div>
        </div>
      )}

      {memorizingQuiz && (
        <MemorizationModeModal
          quiz={memorizingQuiz}
          onClose={() => setMemorizingQuiz(null)}
          onQuizUpdated={() => {
            reloadData();
            onRefreshStats();
          }}
        />
      )}
    </div>
  );
};
