import React, { useState, useEffect } from 'react';
import {
  BookOpen,
  Search,
  Plus,
  Zap,
  ChevronRight,
  Trash2,
  Play,
  RotateCcw,
  CheckCircle2
} from 'lucide-react';
import { Subject, Quiz } from '../types/quiz';
import { storageService } from '../services/storage';

interface LibraryViewProps {
  subjects: Subject[];
  initialFilter?: 'all' | 'subjects' | 'quizzes' | 'mistakes';
  onSelectSubject: (subject: Subject) => void;
  onOpenCreateSubject: () => void;
  onDeleteSubject: (subjectId: string) => void;
  onOpenSmartPrompt: (subject?: Subject) => void;
  onStartQuiz: (quiz: Quiz, missedIds?: string[], shouldShuffle?: boolean, timeLimitMinutes?: number) => void;
  onViewSummary: (quiz: Quiz) => void;
  isArabic: boolean;
}

export const LibraryView: React.FC<LibraryViewProps> = ({
  subjects,
  initialFilter = 'all',
  onSelectSubject,
  onOpenCreateSubject,
  onDeleteSubject,
  onOpenSmartPrompt,
  onStartQuiz,
  onViewSummary,
  isArabic,
}) => {
  const [filterType, setFilterType] = useState<'all' | 'mistakes'>(
    initialFilter === 'mistakes' ? 'mistakes' : 'all'
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSubjectFilter, setSelectedSubjectFilter] = useState<string>('all');
  const [, setTick] = useState(0);

  useEffect(() => {
    const handleDataChanged = () => setTick(t => t + 1);
    window.addEventListener('cequ_data_changed', handleDataChanged);
    return () => window.removeEventListener('cequ_data_changed', handleDataChanged);
  }, []);

  const allQuizzes = storageService.getQuizzes();

  // Filter logic
  const filteredSubjects = subjects.filter(s => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return s.title.toLowerCase().includes(q) || s.description.toLowerCase().includes(q);
  });

  const filteredQuizzes = allQuizzes.filter(quiz => {
    if (selectedSubjectFilter !== 'all' && quiz.subjectId !== selectedSubjectFilter) {
      return false;
    }
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      quiz.title.toLowerCase().includes(q) ||
      quiz.lecture_summary.toLowerCase().includes(q) ||
      quiz.questions.some(qn => qn.question_text.toLowerCase().includes(q))
    );
  });

  const quizzesWithMistakes = filteredQuizzes.filter(q => {
    const atts = storageService.getAttempts(q.id);
    return atts.length > 0 && atts[0].missedQuestionIds.length > 0;
  });

  return (
    <div className="max-w-5xl mx-auto px-3.5 py-4 sm:px-6 sm:py-6 md:px-8 space-y-4 sm:space-y-6">
      {/* 1. Header - Clean without redundant subtitles */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 pb-3 sm:pb-4 border-b border-zinc-200/80 dark:border-zinc-800">
        <h1 className="text-lg sm:text-2xl font-bold text-zinc-900 dark:text-zinc-100 tracking-tight">
          {filterType === 'mistakes'
            ? (isArabic ? 'بنك الأخطاء والأسئلة المتعثرة' : 'Mistakes Bank & Review')
            : (isArabic ? 'المكتبة والمواد الدراسية' : 'Study Sets & Library')}
        </h1>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <button
            onClick={() => onOpenSmartPrompt(subjects[0])}
            className="btn-tactile-primary h-9 sm:h-10 px-3 sm:px-3.5 rounded-lg text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 cursor-pointer flex-1 sm:flex-none"
          >
            <Zap className="w-3.5 h-3.5 text-zinc-300" />
            <span>{isArabic ? 'اختبار ذكي عبر البرومبت' : 'Smart Prompt Quiz'}</span>
          </button>

          <button
            onClick={onOpenCreateSubject}
            className="btn-tactile-secondary h-9 sm:h-10 px-3 sm:px-3.5 rounded-lg text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 cursor-pointer flex-1 sm:flex-none"
          >
            <Plus className="w-4 h-4 text-zinc-500 dark:text-zinc-400" />
            <span>{isArabic ? 'مادة جديدة' : 'New Subject'}</span>
          </button>
        </div>
      </div>

      {/* 2. Sleek Filter & Search Bar with Segmented Control */}
      <div className="p-3 sm:p-3.5 rounded-xl bg-white dark:bg-[#18181b] border border-zinc-200/90 dark:border-zinc-800 shadow-[0_1px_2px_rgba(0,0,0,0.03)] space-y-2.5 sm:space-y-3">
        <div className="flex flex-col sm:flex-row items-center gap-2 sm:gap-2.5">
          {/* Search Input */}
          <div className="relative flex-1 w-full">
            <Search className="w-3.5 h-3.5 text-zinc-400 absolute top-1/2 -translate-y-1/2 start-3" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder={isArabic ? 'ابحث في المواد، عناوين المحاضرات، أو المفاهيم...' : 'Search courses, lectures, or topics...'}
              className="w-full py-1.5 ps-8 pe-3 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 text-xs sm:text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:bg-white dark:focus:bg-zinc-900 focus:border-zinc-900 dark:focus:border-zinc-100 transition-colors"
            />
          </div>

          {/* Subject Dropdown Filter */}
          <select
            value={selectedSubjectFilter}
            onChange={e => setSelectedSubjectFilter(e.target.value)}
            className="w-full sm:w-52 py-1.5 px-3 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 text-xs sm:text-sm font-medium text-zinc-700 dark:text-zinc-200 focus:outline-none focus:border-zinc-900 dark:focus:border-zinc-100"
          >
            <option value="all">{isArabic ? 'جميع المواد' : 'All Courses'}</option>
            {subjects.map(s => (
              <option key={s.id} value={s.id}>{s.title}</option>
            ))}
          </select>
        </div>

        {/* Clean Segmented Control (Raycast / Linear Style) */}
        <div className="flex items-center justify-between pt-2 border-t border-zinc-100 dark:border-zinc-800">
          <div className="segmented-control">
            <button
              onClick={() => setFilterType('all')}
              className={`px-3 py-1.5 text-xs cursor-pointer transition-all ${
                filterType === 'all' ? 'segmented-pill-active' : 'segmented-pill-inactive'
              }`}
            >
              <span>{isArabic ? `جميع المحاضرات (${filteredQuizzes.length})` : `All Lectures (${filteredQuizzes.length})`}</span>
            </button>

            <button
              onClick={() => setFilterType('mistakes')}
              className={`px-3 py-1.5 text-xs cursor-pointer transition-all ${
                filterType === 'mistakes' ? 'segmented-pill-active' : 'segmented-pill-inactive'
              }`}
            >
              <span>{isArabic ? `بنك الأخطاء (${quizzesWithMistakes.length})` : `Mistakes Bank (${quizzesWithMistakes.length})`}</span>
            </button>
          </div>
        </div>
      </div>

      {/* 3. Subjects Overview (Only when viewing all and no specific subject filter) */}
      {filterType === 'all' && selectedSubjectFilter === 'all' && !searchQuery.trim() && (
        <div className="space-y-3">
          <h2 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
            {isArabic ? 'المواد والمقررات' : 'Study Courses'} ({filteredSubjects.length})
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredSubjects.map(subject => {
              const stats = storageService.getSubjectStats(subject.id);

              return (
                <div
                  key={subject.id}
                  onClick={() => onSelectSubject(subject)}
                  className="group relative bg-white dark:bg-[#18181b] rounded-xl border border-zinc-200/90 dark:border-zinc-800 p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)] hover:border-zinc-300 dark:hover:border-zinc-700 hover:shadow-md transition-all cursor-pointer flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: subject.color || '#18181b' }} />
                        <span className="text-xs text-zinc-500 dark:text-zinc-400 font-medium">
                          {stats.totalQuizzes} {isArabic ? 'محاضرات' : 'lectures'}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (window.confirm(isArabic ? `حذف مادة "${subject.title}"؟` : `Delete subject "${subject.title}"?`)) {
                            onDeleteSubject(subject.id);
                          }
                        }}
                        className="opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded text-zinc-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <h3 dir="auto" className="text-sm font-bold text-zinc-900 dark:text-zinc-100 mb-1 text-start">
                      {subject.title}
                    </h3>
                  </div>

                  <div className="pt-2.5 border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-between text-xs font-medium text-zinc-500 dark:text-zinc-400">
                    <span>{stats.totalQuestions} {isArabic ? 'سؤالاً' : 'questions'}</span>
                    <div className="flex items-center gap-1 text-zinc-900 dark:text-zinc-100 font-semibold">
                      <span>{isArabic ? 'فتح' : 'Open'}</span>
                      <ChevronRight className="w-3.5 h-3.5 rtl:rotate-180" />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 4. Quizzes / Mistakes Section */}
      <div className="space-y-3">
        <h2 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
          {filterType === 'mistakes'
            ? (isArabic ? 'محاضرات بها أخطاء بحاجة للمراجعة' : 'Lectures with Missed Questions')
            : (isArabic ? 'المحاضرات والاختبارات' : 'Lecture Quizzes')}
          ({(filterType === 'mistakes' ? quizzesWithMistakes : filteredQuizzes).length})
        </h2>

        {(filterType === 'mistakes' ? quizzesWithMistakes : filteredQuizzes).length === 0 ? (
          <div className="p-8 text-center rounded-xl bg-white dark:bg-[#18181b] border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-500 dark:text-zinc-400">
            <CheckCircle2 className="w-8 h-8 text-emerald-600 dark:text-emerald-400 mx-auto mb-2" />
            <p className="font-medium">
              {filterType === 'mistakes'
                ? (isArabic ? 'رائع! لا توجد أسئلة متعثرة بحاجة للمراجعة حالياً.' : 'All clear! No missed questions currently need review.')
                : (isArabic ? 'لا توجد محاضرات تطابق معايير البحث.' : 'No quizzes found matching criteria.')}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {(filterType === 'mistakes' ? quizzesWithMistakes : filteredQuizzes).map(quiz => {
              const parentSubj = subjects.find(s => s.id === quiz.subjectId);
              const qAttempts = storageService.getAttempts(quiz.id);
              const lastAttempt = qAttempts[0];
              const missedIds = lastAttempt?.missedQuestionIds || [];

              return (
                <div
                  key={quiz.id}
                  className="p-4 rounded-xl bg-white dark:bg-[#18181b] border border-zinc-200/90 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700 shadow-[0_1px_2px_rgba(0,0,0,0.03)] hover:shadow-md transition-all flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      {parentSubj && (
                        <div className="flex items-center gap-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-300">
                          <span className="w-2 h-2 rounded-full" style={{ backgroundColor: parentSubj.color || '#18181b' }} />
                          <span>{parentSubj.title}</span>
                        </div>
                      )}

                      <span className="text-[10px] font-medium px-1.5 py-0.2 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 capitalize">
                        {quiz.difficulty}
                      </span>
                    </div>

                    <h3 dir="auto" className="text-sm font-bold text-zinc-900 dark:text-zinc-100 mb-1 line-clamp-1 text-start">
                      {quiz.title}
                    </h3>

                    <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400 mb-3">
                      <span>{quiz.questions.length} {isArabic ? 'أسئلة' : 'Questions'} (~{Math.max(1, quiz.questions.length)} {isArabic ? 'د' : 'm'})</span>
                      <span>•</span>
                      {lastAttempt ? (
                        <>
                          <span className="text-zinc-700 dark:text-zinc-300 font-medium">
                            {isArabic ? `${qAttempts.length} محاولات` : `${qAttempts.length} attempts`}
                          </span>
                          <span>•</span>
                          <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                            {isArabic ? 'أعلى:' : 'Best:'} <span dir="ltr">{Math.max(...qAttempts.map(a => a.accuracy))}%</span>
                          </span>
                          <span>•</span>
                          <span className="text-zinc-700 dark:text-zinc-300 font-medium">
                            {isArabic ? 'آخر:' : 'Last:'} <span dir="ltr">{lastAttempt.accuracy}%</span>
                          </span>
                        </>
                      ) : (
                        <span className="text-zinc-400 dark:text-zinc-500">{isArabic ? 'لم يُختبر بعد' : 'Unattempted'}</span>
                      )}
                    </div>
                  </div>

                  <div className="pt-2.5 border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-between gap-2">
                    <button
                      onClick={() => onViewSummary(quiz)}
                      className="btn-tactile-secondary px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <BookOpen className="w-3.5 h-3.5 text-zinc-500 dark:text-zinc-400" />
                      <span>{isArabic ? 'الملخص' : 'Summary'}</span>
                    </button>

                    <div className="flex items-center gap-1.5">
                      {missedIds.length > 0 && (
                        <button
                          onClick={() => onStartQuiz(quiz, missedIds)}
                          className="px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-amber-200 dark:border-amber-800/80 bg-amber-50 dark:bg-amber-950/40 hover:bg-amber-100 dark:hover:bg-amber-950/60 text-amber-900 dark:text-amber-300 transition-colors cursor-pointer flex items-center gap-1"
                        >
                          <RotateCcw className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400" />
                          <span>{isArabic ? `الأخطاء (${missedIds.length})` : `Missed (${missedIds.length})`}</span>
                        </button>
                      )}

                      <button
                        onClick={() => onStartQuiz(quiz)}
                        className="btn-tactile-primary px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 cursor-pointer"
                      >
                        <Play className="w-3 h-3 fill-white" />
                        <span>{isArabic ? 'بدء' : 'Practice'}</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
