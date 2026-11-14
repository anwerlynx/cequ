import React from 'react';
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
  Calendar,
  Search,
  Check,
  Circle
} from 'lucide-react';
import type { Subject, Quiz, StudyTask } from '../types/quiz';
import { storageService } from '../services/storage';
import { QuickCreateBanner } from './QuickCreateBanner';
import { ActivityStatsCard } from './ActivityStatsCard';

interface HomeDashboardProps {
  subjects: Subject[];
  onSelectSubject: (subject: Subject) => void;
  onOpenCreateSubject: () => void;
  onDeleteSubject: (subjectId: string) => void;
  onOpenSmartPrompt: (subject?: Subject) => void;
  onStartQuiz: (quiz: Quiz, missedIds?: string[]) => void;
  onOpenSearch: () => void;
  onNavigateToPlanner: () => void;
  onNavigateToLibrary: () => void;
  isArabic: boolean;
}

export const HomeDashboard: React.FC<HomeDashboardProps> = ({
  subjects,
  onSelectSubject,
  onOpenCreateSubject,
  onDeleteSubject,
  onOpenSmartPrompt,
  onStartQuiz,
  onOpenSearch,
  onNavigateToPlanner,
  onNavigateToLibrary,
  isArabic,
}) => {
  const attempts = storageService.getAttempts();
  const allQuizzes = storageService.getQuizzes();
  const tasks = storageService.getStudyTasks();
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

  // Pending daily tasks
  const pendingTasks = tasks.filter(t => !t.completed).slice(0, 3);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-fade-in space-y-8">
      {/* 1. Quick Search Trigger Bar */}
      <div className="flex items-center justify-between gap-4">
        <button
          onClick={onOpenSearch}
          className="flex-1 max-w-xl flex items-center justify-between px-4 py-2.5 rounded-2xl bg-white border-2 border-slate-200/80 hover:border-blue-400 text-slate-400 hover:text-slate-600 shadow-sm transition-all text-xs sm:text-sm cursor-pointer"
        >
          <div className="flex items-center gap-2.5">
            <Search className="w-4 h-4 text-slate-400" />
            <span>{isArabic ? 'بحث سريع في المواد والاختبارات والأسئلة...' : 'Quick search subjects, quizzes, notes...'}</span>
          </div>
          <kbd className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-slate-100 border border-slate-200 text-[11px] font-bold text-slate-500">
            Ctrl + K
          </kbd>
        </button>

        <div className="flex items-center gap-2">
          <button
            onClick={onOpenCreateSubject}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs sm:text-sm shadow-md shadow-blue-200 transition-all hover:scale-[1.02] cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{isArabic ? 'مادة جديدة' : 'New Subject'}</span>
          </button>
        </div>
      </div>

      {/* 2. Quick Create Hero Banner (Quizgecko Home Header) */}
      <QuickCreateBanner
        onOpenSmartPrompt={() => onOpenSmartPrompt(subjects[0])}
        onOpenCreateSubject={onOpenCreateSubject}
        isArabic={isArabic}
      />

      {/* 3. Main Dashboard Grid (2 Columns on Desktop) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Column: Subjects & Today's Plan */}
        <div className="lg:col-span-2 space-y-8">
          {/* Active Study Sets */}
          <div>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-slate-900">
                {isArabic ? 'المواد الدراسية النشطة' : 'Active Study Sets'} ({subjects.length})
              </h3>
              <button
                onClick={onNavigateToLibrary}
                className="inline-flex items-center gap-1 text-xs font-bold text-blue-600 hover:text-blue-700"
              >
                <span>{isArabic ? 'عرض كل المواد' : 'View all'}</span>
                <ChevronRight className="w-4 h-4 rtl:rotate-180" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {subjects.map(subject => {
                const stats = storageService.getSubjectStats(subject.id);

                return (
                  <div
                    key={subject.id}
                    className="group relative rounded-2xl bg-white border-2 border-slate-200/90 shadow-sm hover:border-slate-300 hover:shadow-md transition-all duration-200 flex flex-col justify-between overflow-hidden cursor-pointer"
                    onClick={() => onSelectSubject(subject)}
                  >
                    <div
                      className="h-2 w-full transition-all group-hover:h-2.5"
                      style={{ backgroundColor: subject.color }}
                    />

                    <div className="p-6 flex-1 flex flex-col">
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
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      <h3 className="text-lg font-bold text-slate-900 group-hover:text-blue-600 transition-colors mb-2">
                        {subject.title}
                      </h3>

                      <p className="text-xs sm:text-sm text-slate-600 line-clamp-2 mb-6 leading-relaxed flex-1">
                        {subject.description}
                      </p>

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
          </div>

          {/* Today's Recommended Plan Tasks */}
          {pendingTasks.length > 0 && (
            <div className="p-6 rounded-3xl bg-white border-2 border-slate-200/90 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-blue-50 border border-blue-200 text-blue-600 flex items-center justify-center">
                    <Calendar className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-slate-900">
                      {isArabic ? 'مهام المذاكرة المقترحة اليوم' : "Today's Study Plan Tasks"}
                    </h4>
                    <span className="text-xs text-slate-400">
                      {isArabic ? 'إكمال مهام اليوم يحافظ على استمرارية شعلة التعلم 🔥' : 'Complete to maintain your study streak!'}
                    </span>
                  </div>
                </div>

                <button
                  onClick={onNavigateToPlanner}
                  className="text-xs font-bold text-blue-600 hover:text-blue-700"
                >
                  {isArabic ? 'عرض الخطة الكاملة' : 'View schedule'}
                </button>
              </div>

              <div className="space-y-2.5">
                {pendingTasks.map(t => {
                  const linkedQuiz = t.quizId ? allQuizzes.find(q => q.id === t.quizId) : undefined;
                  const subj = subjects.find(s => s.id === t.subjectId);

                  return (
                    <div
                      key={t.id}
                      className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3">
                        <Circle className="w-5 h-5 text-slate-400 flex-shrink-0" />
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs sm:text-sm font-bold text-slate-800">{t.title}</span>
                            {subj && (
                              <span
                                className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                                style={{ backgroundColor: `${subj.color}15`, color: subj.color }}
                              >
                                {subj.title}
                              </span>
                            )}
                          </div>
                          <span className="text-[11px] text-slate-400">
                            {t.targetQuestions} {isArabic ? 'أسئلة تفاعلية' : 'questions'}
                          </span>
                        </div>
                      </div>

                      {linkedQuiz && (
                        <button
                          onClick={() => onStartQuiz(linkedQuiz)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white shadow-sm transition-all"
                        >
                          <Play className="w-3 h-3 fill-white" />
                          <span>{isArabic ? 'تدريب' : 'Start'}</span>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Right Sidebar: Activity Stats & Mistakes Tracker */}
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
