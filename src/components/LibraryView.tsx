import React, { useState } from 'react';
import {
  BookOpen,
  Search,
  Plus,
  Sparkles,
  ChevronRight,
  Award,
  Trash2,
  Play,
  RotateCcw,
  CheckCircle2,
  FileQuestion,
  Filter
} from 'lucide-react';
import { Subject, Quiz } from '../types/quiz';
import { storageService } from '../services/storage';

interface LibraryViewProps {
  subjects: Subject[];
  onSelectSubject: (subject: Subject) => void;
  onOpenCreateSubject: () => void;
  onDeleteSubject: (subjectId: string) => void;
  onOpenSmartPrompt: (subject?: Subject) => void;
  onStartQuiz: (quiz: Quiz, missedIds?: string[]) => void;
  onViewSummary: (quiz: Quiz) => void;
  isArabic: boolean;
}

export const LibraryView: React.FC<LibraryViewProps> = ({
  subjects,
  onSelectSubject,
  onOpenCreateSubject,
  onDeleteSubject,
  onOpenSmartPrompt,
  onStartQuiz,
  onViewSummary,
  isArabic,
}) => {
  const [filterType, setFilterType] = useState<'all' | 'subjects' | 'quizzes' | 'mistakes'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSubjectFilter, setSelectedSubjectFilter] = useState<string>('all');

  const allQuizzes = storageService.getQuizzes();
  const attempts = storageService.getAttempts();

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
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-fade-in">
      {/* 1. Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 uppercase tracking-wider">
              {isArabic ? 'المكتبة الشاملة' : 'Study Library'}
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            {isArabic ? 'المكتبة والمواد الدراسية' : 'Study Sets & Library'}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            {isArabic
              ? 'تصفح جميع المواد، بنوك الأسئلة، وملخصات المحاضرات التفاعلية في مكان واحد.'
              : 'Browse all study sets, AI-generated quiz banks, and lecture summaries.'}
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            onClick={() => onOpenSmartPrompt(subjects[0])}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-bold text-xs sm:text-sm shadow-md shadow-blue-200 transition-all hover:scale-[1.02] cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            <span>{isArabic ? 'اختبار ببرومبت ذكي' : 'Smart Prompt Quiz'}</span>
          </button>

          <button
            onClick={onOpenCreateSubject}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-white border-2 border-slate-200/90 hover:bg-slate-50 text-slate-800 font-bold text-xs sm:text-sm shadow-sm transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4 text-blue-600" />
            <span>{isArabic ? 'مادة جديدة' : 'New Subject'}</span>
          </button>
        </div>
      </div>

      {/* 2. Search & Filter Bar */}
      <div className="p-4 rounded-3xl bg-white border-2 border-slate-200/90 shadow-sm mb-8 space-y-4">
        <div className="flex flex-col sm:flex-row items-center gap-3">
          {/* Search Input */}
          <div className="relative flex-1 w-full">
            <Search className="w-4 h-4 text-slate-400 absolute top-3.5 right-4 rtl:right-4 rtl:left-auto ltr:left-4 ltr:right-auto" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder={isArabic ? 'ابحث في المواد، عناوين الاختبارات، أو المفاهيم...' : 'Search subjects, quizzes, or topics...'}
              className="w-full py-2.5 px-10 rounded-2xl border border-slate-200 bg-slate-50 text-xs sm:text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all"
            />
          </div>

          {/* Subject Dropdown Filter */}
          <select
            value={selectedSubjectFilter}
            onChange={e => setSelectedSubjectFilter(e.target.value)}
            className="w-full sm:w-56 py-2.5 px-3.5 rounded-2xl border border-slate-200 bg-slate-50 text-xs sm:text-sm font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="all">{isArabic ? 'جميع المواد الدراسية' : 'All Subjects'}</option>
            {subjects.map(s => (
              <option key={s.id} value={s.id}>{s.title}</option>
            ))}
          </select>
        </div>

        {/* Filter Pills */}
        <div className="flex items-center gap-2 overflow-x-auto pt-2 border-t border-slate-100 scrollbar-none">
          <button
            onClick={() => setFilterType('all')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              filterType === 'all'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {isArabic ? 'الكل' : 'All'} ({filteredSubjects.length + filteredQuizzes.length})
          </button>

          <button
            onClick={() => setFilterType('subjects')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              filterType === 'subjects'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {isArabic ? 'المواد الدراسية' : 'Subjects'} ({filteredSubjects.length})
          </button>

          <button
            onClick={() => setFilterType('quizzes')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              filterType === 'quizzes'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {isArabic ? 'الاختبارات الجاهزة' : 'Quizzes'} ({filteredQuizzes.length})
          </button>

          <button
            onClick={() => setFilterType('mistakes')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              filterType === 'mistakes'
                ? 'bg-amber-600 text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {isArabic ? 'وضع الأخطاء' : 'Mistakes Mode'} ({quizzesWithMistakes.length})
          </button>
        </div>
      </div>

      {/* 3. Subjects Section (if tab is all or subjects) */}
      {(filterType === 'all' || filterType === 'subjects') && (
        <div className="mb-10">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-bold text-slate-900">
              {isArabic ? 'المواد والمقررات' : 'Study Subjects'} ({filteredSubjects.length})
            </h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredSubjects.map(subject => {
              const stats = storageService.getSubjectStats(subject.id);

              return (
                <div
                  key={subject.id}
                  className="group relative rounded-2xl bg-white border-2 border-slate-200/90 shadow-sm hover:border-blue-400 hover:shadow-md transition-all duration-200 flex flex-col justify-between overflow-hidden cursor-pointer"
                  onClick={() => onSelectSubject(subject)}
                >
                  <div
                    className="h-2 w-full transition-all group-hover:h-2.5"
                    style={{ backgroundColor: subject.color }}
                  />

                  <div className="p-6 flex-1 flex flex-col">
                    <div className="flex items-center justify-between mb-4">
                      <div
                        className="w-11 h-11 rounded-2xl flex items-center justify-center text-white shadow-sm"
                        style={{ backgroundColor: subject.color }}
                      >
                        <BookOpen className="w-5 h-5" />
                      </div>

                      <div className="flex items-center gap-2">
                        {stats.avgMastery > 0 ? (
                          <span className="flex items-center gap-1 px-2.5 py-1 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-slate-700">
                            <Award className="w-3.5 h-3.5 text-amber-500" />
                            {stats.avgMastery}%
                          </span>
                        ) : (
                          <span className="text-[11px] font-semibold text-slate-400 bg-slate-50 px-2 py-0.5 rounded-xl">
                            {isArabic ? 'جديد' : 'New'}
                          </span>
                        )}

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (window.confirm(isArabic ? `حذف مادة "${subject.title}"؟` : `Delete subject "${subject.title}"?`)) {
                              onDeleteSubject(subject.id);
                            }
                          }}
                          className="p-1.5 rounded-xl text-slate-300 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <h4 className="text-base font-bold text-slate-900 group-hover:text-blue-600 transition-colors mb-2">
                      {subject.title}
                    </h4>

                    <p className="text-xs text-slate-600 line-clamp-2 mb-4 flex-1">
                      {subject.description}
                    </p>

                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-semibold text-slate-500">
                      <span>{stats.totalQuizzes} {isArabic ? 'اختبارات' : 'quizzes'}</span>
                      <div className="flex items-center gap-1 text-blue-600 font-bold group-hover:translate-x-1 rtl:group-hover:-translate-x-1 transition-transform">
                        <span>{isArabic ? 'فتح' : 'Open'}</span>
                        <ChevronRight className="w-4 h-4 rtl:rotate-180" />
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 4. Quizzes Section (if tab is all, quizzes, or mistakes) */}
      {(filterType === 'all' || filterType === 'quizzes' || filterType === 'mistakes') && (
        <div>
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-bold text-slate-900">
              {filterType === 'mistakes'
                ? (isArabic ? 'اختبارات بها أخطاء بحاجة للمراجعة' : 'Quizzes with Mistakes')
                : (isArabic ? 'قائمة الاختبارات' : 'Quizzes')}
              ({filterType === 'mistakes' ? quizzesWithMistakes.length : filteredQuizzes.length})
            </h3>
          </div>

          {(filterType === 'mistakes' ? quizzesWithMistakes : filteredQuizzes).length === 0 ? (
            <div className="p-12 text-center rounded-3xl bg-white border border-slate-200">
              <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto mb-2" />
              <h4 className="text-base font-bold text-slate-800">
                {filterType === 'mistakes'
                  ? (isArabic ? 'ممتاز! لا توجد أسئلة خاطئة بحاجة لمراجعة' : 'All clear! No mistakes to review.')
                  : (isArabic ? 'لا توجد اختبارات تطابق معايير البحث' : 'No quizzes found')}
              </h4>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {(filterType === 'mistakes' ? quizzesWithMistakes : filteredQuizzes).map(quiz => {
                const parentSubj = subjects.find(s => s.id === quiz.subjectId);
                const qAttempts = storageService.getAttempts(quiz.id);
                const lastAttempt = qAttempts[0];
                const missedIds = lastAttempt?.missedQuestionIds || [];

                return (
                  <div
                    key={quiz.id}
                    className="p-5 rounded-2xl bg-white border-2 border-slate-200/90 shadow-sm hover:border-blue-400 hover:shadow-md transition-all flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-3">
                        {parentSubj && (
                          <button
                            onClick={() => onSelectSubject(parentSubj)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-bold transition-opacity hover:opacity-80"
                            style={{ backgroundColor: `${parentSubj.color}15`, color: parentSubj.color }}
                          >
                            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: parentSubj.color }} />
                            <span>{parentSubj.title}</span>
                          </button>
                        )}

                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider ${
                            quiz.difficulty === 'hard'
                              ? 'bg-rose-50 text-rose-700 border border-rose-200'
                              : quiz.difficulty === 'medium'
                              ? 'bg-amber-50 text-amber-700 border border-amber-200'
                              : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          }`}
                        >
                          {quiz.difficulty}
                        </span>
                      </div>

                      <h4 className="text-base font-bold text-slate-900 mb-2 line-clamp-2">
                        {quiz.title}
                      </h4>

                      <div className="flex items-center gap-3 text-xs font-semibold text-slate-500 mb-4">
                        <span>{quiz.questions.length} {isArabic ? 'أسئلة' : 'Questions'}</span>
                        <span>•</span>
                        {lastAttempt ? (
                          <span className="text-emerald-600 font-bold">
                            {isArabic ? `آخر نتيجة: ${lastAttempt.score}/${lastAttempt.totalQuestions}` : `Last: ${lastAttempt.score}/${lastAttempt.totalQuestions}`}
                          </span>
                        ) : (
                          <span className="text-slate-400">{isArabic ? 'لم يُختبر بعد' : 'Unattempted'}</span>
                        )}
                      </div>
                    </div>

                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                      <button
                        onClick={() => onViewSummary(quiz)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
                      >
                        <BookOpen className="w-3.5 h-3.5 text-blue-600" />
                        <span>{isArabic ? 'الملخص' : 'Summary'}</span>
                      </button>

                      <div className="flex items-center gap-2">
                        {missedIds.length > 0 && (
                          <button
                            onClick={() => onStartQuiz(quiz, missedIds)}
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-600 text-white shadow-sm transition-all cursor-pointer"
                            title={isArabic ? 'إعادة الأسئلة الخاطئة فقط' : 'Retake missed only'}
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>{isArabic ? `الأخطاء (${missedIds.length})` : `Missed (${missedIds.length})`}</span>
                          </button>
                        )}

                        <button
                          onClick={() => onStartQuiz(quiz)}
                          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold bg-blue-600 hover:bg-blue-700 text-white shadow-sm shadow-blue-200 transition-all hover:scale-[1.02] cursor-pointer"
                        >
                          <Play className="w-3.5 h-3.5 fill-white" />
                          <span>{isArabic ? 'بدء الاختبار' : 'Start'}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
