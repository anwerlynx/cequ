import React, { useState, useMemo } from 'react';
import { X, Copy, Check, Code2, FileText, Sparkles, Terminal } from 'lucide-react';
import type { Quiz, Subject } from '../types/quiz';
import { generateSmartPrompt } from '../services/smartPrompt';

interface SmartCodeModalProps {
  quiz: Quiz | null;
  subject?: Subject | null;
  isOpen: boolean;
  onClose: () => void;
  isArabic: boolean;
}

export const SmartCodeModal: React.FC<SmartCodeModalProps> = ({
  quiz,
  subject,
  isOpen,
  onClose,
  isArabic,
}) => {
  const [activeTab, setActiveTab] = useState<'prompt' | 'json'>('prompt');
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [copiedJson, setCopiedJson] = useState(false);

  // Reconstruct or fetch prompt
  const smartPromptText = useMemo(() => {
    if (!quiz) return '';
    if (quiz.smart_prompt && quiz.smart_prompt.trim().length > 0) {
      return quiz.smart_prompt;
    }
    // Reconstruct smart prompt matching the quiz metadata
    const config = {
      numQuestions: (Math.min(20, Math.max(5, quiz.questions.length)) as any) || 10,
      difficulty: quiz.difficulty || 'medium',
      language: quiz.language || 'ar',
      includeExplanations: true,
    };
    return generateSmartPrompt(config, subject?.title || quiz.title);
  }, [quiz, subject]);

  // Generate clean pretty JSON representation of the quiz
  const jsonText = useMemo(() => {
    if (!quiz) return '';
    const exportData = {
      quiz_title: quiz.title,
      lecture_summary: quiz.lecture_summary,
      questions: quiz.questions.map(q => ({
        question_text: q.question_text,
        options: q.options,
        correct_index: q.correct_index,
        explanation: q.explanation,
      })),
    };
    return JSON.stringify(exportData, null, 2);
  }, [quiz]);

  if (!isOpen || !quiz) return null;

  const handleCopyPrompt = () => {
    navigator.clipboard.writeText(smartPromptText);
    setCopiedPrompt(true);
    setTimeout(() => setCopiedPrompt(false), 2500);
  };

  const handleCopyJson = () => {
    navigator.clipboard.writeText(jsonText);
    setCopiedJson(true);
    setTimeout(() => setCopiedJson(false), 2500);
  };

  return (
    <div
      dir={isArabic ? 'rtl' : 'ltr'}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-zinc-950/70 backdrop-blur-xs animate-fade-in"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl bg-white dark:bg-[#18181b] rounded-2xl border border-zinc-200 dark:border-zinc-800 shadow-2xl flex flex-col max-h-[90vh] overflow-hidden animate-slide-up-fade font-sans"
      >
        {/* Header */}
        <div className="flex items-center justify-between p-4 sm:p-5 border-b border-zinc-100 dark:border-zinc-800/80 bg-zinc-50/50 dark:bg-zinc-900/40">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800/50 flex items-center justify-center text-[#00bcff] shadow-2xs">
              <Code2 className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm sm:text-base font-bold text-zinc-900 dark:text-zinc-100">
                  {isArabic ? 'البرومبت الذكي وكود المحاضرة' : 'Smart Prompt & Lecture Code'}
                </h3>
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-sky-100 dark:bg-sky-900/50 text-sky-800 dark:text-sky-300 border border-sky-200 dark:border-sky-800">
                  {quiz.questions.length} {isArabic ? 'أسئلة' : 'Questions'}
                </span>
              </div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate max-w-xs sm:max-w-md mt-0.5">
                {quiz.title}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Segmented Tab Controls */}
        <div className="px-4 sm:px-5 pt-3 pb-2 flex items-center justify-between gap-3 border-b border-zinc-100 dark:border-zinc-800/60 bg-white dark:bg-[#18181b]">
          <div className="segmented-control">
            <button
              onClick={() => setActiveTab('prompt')}
              className={`px-3 py-1.5 text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                activeTab === 'prompt' ? 'segmented-pill-active' : 'segmented-pill-inactive'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 text-[#00bcff]" />
              <span>{isArabic ? 'البرومبت الذكي (Smart Prompt)' : 'Smart Prompt'}</span>
            </button>

            <button
              onClick={() => setActiveTab('json')}
              className={`px-3 py-1.5 text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                activeTab === 'json' ? 'segmented-pill-active' : 'segmented-pill-inactive'
              }`}
            >
              <Terminal className="w-3.5 h-3.5 text-emerald-500" />
              <span>{isArabic ? 'كود الـ JSON المولّد' : 'Generated JSON'}</span>
            </button>
          </div>

          {activeTab === 'prompt' ? (
            <button
              onClick={handleCopyPrompt}
              className="btn-tactile-primary h-8 px-3 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              {copiedPrompt ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedPrompt ? (isArabic ? 'تم النسخ!' : 'Copied!') : (isArabic ? 'نسخ البرومبت' : 'Copy Prompt')}</span>
            </button>
          ) : (
            <button
              onClick={handleCopyJson}
              className="btn-tactile-secondary h-8 px-3 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              {copiedJson ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedJson ? (isArabic ? 'تم النسخ!' : 'Copied!') : (isArabic ? 'نسخ الـ JSON' : 'Copy JSON')}</span>
            </button>
          )}
        </div>

        {/* Content Box */}
        <div className="flex-1 p-4 sm:p-5 overflow-y-auto bg-zinc-50 dark:bg-[#121214]">
          {activeTab === 'prompt' ? (
            <div className="space-y-3">
              <div className="p-3 rounded-xl bg-sky-50/80 dark:bg-sky-950/20 border border-sky-200/80 dark:border-sky-900/50 text-xs text-sky-900 dark:text-sky-300 leading-relaxed flex items-start gap-2">
                <FileText className="w-4 h-4 text-sky-600 dark:text-sky-400 flex-shrink-0 mt-0.5" />
                <p>
                  {isArabic
                    ? 'هذا هو كود البرومبت الذكي الموجه للذكاء الاصطناعي (ChatGPT / Claude / Gemini) الذي استُخدم لتلخيص هذه المحاضرة وتوليد أسئلة الاختبار.'
                    : 'This is the exact prompt instruction fed into the AI to analyze this lecture and generate structured MCQ questions.'}
                </p>
              </div>

              <div className="relative rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#18181b] p-3.5 shadow-2xs">
                <pre
                  dir="auto"
                  className="font-mono text-xs text-zinc-800 dark:text-zinc-200 whitespace-pre-wrap leading-relaxed select-all"
                >
                  {smartPromptText}
                </pre>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="p-3 rounded-xl bg-emerald-50/80 dark:bg-emerald-950/20 border border-emerald-200/80 dark:border-emerald-900/50 text-xs text-emerald-900 dark:text-emerald-300 leading-relaxed flex items-start gap-2">
                <Terminal className="w-4 h-4 text-emerald-600 dark:text-emerald-400 flex-shrink-0 mt-0.5" />
                <p>
                  {isArabic
                    ? 'هذا هو كود الـ JSON النظيف لبيانات المحاضرة والأسئلة والخيارات والتفسيرات، يمكنك نسخه لإعادة استيراده أو استخدامه في أي نظام آخر.'
                    : 'This is the clean JSON payload containing the lecture summary, question bank, choices, and explanations.'}
                </p>
              </div>

              <div className="relative rounded-xl border border-zinc-200 dark:border-zinc-800 bg-[#09090b] p-3.5 shadow-2xs">
                <pre
                  dir="ltr"
                  className="font-mono text-xs text-sky-300 whitespace-pre-wrap leading-relaxed select-all overflow-x-auto"
                >
                  {jsonText}
                </pre>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-3 sm:p-4 border-t border-zinc-100 dark:border-zinc-800/80 bg-white dark:bg-[#18181b] flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
          <span>
            {isArabic ? 'صيغة قياسية متوافقة 100% مع AI' : 'Standard 100% AI-compliant schema'}
          </span>
          <button
            onClick={onClose}
            className="btn-tactile-secondary h-8 px-4 rounded-lg text-xs font-semibold cursor-pointer"
          >
            {isArabic ? 'إغلاق' : 'Close'}
          </button>
        </div>
      </div>
    </div>
  );
};
