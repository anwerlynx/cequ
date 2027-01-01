import React, { useState } from 'react';
import { X, CheckCircle2, XCircle, Clock, RotateCcw } from 'lucide-react';
import { Quiz, QuizAttempt } from '../types/quiz';

interface AttemptReviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  attempt: QuizAttempt | null;
  quiz: Quiz | null;
  onRetryMissed?: (quiz: Quiz, missedIds: string[]) => void;
  isArabic: boolean;
}

export const AttemptReviewModal: React.FC<AttemptReviewModalProps> = ({
  isOpen,
  onClose,
  attempt,
  quiz,
  onRetryMissed,
  isArabic,
}) => {
  const [filter, setFilter] = useState<'all' | 'wrong' | 'correct'>('all');

  if (!isOpen || !attempt) return null;

  const questionsMap = new Map((quiz?.questions || []).map(q => [q.id, q]));
  const items = attempt.userAnswers.map((ans, idx) => ({
    index: idx + 1,
    answer: ans,
    question: questionsMap.get(ans.questionId),
  }));

  const filtered = items.filter(item => {
    if (filter === 'wrong') return !item.answer.isCorrect;
    if (filter === 'correct') return item.answer.isCorrect;
    return true;
  });

  const mins = Math.floor(attempt.timeSpentSeconds / 60);
  const secs = attempt.timeSpentSeconds % 60;

  return (
    <div className="fixed inset-0 z-60 flex items-center justify-center p-3 sm:p-4 bg-zinc-950/75 backdrop-blur-xs animate-fade-in">
      <div
        dir={isArabic ? 'rtl' : 'ltr'}
        className="w-full max-w-3xl max-h-[90dvh] bg-white dark:bg-[#121214] border border-zinc-200 dark:border-zinc-800 rounded-2xl shadow-2xl flex flex-col overflow-hidden text-zinc-900 dark:text-zinc-100"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-zinc-200/80 dark:border-zinc-800 flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h3 dir="auto" className="text-sm sm:text-base font-bold truncate">
              {quiz ? quiz.title : isArabic ? 'مراجعة المحاولة' : 'Attempt Review'}
            </h3>
            <div className="flex flex-wrap items-center gap-2 mt-1 text-xs text-zinc-500 dark:text-zinc-400">
              <span dir="ltr" className="font-bold text-zinc-900 dark:text-white">
                {attempt.accuracy}%
              </span>
              <span>
                ({attempt.score} / {attempt.totalQuestions})
              </span>
              <span>•</span>
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" />
                {mins}m {secs}s
              </span>
              <span>•</span>
              <span>
                {new Date(attempt.timestamp).toLocaleString(isArabic ? 'ar-EG' : 'en-US')}
              </span>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Filter Bar */}
        <div className="px-5 py-2.5 border-b border-zinc-100 dark:border-zinc-800/80 flex items-center justify-between gap-2 flex-wrap shrink-0 bg-zinc-50/50 dark:bg-zinc-900/30">
          <div className="segmented-control">
            <button
              onClick={() => setFilter('all')}
              className={`px-2.5 py-1 text-xs cursor-pointer ${
                filter === 'all' ? 'segmented-pill-active' : 'segmented-pill-inactive'
              }`}
            >
              {isArabic ? `الكل (${items.length})` : `All (${items.length})`}
            </button>
            <button
              onClick={() => setFilter('wrong')}
              className={`px-2.5 py-1 text-xs cursor-pointer ${
                filter === 'wrong' ? 'segmented-pill-active' : 'segmented-pill-inactive'
              }`}
            >
              {isArabic
                ? `الأخطاء (${attempt.missedQuestionIds.length})`
                : `Wrong (${attempt.missedQuestionIds.length})`}
            </button>
            <button
              onClick={() => setFilter('correct')}
              className={`px-2.5 py-1 text-xs cursor-pointer ${
                filter === 'correct' ? 'segmented-pill-active' : 'segmented-pill-inactive'
              }`}
            >
              {isArabic
                ? `الصحيحة (${items.length - attempt.missedQuestionIds.length})`
                : `Correct (${items.length - attempt.missedQuestionIds.length})`}
            </button>
          </div>

          {quiz && attempt.missedQuestionIds.length > 0 && onRetryMissed && (
            <button
              onClick={() => {
                onClose();
                onRetryMissed(quiz, attempt.missedQuestionIds);
              }}
              className="h-8 px-3 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/20 text-amber-700 dark:text-amber-300 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{isArabic ? 'إعادة الغلطات بس' : 'Retry Missed'}</span>
            </button>
          )}
        </div>

        {/* Questions List */}
        <div className="p-4 sm:p-5 space-y-3 overflow-y-auto">
          {filtered.length === 0 ? (
            <p className="text-center text-xs text-zinc-500 py-8">
              {isArabic ? 'لا توجد أسئلة في هذا التصنيف.' : 'No questions match this filter.'}
            </p>
          ) : (
            filtered.map(({ index, answer, question }) => {
              if (!question) return null;
              const isCorrect = answer.isCorrect;
              const selectedText =
                answer.selectedIndex >= 0 && question.options[answer.selectedIndex]
                  ? question.options[answer.selectedIndex]
                  : isArabic
                    ? 'لم يتم الحل'
                    : 'Not answered';
              const correctText = question.options[question.correct_index] || '';

              return (
                <div
                  key={`${attempt.id}-${question.id}-${index}`}
                  className={`p-4 rounded-xl border ${
                    isCorrect
                      ? 'border-emerald-200/80 dark:border-emerald-900/50 bg-emerald-50/30 dark:bg-emerald-950/15'
                      : 'border-rose-200/80 dark:border-rose-900/50 bg-rose-50/30 dark:bg-rose-950/15'
                  } space-y-2.5`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300">
                      {isArabic ? `سؤال ${index}` : `Q${index}`}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 text-xs font-semibold ${
                        isCorrect
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {isCorrect ? (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      ) : (
                        <XCircle className="w-3.5 h-3.5" />
                      )}
                      {isCorrect
                        ? isArabic
                          ? 'إجابة صحيحة'
                          : 'Correct'
                        : isArabic
                          ? 'إجابة خاطئة'
                          : 'Incorrect'}
                    </span>
                  </div>

                  <p dir="auto" className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                    {question.question_text}
                  </p>

                  <div className="space-y-1 text-xs">
                    <div className="flex items-start gap-1.5">
                      <span className="text-zinc-500 shrink-0">
                        {isArabic ? 'إجابتك:' : 'Your answer:'}
                      </span>
                      <span
                        dir="auto"
                        className={`font-semibold ${
                          isCorrect
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-rose-700 dark:text-rose-400'
                        }`}
                      >
                        {selectedText}
                      </span>
                    </div>

                    {!isCorrect && (
                      <div className="flex items-start gap-1.5">
                        <span className="text-zinc-500 shrink-0">
                          {isArabic ? 'الإجابة الصحيحة:' : 'Correct answer:'}
                        </span>
                        <span dir="auto" className="font-semibold text-emerald-700 dark:text-emerald-400">
                          {correctText}
                        </span>
                      </div>
                    )}
                  </div>

                  {question.explanation && (
                    <div
                      dir="auto"
                      style={{ unicodeBidi: 'plaintext', whiteSpace: 'pre-line' }}
                      className="p-3 rounded-lg bg-white/80 dark:bg-zinc-900/70 border border-zinc-200/70 dark:border-zinc-800 text-[15px] leading-[1.8] text-zinc-700 dark:text-zinc-300"
                    >
                      {question.explanation}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
