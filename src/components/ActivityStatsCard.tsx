import React from 'react';
import { Flame, Award, Target, CheckCircle2, AlertTriangle, RotateCcw } from 'lucide-react';
import type { QuizAttempt } from '../types/quiz';

interface ActivityStatsCardProps {
  attempts: QuizAttempt[];
  totalQuizzes: number;
  totalQuestions: number;
  onReviewMistakes: () => void;
  isArabic: boolean;
}

export const ActivityStatsCard: React.FC<ActivityStatsCardProps> = ({
  attempts,
  totalQuizzes,
  totalQuestions,
  onReviewMistakes,
  isArabic,
}) => {
  const totalCompleted = attempts.length;
  const avgAccuracy = totalCompleted > 0
    ? Math.round(attempts.reduce((sum, a) => sum + a.accuracy, 0) / totalCompleted)
    : 0;

  const totalMissedCount = attempts.reduce((sum, a) => sum + a.missedQuestionIds.length, 0);

  return (
    <div className="space-y-4">
      {/* Daily Progress & Streak (Quizgecko style) */}
      <div className="p-6 rounded-3xl bg-white dark:bg-[#18181b] border-2 border-slate-200/90 dark:border-zinc-800 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <Flame className="w-5 h-5 fill-amber-500" />
            </div>
            <div>
              <span className="text-xs font-bold text-slate-400 dark:text-zinc-500 uppercase tracking-wider block">
                {isArabic ? 'النشاط اليومي' : 'Daily Activity'}
              </span>
              <h3 className="text-base font-extrabold text-slate-900 dark:text-zinc-100">
                {isArabic ? '3 أيام متتالية 🔥' : '3-Day Streak 🔥'}
              </h3>
            </div>
          </div>

          <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60">
            {isArabic ? 'نشط اليوم' : 'Active'}
          </span>
        </div>

        {/* Goal meter */}
        <div className="space-y-1.5 mb-4">
          <div className="flex justify-between text-xs font-semibold text-slate-600 dark:text-zinc-400">
            <span>{isArabic ? 'الهدف اليومي (15 سؤالاً)' : 'Daily Target (15 MCQs)'}</span>
            <span className="text-blue-600 dark:text-blue-400 font-bold">12 / 15 (80%)</span>
          </div>
          <div className="w-full bg-slate-100 dark:bg-zinc-800 rounded-full h-2.5 overflow-hidden p-0.5 border border-slate-200/60 dark:border-zinc-700">
            <div className="bg-gradient-to-r from-blue-500 to-indigo-600 h-full rounded-full w-4/5 transition-all duration-300" />
          </div>
        </div>

        {/* Quick summary grid */}
        <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 dark:border-zinc-800">
          <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-zinc-900/60 border border-slate-100 dark:border-zinc-800 text-center">
            <span className="text-[10px] font-bold text-slate-400 dark:text-zinc-500 uppercase tracking-wider block">
              {isArabic ? 'دقة الإجابات' : 'Accuracy'}
            </span>
            <span className="text-lg font-black text-slate-900 dark:text-zinc-100">
              {avgAccuracy > 0 ? `${avgAccuracy}%` : '—'}
            </span>
          </div>

          <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-zinc-900/60 border border-slate-100 dark:border-zinc-800 text-center">
            <span className="text-[10px] font-bold text-slate-400 dark:text-zinc-500 uppercase tracking-wider block">
              {isArabic ? 'المكتملة' : 'Completed'}
            </span>
            <span className="text-lg font-black text-slate-900 dark:text-zinc-100">
              {totalCompleted}
            </span>
          </div>
        </div>
      </div>

      {/* Mistakes Review Prompt (Quizgecko Mistakes selection) */}
      {totalMissedCount > 0 && (
        <div className="p-5 rounded-3xl bg-amber-50/70 dark:bg-amber-950/30 border-2 border-amber-200 dark:border-amber-800/80 text-amber-950 dark:text-amber-200">
          <div className="flex items-start gap-3 mb-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
            <div>
              <h4 className="text-sm font-bold text-amber-950 dark:text-amber-100">
                {isArabic ? `لديك ${totalMissedCount} أسئلة بحاجة لمراجعة` : `${totalMissedCount} missed questions to review`}
              </h4>
              <p className="text-xs text-amber-800 dark:text-amber-300 mt-0.5 leading-relaxed">
                {isArabic
                  ? 'يقوم وضع مراجعة الأخطاء بإعادة تدريبك على الأسئلة التي تعثرت بها سابقاً لضمان الإتقان التام.'
                  : 'Mastery mode isolates questions you got wrong so you can achieve 100% retention.'}
              </p>
            </div>
          </div>

          <button
            onClick={onReviewMistakes}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white shadow-sm shadow-amber-300 transition-all cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{isArabic ? 'بدء مراجعة الأخطاء الآن' : 'Review Mistakes Now'}</span>
          </button>
        </div>
      )}
    </div>
  );
};
