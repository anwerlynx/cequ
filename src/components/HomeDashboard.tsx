import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  Plus,
  BookOpen,
  Zap,
  MoreVertical,
  Layers
} from 'lucide-react';
import type { Subject, Quiz } from '../types/quiz';
import { storageService } from '../services/storage';
import { mistakeBank } from '../services/mistakeBank';
import { ContextMenu } from './ContextMenu';
import { IconPickerModal } from './IconPickerModal';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import { DynamicIcon } from '../services/iconService';
import { MixedExamModal } from './MixedExamModal';

interface HomeDashboardProps {
  subjects: Subject[];
  onSelectSubject: (subject: Subject) => void;
  onOpenCreateSubject: () => void;
  onDeleteSubject: (subjectId: string) => void;
  onOpenSmartPrompt: (subject?: Subject) => void;
  onStartQuiz: (quiz: Quiz, missedIds?: string[], shouldShuffle?: boolean, timeLimitMinutes?: number) => void;
  onOpenSearch: () => void;
  onNavigateToPlanner?: () => void;
  onNavigateToLibrary?: () => void;
  onRefreshSubjects?: () => void;
  isArabic: boolean;
}

export const HomeDashboard: React.FC<HomeDashboardProps> = ({
  subjects,
  onSelectSubject,
  onOpenCreateSubject,
  onDeleteSubject,
  onOpenSmartPrompt,
  onStartQuiz,
  onRefreshSubjects,
  isArabic,
}) => {
  // Context Menu State
  const [contextMenuState, setContextMenuState] = useState<{
    isOpen: boolean;
    x: number;
    y: number;
    subject: Subject | null;
  }>({ isOpen: false, x: 0, y: 0, subject: null });

  // Inline Rename State
  const [renamingSubjectId, setRenamingSubjectId] = useState<string | null>(null);
  const [renamingText, setRenamingText] = useState('');
  const renameInputRef = useRef<HTMLInputElement>(null);

  // Icon Picker State
  const [iconPickerSubject, setIconPickerSubject] = useState<Subject | null>(null);

  // Delete Confirm Modal State
  const [deletingSubject, setDeletingSubject] = useState<Subject | null>(null);

  // Mixed Exam Modal State
  const [isMixedExamOpen, setIsMixedExamOpen] = useState(false);

  // Total quizzes available across all subjects
  const totalQuizzesCount = useMemo(() => {
    return storageService.getQuizzes().length;
  }, [subjects]);

  // Auto focus input when renaming starts
  useEffect(() => {
    if (renamingSubjectId && renameInputRef.current) {
      renameInputRef.current.focus();
      renameInputRef.current.select();
    }
  }, [renamingSubjectId]);

  // Live Sync listener for changes from database or local actions
  useEffect(() => {
    const handleDataChanged = () => {
      onRefreshSubjects?.();
    };
    window.addEventListener('cequ_data_changed', handleDataChanged);
    return () => window.removeEventListener('cequ_data_changed', handleDataChanged);
  }, [onRefreshSubjects]);

  // Open Context Menu handler
  const handleOpenContextMenu = (subject: Subject, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setContextMenuState({
      isOpen: true,
      x: e.clientX,
      y: e.clientY,
      subject,
    });
  };

  // Start Inline Rename
  const handleStartRename = (subject: Subject) => {
    setRenamingSubjectId(subject.id);
    setRenamingText(subject.title);
  };

  // Save Inline Rename
  const handleSaveRename = (subjectId: string) => {
    if (!renamingText.trim()) {
      setRenamingSubjectId(null);
      return;
    }
    storageService.updateSubject(subjectId, { title: renamingText.trim() });
    setRenamingSubjectId(null);
    onRefreshSubjects?.();
  };

  // Auto-Match Icon
  const handleAutoMatchIcon = (subject: Subject) => {
    storageService.autoAssignSubjectIcon(subject.id);
    onRefreshSubjects?.();
  };

  // Select New Icon
  const handleSelectIcon = (iconName: string) => {
    if (!iconPickerSubject) return;
    storageService.updateSubject(iconPickerSubject.id, { icon: iconName });
    setIconPickerSubject(null);
    onRefreshSubjects?.();
  };

  // Confirm Delete
  const handleConfirmDelete = () => {
    if (!deletingSubject) return;
    onDeleteSubject(deletingSubject.id);
    setDeletingSubject(null);
  };

  return (
    <div className="max-w-5xl mx-auto px-3.5 py-4 sm:px-6 sm:py-6 md:px-8 space-y-4 sm:space-y-6">
      {/* Clean, Compact Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 pb-3 sm:pb-4 border-b border-zinc-200/80 dark:border-zinc-800">
        <h1 className="text-lg sm:text-2xl font-bold text-zinc-900 dark:text-zinc-100 tracking-tight">
          {isArabic ? 'المواد والمحاضرات الدراسية' : 'My Courses & Lectures'}
        </h1>

        <div className="flex items-center gap-2 w-full sm:w-auto flex-wrap">
          <button
            onClick={onOpenCreateSubject}
            className="btn-tactile-secondary h-9 sm:h-10 px-3 sm:px-4 rounded-lg text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 cursor-pointer flex-1 sm:flex-none"
          >
            <Plus className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-zinc-500" />
            <span>{isArabic ? 'مادة جديدة' : 'New Subject'}</span>
          </button>

          {totalQuizzesCount >= 2 && (
            <button
              onClick={() => setIsMixedExamOpen(true)}
              className="btn-tactile-secondary h-9 sm:h-10 px-3 sm:px-3.5 rounded-lg text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 cursor-pointer flex-1 sm:flex-none"
              title={isArabic ? 'توليد امتحان مجمع يخلط بين أكثر من محاضرة' : 'Mix questions across lectures'}
            >
              <Layers className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
              <span>{isArabic ? 'امتحان مجمع (Mix)' : 'Mixed Exam'}</span>
            </button>
          )}

          <button
            onClick={() => onOpenSmartPrompt(subjects[0])}
            className="btn-tactile-primary h-9 sm:h-10 px-3.5 sm:px-4 rounded-lg text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 cursor-pointer flex-1 sm:flex-none"
          >
            <Zap className="w-3.5 h-3.5 text-zinc-300" />
            <span>{isArabic ? 'اختبار ذكي عبر البرومبت' : 'Smart Prompt Quiz'}</span>
          </button>
        </div>
      </div>

      {/* Due Today Spaced Repetition Banner */}
      {(() => {
        const dueItems = mistakeBank.getDueToday();
        if (dueItems.length === 0) return null;
        return (
          <div className="p-3.5 sm:p-4 rounded-xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-700 dark:text-amber-300 text-xs font-bold">
                {isArabic ? `مستحق النهاردة: ${dueItems.length}` : `Due Today: ${dueItems.length}`}
              </span>
              <span className="text-xs text-amber-900 dark:text-amber-200 font-medium">
                {isArabic
                  ? 'أسئلة من بنك الأخطاء حان موعد مراجعتها اليوم'
                  : 'Mistake bank questions scheduled for review today'}
              </span>
            </div>
            <button
              onClick={() => {
                const firstQuiz = storageService.getQuiz(dueItems[0].quizId);
                if (firstQuiz) {
                  const idsForQuiz = dueItems
                    .filter(d => d.quizId === firstQuiz.id)
                    .map(d => d.questionId);
                  onStartQuiz(firstQuiz, idsForQuiz);
                }
              }}
              className="btn-tactile-primary h-8.5 px-3.5 rounded-lg text-xs font-semibold cursor-pointer self-start sm:self-auto"
            >
              {isArabic ? 'راجع المستحق الآن' : 'Review Due Now'}
            </button>
          </div>
        );
      })()}

      {/* Resume In-Progress Quiz Banner */}
      {(() => {
        const inProgress = storageService.getInProgressQuizzes();
        if (inProgress.length === 0) return null;
        const first = inProgress[0];
        return (
          <div className="p-3.5 sm:p-4 rounded-xl bg-[#00bcff]/10 border border-[#00bcff]/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-xs">
              <span className="font-bold text-zinc-900 dark:text-white block">
                {isArabic
                  ? `استكمال الاختبار: ${first.quiz.title}`
                  : `Resume Quiz: ${first.quiz.title}`}
              </span>
              <span className="text-[11px] text-zinc-600 dark:text-zinc-400">
                {isArabic
                  ? `توقفت عند السؤال ${first.currentIndex + 1} من ${first.totalQuestions} (تم حل ${first.answeredCount})`
                  : `Stopped at Q${first.currentIndex + 1} of ${first.totalQuestions}`}
              </span>
            </div>
            <button
              onClick={() => onStartQuiz(first.quiz)}
              className="btn-tactile-primary h-8.5 px-3.5 rounded-lg text-xs font-semibold cursor-pointer self-start sm:self-auto"
            >
              {isArabic
                ? `استكمال من السؤال ${first.currentIndex + 1}`
                : `Resume Q${first.currentIndex + 1}`}
            </button>
          </div>
        );
      })()}

      {/* 3-Column Subject Cards Grid */}
      {subjects.length === 0 ? (
        <div className="p-8 sm:p-12 text-center rounded-xl bg-white dark:bg-[#18181b] border border-dashed border-zinc-300 dark:border-zinc-800 space-y-3">
          <BookOpen className="w-9 h-9 sm:w-10 sm:h-10 text-zinc-300 dark:text-zinc-600 mx-auto" />
          <h3 className="text-sm font-semibold text-zinc-800 dark:text-zinc-200">
            {isArabic ? 'لا توجد مواد دراسية بعد' : 'No courses created yet'}
          </h3>
          <button
            onClick={onOpenCreateSubject}
            className="btn-tactile-primary h-9 px-4 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer mt-2"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{isArabic ? 'إنشاء مادة الآن' : 'Create Subject Now'}</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
          {subjects.map(subject => {
            const stats = storageService.getSubjectStats(subject.id);
            const isRenaming = renamingSubjectId === subject.id;

            return (
              <div
                key={subject.id}
                onClick={() => {
                  if (!isRenaming) {
                    onSelectSubject(subject);
                  }
                }}
                onContextMenu={(e) => handleOpenContextMenu(subject, e)}
                className="group relative bg-white dark:bg-[#18181b] rounded-xl border border-zinc-200/90 dark:border-zinc-800 p-3.5 sm:p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] hover:border-zinc-300 dark:hover:border-zinc-700 hover:shadow-md transition-all cursor-pointer flex flex-col justify-between"
              >
                <div>
                  {/* Card Header */}
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div
                        className="w-7 h-7 rounded-lg flex items-center justify-center text-white flex-shrink-0 shadow-2xs"
                        style={{ backgroundColor: subject.color || '#18181b' }}
                      >
                        <DynamicIcon name={subject.icon} className="w-3.5 h-3.5 text-white" />
                      </div>
                      <span className="text-[11px] sm:text-xs font-medium px-2 py-0.5 rounded-md bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300">
                        {stats.totalQuizzes} {isArabic ? 'محاضرات' : 'lectures'}
                      </span>
                    </div>

                    {/* Subtle Context Menu Trigger Button */}
                    <button
                      type="button"
                      onClick={(e) => handleOpenContextMenu(subject, e)}
                      className="opacity-70 group-hover:opacity-100 transition-opacity p-1.5 rounded-md text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                      title={isArabic ? 'خيارات المادة (كليك يمين)' : 'Course options (right-click)'}
                    >
                      <MoreVertical className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Subject Title or Inline Rename Input */}
                  {isRenaming ? (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="my-2"
                    >
                      <input
                        ref={renameInputRef}
                        type="text"
                        value={renamingText}
                        onChange={(e) => setRenamingText(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleSaveRename(subject.id);
                          if (e.key === 'Escape') setRenamingSubjectId(null);
                        }}
                        onBlur={() => handleSaveRename(subject.id)}
                        className="w-full px-2.5 py-1 text-sm sm:text-base font-bold text-zinc-900 dark:text-zinc-100 bg-white dark:bg-zinc-900 border border-zinc-900 dark:border-zinc-400 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#00bcff]/20"
                      />
                      <p className="text-[10px] text-zinc-400 dark:text-zinc-500 mt-1">
                        {isArabic ? 'اضغط Enter للحفظ أو Esc للإلغاء' : 'Press Enter to save, Esc to cancel'}
                      </p>
                    </div>
                  ) : (
                    <h3
                      dir="auto"
                      className="text-sm sm:text-base font-bold text-zinc-900 dark:text-zinc-100 tracking-tight my-2 sm:my-3 text-start line-clamp-2"
                    >
                      {subject.title}
                    </h3>
                  )}
                </div>

                {/* Footer Controls with Tactile Buttons */}
                <div className="pt-3 border-t border-zinc-100 dark:border-zinc-800/80 flex items-center justify-between text-xs">
                  <span
                    className="text-zinc-500 dark:text-zinc-400 font-medium text-[11px] sm:text-xs"
                    title={
                      isArabic
                        ? 'الإتقان = متوسط دقة المحاولات الكاملة × نسبة تغطية المحاضرات'
                        : 'Mastery = average full-attempt accuracy × lecture coverage'
                    }
                  >
                    {stats.totalQuestions} {isArabic ? 'سؤالاً' : 'questions'}
                    {stats.totalQuizzes > 0 && (
                      <span className="text-zinc-400 dark:text-zinc-500 ms-1 sm:ms-1.5">
                        • <span dir="ltr">{stats.avgMastery}%</span> ({isArabic ? `اتحل ${stats.testedLectures} من ${stats.totalQuizzes}` : `${stats.testedLectures}/${stats.totalQuizzes}`})
                      </span>
                    )}
                  </span>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenSmartPrompt(subject);
                      }}
                      className="btn-tactile-secondary h-8 sm:h-8.5 px-2.5 sm:px-3 rounded-lg text-[11px] sm:text-xs font-semibold flex items-center gap-1 cursor-pointer"
                      title={isArabic ? 'إضافة اختبار ذكي لهذه المادة' : 'Add Smart Quiz'}
                    >
                      <span>⚡ {isArabic ? 'اختبار' : 'Add'}</span>
                    </button>

                    <span className="btn-tactile-primary h-8 sm:h-8.5 px-3 sm:px-3.5 rounded-lg text-[11px] sm:text-xs font-semibold flex items-center justify-center">
                      <span>{isArabic ? 'فتح' : 'Open'}</span>
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Context Menu */}
      <ContextMenu
        isOpen={contextMenuState.isOpen}
        x={contextMenuState.x}
        y={contextMenuState.y}
        title={contextMenuState.subject?.title}
        onClose={() => setContextMenuState(prev => ({ ...prev, isOpen: false }))}
        onRename={() => {
          if (contextMenuState.subject) handleStartRename(contextMenuState.subject);
        }}
        onChangeIcon={() => {
          if (contextMenuState.subject) setIconPickerSubject(contextMenuState.subject);
        }}
        onAutoMatchIcon={() => {
          if (contextMenuState.subject) handleAutoMatchIcon(contextMenuState.subject);
        }}
        onDelete={() => {
          if (contextMenuState.subject) setDeletingSubject(contextMenuState.subject);
        }}
        isArabic={isArabic}
      />

      {/* Icon Picker Modal */}
      <IconPickerModal
        isOpen={!!iconPickerSubject}
        currentIcon={iconPickerSubject?.icon}
        itemTitle={iconPickerSubject?.title}
        onSelectIcon={handleSelectIcon}
        onClose={() => setIconPickerSubject(null)}
        isArabic={isArabic}
      />

      {/* Confirm Delete Modal */}
      <ConfirmDeleteModal
        isOpen={!!deletingSubject}
        title={isArabic ? `حذف مادة "${deletingSubject?.title}"` : `Delete course "${deletingSubject?.title}"`}
        description={
          isArabic
            ? 'سيتم حذف المادة وجميع المحاضرات والاختبارات والملاحظات وسجل المحاولات التابعة لها نهائياً.'
            : 'This will permanently delete this course along with all lectures, quizzes, and note attachments.'
        }
        onConfirm={handleConfirmDelete}
        onClose={() => setDeletingSubject(null)}
        isArabic={isArabic}
      />

      {/* Mixed Exam Modal */}
      <MixedExamModal
        isOpen={isMixedExamOpen}
        onClose={() => setIsMixedExamOpen(false)}
        subjects={subjects}
        onStartMixedQuiz={(mixed, timeLimit) => onStartQuiz(mixed, undefined, true, timeLimit)}
        isArabic={isArabic}
      />
    </div>
  );
};
