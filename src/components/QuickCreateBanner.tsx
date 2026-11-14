import React, { useState } from 'react';
import { Sparkles, ArrowRight, FileText, Zap, Copy } from 'lucide-react';
import { CequLogo } from './CequLogo';

interface QuickCreateBannerProps {
  onOpenSmartPrompt: () => void;
  onOpenCreateSubject: () => void;
  isArabic: boolean;
}

export const QuickCreateBanner: React.FC<QuickCreateBannerProps> = ({
  onOpenSmartPrompt,
  onOpenCreateSubject,
  isArabic,
}) => {
  const [inputText, setInputText] = useState('');

  const handleQuickSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (inputText.trim()) {
      onOpenSmartPrompt();
    }
  };

  return (
    <div className="relative rounded-3xl bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 text-white p-6 sm:p-10 mb-8 overflow-hidden shadow-xl border border-slate-800">
      {/* Background glow effects */}
      <div className="absolute top-0 right-0 -mr-20 -mt-20 w-80 h-80 bg-blue-500/20 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-0 left-0 -ml-20 -mb-20 w-80 h-80 bg-indigo-500/20 rounded-full blur-3xl pointer-events-none" />

      <div className="relative z-10 max-w-3xl">
        {/* Badge */}
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 backdrop-blur-md border border-white/15 text-xs font-semibold text-blue-200 mb-4">
          <CequLogo className="w-3.5 h-3.5 text-blue-400" />
          <span>{isArabic ? 'منصة cequ للاختبارات والملخصات الذكية' : 'cequ Intelligent Study & Quiz Engine'}</span>
        </div>

        {/* Title */}
        <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight leading-tight mb-3">
          {isArabic ? (
            <>
              ماذا تريد أن <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-indigo-300">تدرس أو تختبر نفسك فيه</span> اليوم؟
            </>
          ) : (
            <>
              What do you want to <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-indigo-300">study or quiz yourself on</span> today?
            </>
          )}
        </h1>

        <p className="text-xs sm:text-sm text-slate-300 mb-6 leading-relaxed max-w-2xl">
          {isArabic
            ? 'اكتب عنوان المحاضرة أو الصق أفكار الدرس، وسنقوم بتوليد برومبت ذكي مخصص لـ ChatGPT أو Gemini لإنشاء ملخص احترافي واختبار تفاعلي بضغطة زر واحدة.'
            : 'Enter a lecture topic or paste your notes. Generate tailored AI prompts for ChatGPT or Gemini, and get structured summaries & quizzes instantly.'}
        </p>

        {/* Quick Input Bar (Quizgecko Home style) */}
        <form onSubmit={handleQuickSubmit} className="relative flex flex-col sm:flex-row items-stretch sm:items-center gap-2 bg-white/10 backdrop-blur-md p-2 rounded-2xl border border-white/20">
          <div className="flex-1 flex items-center gap-3 px-3 py-1">
            <Sparkles className="w-5 h-5 text-blue-400 flex-shrink-0" />
            <input
              type="text"
              value={inputText}
              onChange={e => setInputText(e.target.value)}
              placeholder={isArabic ? 'اكتب موضوع المحاضرة أو المقرر (مثال: شبكات الحاسوب، تعلم الآلة)...' : 'Enter topic or lecture title (e.g. Distributed Systems)...'}
              className="w-full bg-transparent text-white placeholder-slate-400 text-sm font-medium focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenSmartPrompt}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs sm:text-sm shadow-md shadow-blue-600/30 transition-all hover:scale-[1.02] cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              <span>{isArabic ? 'توليد بالبرومبت الذكي' : 'Generate with AI'}</span>
              <ArrowRight className="w-4 h-4 rtl:rotate-180" />
            </button>
          </div>
        </form>

        {/* Quick Pills */}
        <div className="flex items-center gap-3 mt-4 flex-wrap text-xs text-slate-300">
          <span className="text-slate-400 font-semibold">{isArabic ? 'نماذج سريعة:' : 'Quick shortcuts:'}</span>
          <button
            type="button"
            onClick={() => setInputText(isArabic ? 'الذكاء الاصطناعي وتعلم الآلة' : 'Machine Learning & Neural Networks')}
            className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 transition-colors cursor-pointer"
          >
            {isArabic ? 'الذكاء الاصطناعي' : 'Machine Learning'}
          </button>
          <button
            type="button"
            onClick={() => setInputText(isArabic ? 'إدارة الذاكرة في نظم التشغيل' : 'Virtual Memory & OS Scheduling')}
            className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 transition-colors cursor-pointer"
          >
            {isArabic ? 'نظم التشغيل' : 'Operating Systems'}
          </button>
          <button
            type="button"
            onClick={() => setInputText(isArabic ? 'بروتوكولات إنترنت الأشياء MQTT' : 'IoT & Embedded Protocols')}
            className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 transition-colors cursor-pointer"
          >
            {isArabic ? 'إنترنت الأشياء' : 'IoT Protocols'}
          </button>
        </div>
      </div>
    </div>
  );
};
