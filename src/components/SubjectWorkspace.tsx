import React, { useState } from 'react';
import {
  ArrowLeft,
  Sparkles,
  Play,
  RotateCcw,
  BookOpen,
  Trash2,
  Award,
  History,
  FileQuestion,
  Brain,
  Cpu,
  Layers,
  Code,
  Globe,
  Database,
  Terminal,
  Target,
  CheckCircle2
} from 'lucide-react';
import type { Subject, Quiz, QuizAttempt } from '../types/quiz';
import { storageService } from '../services/storage';

interface SubjectWorkspaceProps {
  subject: Subject;
  onBack: () => void;
  onOpenSmartPrompt: () => void;
  onStartQuiz: (quiz: Quiz, filterQuestionIds?: string[]) => void;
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
  const [activeTab, setActiveTab] = useState<'quizzes' | 'history'>('quizzes');

  const stats = storageService.getSubjectStats(subject.id);

  const reloadData = () => {
    setQuizzes(storageService.getQuizzes(subject.id));
    setAttempts(storageService.getAttempts());
    onRefreshStats();
  };

  const handleDeleteQuiz = (quizId: string) => {
    if (window.confirm(isArabic ? 'هل أنت متأكد من رغبتك في حذف هذا الاختبار؟' : 'Are you sure you want to delete this quiz?')) {
      storageService.deleteQuiz(quizId);
      reloadData();
    }
  };

  const getQuizAttempts = (quizId: string) => {
    return attempts.filter(a => a.quizId === quizId);
  };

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

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-fade-in">
      {/* Back to all subjects button */}
      <div className="mb-6">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-slate-500 hover:text-slate-900 transition-colors p-1 group"
        >
          <ArrowLeft className={`w-4 h-4 transition-transform group-hover:-translate-x-1 ${isArabic ? 'rotate-180 group-hover:translate-x-1' : ''}`} />
          <span>{isArabic ? 'العودة لجميع المواد الدراسية' : 'Back to All Subjects'}</span>
        </button>
      </div>

      {/* Subject Header Banner */}
      <div className="p-6 sm:p-8 rounded-3xl bg-white border-2 border-slate-200/90 shadow-sm mb-8 flex flex-col md:flex-row md:items-center justify-between gap-6 relative overflow-hidden">
        <div
          className="absolute top-0 right-0 w-72 h-72 rounded-full opacity-5 pointer-events-none -mr-16 -mt-16"
          style={{ backgroundColor: subject.color }}
        />

        <div className="flex items-start gap-4 sm:gap-5 flex-1 relative z-10">
          <div
            className="w-14 h-14 rounded-2xl flex items-center justify-center text-white shadow-md flex-shrink-0"
            style={{ backgroundColor: subject.color }}
          >
            {getSubjectIcon(subject.icon)}
          </div>

          <div>
            <div className="flex items-center gap-2 flex-wrap mb-1.5">
              <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 uppercase tracking-wider">
                {isArabic ? 'مادة دراسية' : 'Study Workspace'}
              </span>
              <span className="text-xs text-slate-400">•</span>
              <span className="text-xs font-semibold text-slate-500">
                {stats.totalQuizzes} {isArabic ? 'اختبارات' : 'Quizzes'} ({stats.totalQuestions} {isArabic ? 'سؤالاً' : 'Questions'})
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight mb-2">
              {subject.title}
            </h1>
            <p className="text-sm text-slate-600 max-w-2xl leading-relaxed">
              {subject.description}
            </p>
          </div>
        </div>

        {/* Stats Pill & New Quiz Button */}
        <div className="flex flex-col sm:flex-row md:flex-col lg:flex-row items-stretch sm:items-center gap-3 relative z-10">
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex items-center gap-4 px-5">
            <div>
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
                {isArabic ? 'متوسط الإتقان' : 'Mastery Level'}
              </span>
              <span className="text-2xl font-black text-slate-900">
                {stats.avgMastery > 0 ? `${stats.avgMastery}%` : '—'}
              </span>
            </div>
            <Award className="w-8 h-8 text-amber-500 flex-shrink-0" />
          </div>

