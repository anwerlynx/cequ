import React, { useState } from 'react';
import {
  BookOpen,
  Sparkles,
  ChevronRight,
  Award,
  Layers,
  Brain,
  Cpu,
  Code,
  Globe,
  Database,
  Terminal,
  Trash2,
  Plus,
  Play,
  RotateCcw,
  CheckCircle2,
  Filter
} from 'lucide-react';
import type { Subject, Quiz } from '../types/quiz';
import { storageService } from '../services/storage';
import { QuickCreateBanner } from './QuickCreateBanner';
import { ActivityStatsCard } from './ActivityStatsCard';

interface SubjectsDashboardProps {
  subjects: Subject[];
  onSelectSubject: (subject: Subject) => void;
  onOpenCreateSubject: () => void;
  onDeleteSubject: (subjectId: string) => void;
  onOpenSmartPrompt: (subject?: Subject) => void;
  onStartQuiz: (quiz: Quiz, missedIds?: string[]) => void;
  onViewSummary?: (quiz: Quiz) => void;
  isArabic: boolean;
  filterTab: 'all' | 'quizzes' | 'mistakes';
  onSetFilterTab: (tab: 'all' | 'quizzes' | 'mistakes') => void;
}

export const SubjectsDashboard: React.FC<SubjectsDashboardProps> = ({
  subjects,
  onSelectSubject,
  onOpenCreateSubject,
  onDeleteSubject,
  onOpenSmartPrompt,
  onStartQuiz,
  onViewSummary,
  isArabic,
  filterTab,
  onSetFilterTab,
}) => {
  const attempts = storageService.getAttempts();
  const allQuizzes = storageService.getQuizzes();
  const totalQuestions = subjects.reduce((sum, s) => sum + storageService.getSubjectStats(s.id).totalQuestions, 0);

  const getSubjectIcon = (iconName: string) => {
    switch (iconName) {
      case 'Brain': return <Brain className="w-6 h-6" />;
      case 'Cpu': return <Cpu className="w-6 h-6" />;
      case 'Layers': return <Layers className="w-6 h-6" />;
      case 'Code': return <Code className="w-6 h-6" />;
      case 'Globe': return <Globe className="w-6 h-6" />;
      case 'Database': return <Database className="w-6 h-6" />;
      default: return <Terminal className="w-6 h-6" />;
    }
  };

  // Find quizzes with mistakes
  const quizzesWithMistakes = allQuizzes.filter(q => {
    const atts = storageService.getAttempts(q.id);
    return atts.length > 0 && atts[0].missedQuestionIds.length > 0;
  });

  const handleReviewFirstMistake = () => {
    if (quizzesWithMistakes.length > 0) {
      const q = quizzesWithMistakes[0];
      const atts = storageService.getAttempts(q.id);
      onStartQuiz(q, atts[0].missedQuestionIds);
    } else {
      alert(isArabic ? 'رائع! لا توجد أسئلة خاطئة بحاجة لمراجعة حالياً.' : 'Great! No missed questions currently need review.');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-fade-in">
      {/* 1. Quick Create Hero Banner (Quizgecko Home Header) */}
      <QuickCreateBanner
        onOpenSmartPrompt={() => onOpenSmartPrompt(subjects[0])}
        onOpenCreateSubject={onOpenCreateSubject}
        isArabic={isArabic}
      />

      {/* 2. Filter & Navigation Sub-bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 pb-4 border-b border-slate-200">
        <div className="flex items-center gap-2">
          <button
            onClick={() => onSetFilterTab('all')}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
              filterTab === 'all'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {isArabic ? `جميع المواد (${subjects.length})` : `All Subjects (${subjects.length})`}
          </button>

          <button
            onClick={() => onSetFilterTab('quizzes')}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
              filterTab === 'quizzes'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {isArabic ? `الاختبارات الجاهزة (${allQuizzes.length})` : `Quizzes (${allQuizzes.length})`}
          </button>

          <button
            onClick={() => onSetFilterTab('mistakes')}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
              filterTab === 'mistakes'
                ? 'bg-amber-600 text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {isArabic ? `وضع الأخطاء (${quizzesWithMistakes.length})` : `Mistakes (${quizzesWithMistakes.length})`}
          </button>
        </div>

        <button
          onClick={onOpenCreateSubject}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold bg-white border-2 border-slate-200 hover:bg-slate-50 text-slate-800 shadow-sm transition-all cursor-pointer"
        >
          <Plus className="w-4 h-4 text-blue-600" />
          <span>{isArabic ? 'إضافة مادة جديدة' : 'New Subject'}</span>
        </button>
      </div>

      {/* 3. Main Dashboard Grid (Main study decks + Sidebar Stats) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Main Content (2 Columns on Desktop) */}
        <div className="lg:col-span-2 space-y-6">
          {filterTab === 'mistakes' ? (
            /* Mistakes View */
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200 text-amber-950 flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-amber-950">
                    {isArabic ? 'اختبارات بها أسئلة تحتاج إلى إعادة تدريب' : 'Quizzes with missed questions'}
                  </h3>
                  <p className="text-xs text-amber-800">
                    {isArabic ? 'اختر أي اختبار لإعادة محاولة الأسئلة التي تعثرت بها فقط.' : 'Isolate and master questions you missed.'}
                  </p>
                </div>
              </div>

              {quizzesWithMistakes.length === 0 ? (
                <div className="p-12 text-center rounded-3xl bg-white border border-slate-200">
                  <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto mb-2" />
                  <h4 className="text-base font-bold text-slate-800">
                    {isArabic ? 'ممتاز! لا توجد أخطاء حالياً' : 'All caught up! No active mistakes.'}
                  </h4>
                </div>
              ) : (
                quizzesWithMistakes.map(q => {
                  const atts = storageService.getAttempts(q.id);
                  const missed = atts[0].missedQuestionIds;

                  return (
                    <div
                      key={q.id}
                      className="p-5 rounded-2xl bg-white border-2 border-amber-200/80 shadow-sm flex items-center justify-between gap-4"
                    >
                      <div>
                        <span className="text-[11px] font-bold text-amber-800 uppercase tracking-wider block mb-1">
                          {missed.length} {isArabic ? 'أسئلة خاطئة' : 'Missed Questions'}
                        </span>
                        <h4 className="text-base font-bold text-slate-900">{q.title}</h4>
                      </div>

                      <button
                        onClick={() => onStartQuiz(q, missed)}
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold bg-amber-600 hover:bg-amber-700 text-white shadow-sm transition-all cursor-pointer"
                      >
                        <RotateCcw className="w-4 h-4" />
                        <span>{isArabic ? 'إعادة تدريب' : 'Retake Missed'}</span>
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          ) : filterTab === 'quizzes' ? (
            /* All Quizzes View */
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-blue-50/70 border border-blue-200 text-blue-950 flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-blue-950">
                    {isArabic ? 'جميع الاختبارات المتاحة عبر المواد الدراسية' : 'All Available Quizzes Across Subjects'}
                  </h3>
                  <p className="text-xs text-blue-800">
                    {isArabic ? 'ابدأ أي اختبار فوراً أو استعرض الملخص الذكي للمحاضرة.' : 'Jump straight into practice or review lecture notes.'}
                  </p>
                </div>
              </div>

              {allQuizzes.length === 0 ? (
                <div className="p-12 text-center rounded-3xl bg-white border border-slate-200">
                  <Sparkles className="w-12 h-12 text-blue-500 mx-auto mb-2" />
                  <h4 className="text-base font-bold text-slate-800 mb-2">
                    {isArabic ? 'لم تقم بإنشاء أي اختبارات بعد' : 'No quizzes created yet'}
                  </h4>
                  <p className="text-xs text-slate-500 mb-4 max-w-sm mx-auto">
                    {isArabic
                      ? 'استخدم مولد البرومبت الذكي لتحويل أي محاضرة أو ملف إلى بنك أسئلة فوري!'
                      : 'Generate strict AI prompts to turn any lecture material into interactive MCQs!'}
                  </p>
                  <button
                    onClick={() => onOpenSmartPrompt(subjects[0])}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold bg-blue-600 hover:bg-blue-700 text-white shadow-md shadow-blue-200 transition-all cursor-pointer"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>{isArabic ? 'إنشاء اختبار ببرومبت ذكي' : 'Create with Smart Prompt'}</span>
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {allQuizzes.map(quiz => {
                    const subj = subjects.find(s => s.id === quiz.subjectId);
                    const qAttempts = storageService.getAttempts(quiz.id);
                    const lastAttempt = qAttempts[0];

                    return (
                      <div
                        key={quiz.id}
                        className="group p-5 rounded-2xl bg-white border-2 border-slate-200/90 shadow-sm hover:border-blue-400 hover:shadow-md transition-all flex flex-col justify-between"
                      >
                        <div>
                          {/* Subject badge and difficulty */}
                          <div className="flex items-center justify-between gap-2 mb-3">
                            {subj && (
                              <button
                                onClick={() => onSelectSubject(subj)}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-bold transition-opacity hover:opacity-80"
                                style={{ backgroundColor: `${subj.color}15`, color: subj.color }}
                              >
                                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: subj.color }} />
                                <span>{subj.title}</span>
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
                              {quiz.difficulty === 'hard'
                                ? (isArabic ? 'صعب' : 'Hard')
                                : quiz.difficulty === 'medium'
                                ? (isArabic ? 'متوسط' : 'Medium')
                                : (isArabic ? 'سهل' : 'Easy')}
                            </span>
                          </div>

                          {/* Quiz Title */}
                          <h4 className="text-base font-bold text-slate-900 group-hover:text-blue-600 transition-colors mb-2 line-clamp-2">
                            {quiz.title}
                          </h4>

                          {/* Stats info */}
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

                        {/* Actions */}
                        <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                          {onViewSummary && (
                            <button
                              onClick={() => onViewSummary(quiz)}
                              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
                            >
                              <BookOpen className="w-3.5 h-3.5 text-blue-600" />
                              <span>{isArabic ? 'الملخص' : 'Summary'}</span>
                            </button>
                          )}

                          <button
                            onClick={() => onStartQuiz(quiz)}
                            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold bg-blue-600 hover:bg-blue-700 text-white shadow-sm shadow-blue-200 transition-all hover:scale-[1.02] cursor-pointer ms-auto"
                          >
                            <Play className="w-3.5 h-3.5 fill-white" />
                            <span>{isArabic ? 'بدء الاختبار' : 'Start Quiz'}</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            /* Standard Subjects Grid */
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {subjects.map(subject => {
                const stats = storageService.getSubjectStats(subject.id);

                return (
                  <div
                    key={subject.id}
                    className="group relative rounded-2xl bg-white border-2 border-slate-200/90 shadow-sm hover:border-slate-300 hover:shadow-md transition-all duration-200 flex flex-col justify-between overflow-hidden cursor-pointer"
                    onClick={() => onSelectSubject(subject)}
                  >
                    {/* Top colored accent bar */}
                    <div
                      className="h-2 w-full transition-all group-hover:h-2.5"
                      style={{ backgroundColor: subject.color }}
                    />

                    <div className="p-6 flex-1 flex flex-col">
                      {/* Header with Icon & Mastery */}
                      <div className="flex items-center justify-between mb-4">
                        <div
                          className="w-12 h-12 rounded-2xl flex items-center justify-center text-white shadow-sm transition-transform group-hover:scale-105"
                          style={{ backgroundColor: subject.color }}
                        >
                          {getSubjectIcon(subject.icon)}
                        </div>

                        <div className="flex items-center gap-2">
                          {stats.avgMastery > 0 ? (
                            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-slate-700">
                              <Award className="w-3.5 h-3.5 text-amber-500" />
                              <span>{stats.avgMastery}% {isArabic ? 'إتقان' : 'Mastery'}</span>
                            </div>
                          ) : (
                            <span className="text-[11px] font-semibold text-slate-400 bg-slate-50 px-2.5 py-1 rounded-xl border border-slate-100">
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
                            title={isArabic ? 'حذف المادة' : 'Delete Subject'}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      {/* Title & Description */}
                      <h3 className="text-lg font-bold text-slate-900 group-hover:text-blue-600 transition-colors mb-2">
                        {subject.title}
                      </h3>

                      <p className="text-xs sm:text-sm text-slate-600 line-clamp-2 mb-6 leading-relaxed flex-1">
                        {subject.description}
                      </p>

                      {/* Footer Stats Row */}
                      <div className="pt-4 border-t border-slate-100 flex items-center justify-between text-xs font-semibold text-slate-500">
                        <div className="flex items-center gap-3">
                          <span>{stats.totalQuizzes} {isArabic ? 'اختبارات' : 'Quizzes'}</span>
                          <span>•</span>
                          <span>{stats.totalQuestions} {isArabic ? 'أسئلة' : 'Questions'}</span>
                        </div>

                        <div className="flex items-center gap-1 text-blue-600 font-bold group-hover:translate-x-1 rtl:group-hover:-translate-x-1 transition-transform">
                          <span>{isArabic ? 'فتح المادة' : 'Open'}</span>
                          <ChevronRight className="w-4 h-4 rtl:rotate-180" />
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Sidebar: Activity & Mastery Trackers (Quizgecko Home right bar) */}
        <div className="lg:col-span-1">
          <ActivityStatsCard
            attempts={attempts}
            totalQuizzes={allQuizzes.length}
            totalQuestions={totalQuestions}
            onReviewMistakes={handleReviewFirstMistake}
            isArabic={isArabic}
          />
        </div>
      </div>
    </div>
  );
};
