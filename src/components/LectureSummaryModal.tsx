import React, { useState } from 'react';
import { X, BookOpen, Copy, Check, Play, Sparkles } from 'lucide-react';
import type { Quiz } from '../types/quiz';

interface LectureSummaryModalProps {
  quiz: Quiz | null;
  isOpen: boolean;
  onClose: () => void;
  onStartQuiz: (quiz: Quiz) => void;
  isArabic: boolean;
}

export const LectureSummaryModal: React.FC<LectureSummaryModalProps> = ({
  quiz,
  isOpen,
  onClose,
  onStartQuiz,
  isArabic: appIsArabic,
}) => {
  const [copied, setCopied] = useState(false);

  if (!isOpen || !quiz) return null;

  const quizIsArabic = quiz.language === 'ar';

  const handleCopy = () => {
    navigator.clipboard.writeText(quiz.lecture_summary);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 sm:p-6 animate-fade-in">
      <div className="relative bg-white rounded-3xl max-w-2xl w-full max-h-[85vh] flex flex-col shadow-2xl border border-slate-100 overflow-hidden">
        {/* Header */}
        <div
          dir={appIsArabic ? 'rtl' : 'ltr'}
          className="px-6 py-5 border-b border-slate-100 flex items-center justify-between bg-slate-50/50"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-indigo-50 border border-indigo-100 text-indigo-600 flex items-center justify-center">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-full">
                  {appIsArabic ? 'ملخص المحاضرة الذكي' : 'AI Lecture Summary'}
                </span>
                <span className="text-xs text-slate-400">•</span>
                <span className="text-xs text-slate-500">{quiz.questions.length} {appIsArabic ? 'أسئلة' : 'Questions'}</span>
              </div>
              <h3 className="text-lg font-bold text-slate-900 mt-0.5 line-clamp-1">
                {quiz.title}
              </h3>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleCopy}
              className="p-2 rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors"
              title={appIsArabic ? 'نسخ الملخص' : 'Copy Summary'}
            >
              {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4 text-slate-400" />}
            </button>
            <button
              onClick={onClose}
              className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Content Body */}
        <div
          dir={quizIsArabic ? 'rtl' : 'ltr'}
          className={`px-6 py-6 overflow-y-auto flex-1 prose prose-slate max-w-none text-slate-700 leading-relaxed text-sm sm:text-base text-start ${quizIsArabic ? 'font-arabic' : 'font-sans'
            }`}
        >
          <div className="p-4 rounded-2xl bg-indigo-50/40 border border-indigo-100/60 mb-6 flex items-start gap-3">
            <Sparkles className="w-5 h-5 text-indigo-600 flex-shrink-0 mt-0.5" />
            <p className="text-xs sm:text-sm text-indigo-950 m-0">
              {quizIsArabic
                ? 'تم استخلاص هذا الملخص آلياً لمساعدتك على مراجعة النقاط الجوهرية قبل بدء الاختبار.'
                : 'This summary was synthesized by AI to help you grasp core takeaways before attempting the quiz.'}
            </p>
          </div>

          <div className="whitespace-pre-line font-normal text-slate-800 leading-relaxed">
            {quiz.lecture_summary}
          </div>
        </div>

        {/* Footer */}
        <div
          dir={appIsArabic ? 'rtl' : 'ltr'}
          className="px-6 py-4 border-t border-slate-100 bg-slate-50 flex items-center justify-between"
        >
          <button
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-200/60 transition-colors"
          >
            {appIsArabic ? 'إغلاق' : 'Close'}
          </button>

          <button
            onClick={() => {
              onClose();
              onStartQuiz(quiz);
            }}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-md shadow-indigo-200 transition-all hover:scale-[1.02] active:scale-[0.98]"
          >
            <Play className="w-4 h-4 fill-white" />
            <span>{appIsArabic ? 'بدء الاختبار الآن' : 'Start Quiz Now'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