          <button
            onClick={onOpenSmartPrompt}
            className="inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-2xl text-sm font-bold bg-blue-600 hover:bg-blue-700 text-white shadow-md shadow-blue-200 transition-all hover:scale-[1.02] active:scale-[0.98] cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            <span>{isArabic ? 'اختبار جديد عبر البرومبت الذكي' : 'New Quiz via Smart Prompt'}</span>
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-3 border-b border-slate-200 mb-6">
        <button
          onClick={() => setActiveTab('quizzes')}
          className={`pb-3 text-sm font-bold flex items-center gap-2 border-b-2 transition-all cursor-pointer ${
            activeTab === 'quizzes'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <FileQuestion className="w-4 h-4" />
          <span>{isArabic ? `الاختبارات المحفوظة (${quizzes.length})` : `Saved Quizzes (${quizzes.length})`}</span>
        </button>

        <button
          onClick={() => setActiveTab('history')}
          className={`pb-3 text-sm font-bold flex items-center gap-2 border-b-2 transition-all cursor-pointer ${
            activeTab === 'history'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <History className="w-4 h-4" />
          <span>{isArabic ? 'سجل المحاولات والأخطاء' : 'Attempt History & Mistakes'}</span>
        </button>
      </div>

      {/* Quizzes List */}
      {activeTab === 'quizzes' && (
        <div className="space-y-4">
          {quizzes.length === 0 ? (
            <div className="p-12 text-center rounded-3xl bg-white border-2 border-dashed border-slate-200">
              <FileQuestion className="w-12 h-12 text-slate-300 mx-auto mb-3" />
              <h3 className="text-lg font-bold text-slate-800 mb-1">
                {isArabic ? 'لا توجد اختبارات محفوظة بعد في هذه المادة' : 'No quizzes created yet in this subject'}
              </h3>
              <p className="text-sm text-slate-500 max-w-md mx-auto mb-6">
                {isArabic
                  ? 'استخدم مولد البرومبت الذكي لإنشاء اختبار من مذكراتك أو محاضراتك بواسطة أي ذكاء اصطناعي في ثوانٍ.'
                  : 'Use the Smart Prompt generator to create quizzes from your lectures with Gemini or ChatGPT in seconds.'}
              </p>
              <button
                onClick={onOpenSmartPrompt}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl text-sm font-bold bg-blue-600 hover:bg-blue-700 text-white shadow-md shadow-blue-200 transition-all hover:scale-105 cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                <span>{isArabic ? 'إنشاء أول اختبار الآن' : 'Create First Quiz Now'}</span>
              </button>
            </div>
          ) : (
            quizzes.map(quiz => {
              const quizAttempts = getQuizAttempts(quiz.id);
              const latestAttempt = quizAttempts[0] || null;
              const hasMissed = latestAttempt && latestAttempt.missedQuestionIds.length > 0;

              return (
                <div
                  key={quiz.id}
                  className="p-5 sm:p-6 rounded-2xl bg-white border-2 border-slate-200/90 shadow-sm hover:border-slate-300 hover:shadow-md transition-all flex flex-col md:flex-row md:items-center justify-between gap-4 group"
                >
                  <div className="flex-1">
                    <div className="flex items-center gap-2 flex-wrap mb-2">
                      <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 uppercase tracking-wider">
                        {quiz.questions.length} {isArabic ? 'أسئلة' : 'Questions'}
                      </span>

                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 uppercase tracking-wider">
                        {quiz.difficulty}
                      </span>

                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 uppercase tracking-wider">
                        {quiz.language.toUpperCase()}
                      </span>

                      {latestAttempt && (
                        <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                          latestAttempt.accuracy >= 80
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-amber-50 text-amber-700 border border-amber-200'
                        }`}>
                          {isArabic ? `آخر نتيجة: ${latestAttempt.accuracy}%` : `Last Score: ${latestAttempt.accuracy}%`}
                        </span>
                      )}
                    </div>

                    <h3 className="text-lg font-bold text-slate-900 group-hover:text-blue-600 transition-colors">
                      {quiz.title}
                    </h3>

                    <p className="text-xs text-slate-500 mt-1 line-clamp-1">
                      {quiz.lecture_summary.replace(/#/g, '').slice(0, 140)}...
                    </p>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
                    {/* View Summary Modal Button */}
                    <button
                      onClick={() => onViewSummary(quiz)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors cursor-pointer"
                      title={isArabic ? 'عرض ملخص المحاضرة' : 'View Lecture Summary'}
                    >
                      <BookOpen className="w-4 h-4 text-blue-600" />
                      <span>{isArabic ? 'الملخص' : 'Summary'}</span>
                    </button>

                    {/* Retake Missed Only (Quizgecko mistakes selection) */}
                    {hasMissed && (
                      <button
                        onClick={() => onStartQuiz(quiz, latestAttempt.missedQuestionIds)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-bold text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200 transition-colors cursor-pointer"
                        title={isArabic ? 'إعادة الأسئلة الخاطئة فقط' : 'Retake Missed Questions Only'}
                      >
                        <RotateCcw className="w-4 h-4 text-amber-600" />
                        <span>{isArabic ? `الأخطاء (${latestAttempt.missedQuestionIds.length})` : `Missed (${latestAttempt.missedQuestionIds.length})`}</span>
                      </button>
                    )}

                    {/* Start / Retake Quiz */}
                    <button
                      onClick={() => onStartQuiz(quiz)}
                      className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold bg-blue-600 hover:bg-blue-700 text-white shadow-sm shadow-blue-200 transition-all hover:scale-[1.02] active:scale-[0.98] cursor-pointer"
                    >
                      <Play className="w-4 h-4 fill-white" />
                      <span>
                        {quizAttempts.length > 0
                          ? (isArabic ? 'إعادة الاختبار' : 'Retake Quiz')
                          : (isArabic ? 'بدء الاختبار' : 'Start Quiz')}
                      </span>
                    </button>

                    {/* Delete Quiz */}
                    <button
                      onClick={() => handleDeleteQuiz(quiz.id)}
                      className="p-2.5 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                      title={isArabic ? 'حذف الاختبار' : 'Delete Quiz'}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* History & Mistake Review Tab */}
      {activeTab === 'history' && (
        <div className="space-y-4">
          {attempts.length === 0 ? (
            <div className="p-12 text-center rounded-3xl bg-white border border-slate-200 text-slate-500">
              <History className="w-12 h-12 text-slate-300 mx-auto mb-3" />
              <p className="font-semibold">{isArabic ? 'لم يتم إجراء أي اختبارات بعد' : 'No quiz attempts recorded yet.'}</p>
            </div>
          ) : (
            attempts.map(att => {
              const relatedQuiz = storageService.getQuiz(att.quizId);
              const dateStr = new Date(att.timestamp).toLocaleDateString(isArabic ? 'ar-EG' : 'en-US', {
                month: 'short',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit'
              });

              return (
                <div
                  key={att.id}
                  className="p-5 rounded-2xl bg-white border-2 border-slate-200/90 shadow-sm flex items-center justify-between gap-4"
                >
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-xs text-slate-400 font-mono">{dateStr}</span>
                      <span className="text-slate-300">•</span>
                      <span className="text-xs font-semibold text-slate-500">
                        {Math.floor(att.timeSpentSeconds / 60)}m {att.timeSpentSeconds % 60}s
                      </span>
                    </div>

                    <h4 className="text-base font-bold text-slate-900">
                      {relatedQuiz ? relatedQuiz.title : 'Deleted Quiz'}
                    </h4>

                    <p className="text-xs text-slate-500 mt-1">
                      {att.score} / {att.totalQuestions} {isArabic ? 'إجابات صحيحة' : 'correct answers'}
                      {att.missedQuestionIds.length > 0 && (
                        <span className="text-rose-600 font-semibold ms-2">
                          ({att.missedQuestionIds.length} {isArabic ? 'خاطئة' : 'missed'})
                        </span>
                      )}
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className={`text-lg font-black px-3.5 py-1 rounded-2xl ${
                      att.accuracy >= 80
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : att.accuracy >= 50
                        ? 'bg-amber-50 text-amber-700 border border-amber-200'
                        : 'bg-rose-50 text-rose-700 border border-rose-200'
                    }`}>
                      {att.accuracy}%
                    </span>

                    {relatedQuiz && att.missedQuestionIds.length > 0 && (
                      <button
                        onClick={() => onStartQuiz(relatedQuiz, att.missedQuestionIds)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200 transition-colors cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>{isArabic ? 'إعادة الأخطاء' : 'Retake Missed'}</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
};
