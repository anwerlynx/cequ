import React, { useState, useMemo, useEffect } from 'react';
import {
  X,
  ChevronLeft,
  ChevronRight,
  Shuffle,
  Flag,
  Eye,
  EyeOff,
  Tag,
  Sparkles,
  Check,
} from 'lucide-react';
import type { Quiz, Question } from '../types/quiz';
import { storageService } from '../services/storage';
import { mistakeBank } from '../services/mistakeBank';
import { renderHighlightedText } from '../utils/keywordHighlight';

interface MemorizationModeModalProps {
  quiz: Quiz;
  onClose: () => void;
  onQuizUpdated?: (updated: Quiz) => void;
}

const COLOR_PRESETS = ['#f59e0b', '#10b981', '#00bcff', '#ec4899', '#8b5cf6'];

export const MemorizationModeModal: React.FC<MemorizationModeModalProps> = ({
  quiz,
  onClose,
  onQuizUpdated,
}) => {
  const [questions, setQuestions] = useState<Question[]>(() => quiz.questions || []);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isShuffled, setIsShuffled] = useState(false);
  const [shuffleSeed, setShuffleSeed] = useState(0);
  const [hideAnswerPass, setHideAnswerPass] = useState(false);
  const [answerRevealed, setAnswerRevealed] = useState(false);
  const [flaggedIds, setFlaggedIds] = useState<string[]>(() => mistakeBank.getFlaggedIds());

  // Inline keyword editor state
  const [isEditingHint, setIsEditingHint] = useState(false);
  const [kwQuestion, setKwQuestion] = useState('');
  const [kwAnswer, setKwAnswer] = useState('');
  const [kwLink, setKwLink] = useState('');
  const [kwColor, setKwColor] = useState('#f59e0b');
  const [markedHardToast, setMarkedHardToast] = useState(false);

  const orderedQuestions = useMemo(() => {
    if (!isShuffled) return questions;
    const copy = [...questions];
    // Deterministic Fisher-Yates using shuffleSeed
    let seed = shuffleSeed + 1;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }, [questions, isShuffled, shuffleSeed]);

  const currentQuestion = orderedQuestions[currentIndex];
  const total = orderedQuestions.length;

  useEffect(() => {
    setAnswerRevealed(false);
    setIsEditingHint(false);
  }, [currentIndex, hideAnswerPass]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowLeft') {
        setCurrentIndex(prev => (prev < total - 1 ? prev + 1 : prev));
      } else if (e.key === 'ArrowRight') {
        setCurrentIndex(prev => (prev > 0 ? prev - 1 : prev));
      } else if (e.key === ' ' && hideAnswerPass) {
        e.preventDefault();
        setAnswerRevealed(prev => !prev);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [total, hideAnswerPass, onClose]);

  if (!currentQuestion) {
    return null;
  }

  const hint = currentQuestion.keyword_hint;
  const hintColor = hint?.color || '#f59e0b';
  const correctAnswerText = currentQuestion.options[currentQuestion.correct_index] || '';
  const isFlagged = flaggedIds.includes(currentQuestion.id);

  const openEditor = () => {
    setKwQuestion(hint?.question_keyword || '');
    setKwAnswer(hint?.answer_keyword || '');
    setKwLink(hint?.link_ar || '');
    setKwColor(hint?.color || '#f59e0b');
    setIsEditingHint(true);
  };

  const handleSaveHint = () => {
    const nextHint =
      kwQuestion.trim() || kwAnswer.trim() || kwLink.trim()
        ? {
            question_keyword: kwQuestion.trim(),
            answer_keyword: kwAnswer.trim(),
            link_ar: kwLink.trim(),
            color: kwColor || '#f59e0b',
          }
        : undefined;

    const updatedQuestions = questions.map(q =>
      q.id === currentQuestion.id ? { ...q, keyword_hint: nextHint } : q
    );
    setQuestions(updatedQuestions);
    const updatedQuiz = storageService.updateQuiz(quiz.id, { questions: updatedQuestions });
    if (updatedQuiz) onQuizUpdated?.(updatedQuiz);
    setIsEditingHint(false);
  };

  const handleMarkHard = () => {
    const next = mistakeBank.toggleFlag(currentQuestion.id);
    setFlaggedIds(next);
    if (!isFlagged) {
      mistakeBank.recordWrong({
        questionId: currentQuestion.id,
        quizId: quiz.id,
        subjectId: quiz.subjectId,
        topic: currentQuestion.topic,
        chapter: currentQuestion.chapter,
      });
      setMarkedHardToast(true);
      setTimeout(() => setMarkedHardToast(false), 1800);
    }
  };

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-50 bg-zinc-50 dark:bg-[#09090b] flex flex-col"
    >
      {/* Top Bar */}
      <header className="h-14 px-3 sm:px-6 border-b border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#121214] flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-zinc-500 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
            title="إغلاق"
          >
            <X className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <div className="text-xs sm:text-sm font-bold text-zinc-900 dark:text-zinc-100 truncate flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              <span>وضع البصمجة</span>
            </div>
            <div className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
              {quiz.title}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <span className="px-2.5 py-1 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-xs font-mono font-semibold text-zinc-700 dark:text-zinc-200 tabular-nums">
            {currentIndex + 1} / {total}
          </span>

          <button
            type="button"
            onClick={() => {
              setIsShuffled(prev => !prev);
              setShuffleSeed(s => s + 1);
              setCurrentIndex(0);
            }}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
              isShuffled
                ? 'border-[#00bcff] bg-[#00bcff]/10 text-[#00bcff]'
                : 'border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400'
            }`}
            title="ترتيب عشوائي"
          >
            <Shuffle className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">عشوائي</span>
          </button>

          <button
            type="button"
            onClick={() => setHideAnswerPass(prev => !prev)}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
              hideAnswerPass
                ? 'border-amber-500 bg-amber-500/10 text-amber-600 dark:text-amber-400'
                : 'border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400'
            }`}
            title="اختبرني: إخفاء الإجابة حتى الضغط"
          >
            {hideAnswerPass ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{hideAnswerPass ? 'إخفاء الإجابة' : 'اختبرني'}</span>
          </button>
        </div>
      </header>

      {/* Progress bar */}
      <div className="h-1 bg-zinc-200 dark:bg-zinc-800 shrink-0">
        <div
          className="h-full bg-amber-500 transition-all duration-200"
          style={{ width: `${Math.round(((currentIndex + 1) / total) * 100)}%` }}
        />
      </div>

      {/* Main Card */}
      <main className="flex-1 overflow-y-auto flex items-center justify-center p-4 sm:p-6">
        <div className="max-w-2xl w-full bg-white dark:bg-[#141417] border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 sm:p-7 shadow-sm space-y-5">
          {/* Card Actions */}
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={handleMarkHard}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                isFlagged
                  ? 'border-rose-500 bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400'
                  : 'border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 hover:border-rose-300'
              }`}
            >
              <Flag className="w-3.5 h-3.5" />
              <span>{isFlagged ? 'مُعلّمة صعبة' : 'علّمها صعبة'}</span>
            </button>

            {markedHardToast && (
              <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                <Check className="w-3 h-3" />
                أُضيفت لبنك الأخطاء للمراجعة
              </span>
            )}

            <button
              type="button"
              onClick={() => (isEditingHint ? setIsEditingHint(false) : openEditor())}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 cursor-pointer"
            >
              <Tag className="w-3.5 h-3.5" />
              <span>تعديل الكلمة</span>
            </button>
          </div>

          {isEditingHint && (
            <div className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-2.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-xs font-bold text-zinc-800 dark:text-zinc-200">تخصيص الكلمة المميزة</span>
                <div className="flex items-center gap-1.5">
                  {COLOR_PRESETS.map(c => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setKwColor(c)}
                      className={`w-5 h-5 rounded-full border cursor-pointer ${
                        kwColor === c ? 'ring-2 ring-zinc-900 dark:ring-white ring-offset-1' : 'border-zinc-300 dark:border-zinc-700'
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                  <input
                    type="text"
                    dir="ltr"
                    value={kwColor}
                    onChange={e => setKwColor(e.target.value)}
                    className="w-20 h-7 px-1.5 text-xs font-mono rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="text"
                  dir="auto"
                  value={kwQuestion}
                  onChange={e => setKwQuestion(e.target.value)}
                  placeholder="كلمة من السؤال"
                  className="h-8 px-2.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                />
                <input
                  type="text"
                  dir="auto"
                  value={kwAnswer}
                  onChange={e => setKwAnswer(e.target.value)}
                  placeholder="كلمة من الإجابة"
                  className="h-8 px-2.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                />
                <input
                  type="text"
                  dir="rtl"
                  value={kwLink}
                  onChange={e => setKwLink(e.target.value)}
                  placeholder="الرابط بالعربي"
                  className="h-8 px-2.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsEditingHint(false)}
                  className="px-3 py-1 text-xs text-zinc-500 cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="button"
                  onClick={handleSaveHint}
                  className="btn-tactile-primary px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer"
                >
                  حفظ
                </button>
              </div>
            </div>
          )}

          {/* Question (Top) */}
          <div className="space-y-1.5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              السؤال
            </div>
            <h2
              dir="auto"
              className="text-lg sm:text-2xl font-bold text-zinc-900 dark:text-zinc-100 leading-relaxed"
            >
              {renderHighlightedText(currentQuestion.question_text, hint?.question_keyword, hintColor)}
            </h2>
          </div>

          {/* Bridge (Middle) */}
          {(!hideAnswerPass || answerRevealed) && hint?.link_ar && (
            <div
              className="px-4 py-2.5 rounded-xl border text-sm font-bold flex items-center justify-center gap-2.5 flex-wrap text-center"
              style={{
                backgroundColor: `${hintColor}18`,
                borderColor: `${hintColor}60`,
              }}
            >
              {hint.question_keyword && <span dir="auto" className="font-mono">{hint.question_keyword}</span>}
              <span className="opacity-60">←</span>
              <span dir="rtl">{hint.link_ar}</span>
              <span className="opacity-60">→</span>
              {hint.answer_keyword && <span dir="auto" className="font-mono">{hint.answer_keyword}</span>}
            </div>
          )}

          {/* Correct Answer (Bottom, close to question & bridge) */}
          {hideAnswerPass && !answerRevealed ? (
            <button
              type="button"
              onClick={() => setAnswerRevealed(true)}
              className="w-full py-6 rounded-xl border-2 border-dashed border-zinc-300 dark:border-zinc-700 text-sm font-bold text-zinc-500 dark:text-zinc-400 hover:border-amber-400 hover:text-amber-600 dark:hover:text-amber-400 transition-colors cursor-pointer"
            >
              اضغط لإظهار الإجابة الصحيحة والرابط
            </button>
          ) : (
            <div
              className="p-4 rounded-xl border-2 bg-emerald-50/50 dark:bg-emerald-950/25 border-emerald-500/60 space-y-1"
              onClick={() => hideAnswerPass && setAnswerRevealed(false)}
            >
              <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                الإجابة الصحيحة
              </div>
              <div
                dir={!/[\u0600-\u06FF]/.test(correctAnswerText) ? 'ltr' : 'auto'}
                className={`text-base sm:text-xl font-bold text-zinc-900 dark:text-zinc-100 leading-relaxed ${
                  !/[\u0600-\u06FF]/.test(correctAnswerText) ? 'text-left' : 'text-start'
                }`}
              >
                {renderHighlightedText(correctAnswerText, hint?.answer_keyword, hintColor)}
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Bottom Navigation */}
      <footer className="h-16 px-4 sm:px-8 border-t border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#121214] flex items-center justify-between shrink-0">
        <button
          type="button"
          disabled={currentIndex === 0}
          onClick={() => setCurrentIndex(prev => Math.max(0, prev - 1))}
          className="btn-tactile-secondary px-4 h-10 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 disabled:opacity-40 cursor-pointer"
        >
          <ChevronRight className="w-4 h-4" />
          <span>السابق</span>
        </button>

        <button
          type="button"
          onClick={() => setCurrentIndex(prev => (prev < total - 1 ? prev + 1 : 0))}
          className="btn-tactile-primary px-6 h-10 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <span>{currentIndex < total - 1 ? 'التالي' : 'من الأول'}</span>
          <ChevronLeft className="w-4 h-4" />
        </button>
      </footer>
    </div>
  );
};
