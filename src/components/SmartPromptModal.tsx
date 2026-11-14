import React, { useState, useEffect } from 'react';
import { X, Sparkles, Copy, Check, ArrowRight, AlertCircle, FileText, CheckCircle2, RefreshCw } from 'lucide-react';
import type { PromptConfig, Quiz, Subject } from '../types/quiz';
import { generateSmartPrompt, parseAIQuizResponse } from '../services/smartPrompt';
import { storageService } from '../services/storage';

interface SmartPromptModalProps {
  subject: Subject;
  isOpen: boolean;
  onClose: () => void;
  onQuizCreated: (quiz: Quiz) => void;
  isArabic: boolean;
}

export const SmartPromptModal: React.FC<SmartPromptModalProps> = ({
  subject,
  isOpen,
  onClose,
  onQuizCreated,
  isArabic,
}) => {
  const [config, setConfig] = useState<PromptConfig>({
    numQuestions: 10,
    difficulty: 'medium',
    language: isArabic ? 'ar' : 'en',
    includeExplanations: true,
  });

  const [promptText, setPromptText] = useState('');
  const [copied, setCopied] = useState(false);
  const [aiOutput, setAiOutput] = useState('');
  const [parseError, setParseError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [activeStep, setActiveStep] = useState<1 | 2>(1);

  useEffect(() => {
    setPromptText(generateSmartPrompt(config, subject.title));
  }, [config, subject.title]);

  if (!isOpen) return null;

  const handleCopy = () => {
    navigator.clipboard.writeText(promptText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handleLoadSample = () => {
    const sample = isArabic
      ? `\`\`\`json
{
  "quiz_title": "مقدمة في ${subject.title} - اختبار تجريبي",
  "lecture_summary": "ملخص شامل يغطي أهم الركائز والمبادئ الأساسية في ${subject.title}، بما في ذلك المفاهيم الأولية وأهم التطبيقات الحالية والتحديات المستقبلية.",
  "questions": [
    {
      "question_text": "ما هي الفائدة الأساسية من دراسة المفاهيم التأسيسية في ${subject.title}؟",
      "options": [
        "بناء فهم عميق يتيح تطبيق الحلول العملية بكفاءة وموثوقية",
        "تجنب استخدام الأدوات البرمجية الحديثة",
        "تقليل عدد ساعات العمل دون فهم نظري",
        "الاعتماد الكامل على الحلول الجاهزة دون تخصيص"
      ],
      "correct_index": 0,
      "explanation": "الفهم التأسيسي الدقيق يمنح المهندس القدرة على اتخاذ قرارات معمارية صائبة وحل المشاكل المعقدة بكفاءة عالية."
    },
    {
      "question_text": "أي من الخيارات التالية يمثل أفضل ممارسة عند التعامل مع الأنظمة الحديثة؟",
      "options": [
        "إهمال التوثيق واختبارات الأداء",
        "التصميم المعياري القابل للتوسع وإعادة الاستخدام (Modularity & Scalability)",
        "الاعتماد على مكونات أحادية غير قابلة للتجزئة",
        "تجاهل معايير الأمان والحماية"
      ],
      "correct_index": 1,
      "explanation": "التصميم المعياري يضمن سهولة الصيانة والتطوير المستمر وقابلية التوسع الأفقي والعمودي."
    }
  ]
}
\`\`\``
      : `\`\`\`json
{
  "quiz_title": "Essentials of ${subject.title} - Diagnostic Quiz",
  "lecture_summary": "A concise overview of the core principles of ${subject.title}, focusing on fundamental architectures, algorithmic considerations, and production trade-offs.",
  "questions": [
    {
      "question_text": "What is the primary benefit of adopting a modular architecture in ${subject.title}?",
      "options": [
        "It minimizes decoupled scaling across independent services",
        "It enhances maintainability, testability, and isolated fault containment",
        "It removes the requirement for automated unit and integration tests",
        "It forces all services to share a single centralized state"
      ],
      "correct_index": 1,
      "explanation": "Modular design decouples concerns, allowing independent iteration, simplified debugging, and resilient fault isolation."
    },
    {
      "question_text": "Which criterion is most critical when evaluating real-time system performance?",
      "options": [
        "Consistent predictable latency guarantees (p99)",
        "Maximum non-deterministic throughput spikes",
        "Total lines of documentation generated",
        "Arbitrary memory allocation without bounds"
      ],
      "correct_index": 0,
      "explanation": "Predictable latency percentiles (p95, p99) are essential for mission-critical and interactive performance."
    }
  ]
}
\`\`\``;
    setAiOutput(sample);
    setParseError(null);
  };

  const handleCreateQuiz = () => {
    setParseError(null);
    setIsSubmitting(true);

    const result = parseAIQuizResponse(aiOutput);

    if (!result.success || !result.data) {
      setParseError(result.error || 'Invalid quiz JSON structure.');
      setIsSubmitting(false);
      return;
    }

    try {
      const saved = storageService.saveQuiz({
        subjectId: subject.id,
        title: result.data.title,
        lecture_summary: result.data.lecture_summary,
        questions: result.data.questions,
        difficulty: config.difficulty,
        language: config.language,
      });

      setIsSubmitting(false);
      onQuizCreated(saved);
      onClose();
    } catch (err: any) {
      setParseError('Failed to save quiz to local storage: ' + err.message);
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 animate-fade-in">
      <div className="relative bg-white rounded-3xl max-w-4xl w-full max-h-[92vh] flex flex-col shadow-2xl border-2 border-slate-100 overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-blue-600 text-white flex items-center justify-center shadow-md shadow-blue-200">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-blue-600 uppercase tracking-wider">
                  {subject.title}
                </span>
                <span className="text-slate-300">•</span>
                <span className="text-xs text-slate-500">
                  {isArabic ? 'جسر الذكاء الاصطناعي الذكي' : 'AI Bridge Workflow'}
                </span>
              </div>
              <h2 className="text-lg sm:text-xl font-bold text-slate-900">
                {isArabic ? 'توليد واستيراد اختبار ذكي عبر البرومبت' : 'New Quiz via Smart Prompt'}
              </h2>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Workflow Step Indicators */}
        <div className="grid grid-cols-2 border-b border-slate-100 bg-white">
          <button
            onClick={() => setActiveStep(1)}
            className={`py-3 px-4 text-xs sm:text-sm font-bold flex items-center justify-center gap-2 border-b-2 transition-all cursor-pointer ${activeStep === 1
              ? 'border-blue-600 text-blue-600 bg-blue-50/40'
              : 'border-transparent text-slate-500 hover:text-slate-900'
              }`}
          >
            <span className={`w-5 h-5 rounded-full flex items-center justify-center text-xs ${activeStep === 1 ? 'bg-blue-600 text-white' : 'bg-slate-200 text-slate-600'
              }`}>
              1
            </span>
            <span>{isArabic ? 'الخطوة 1: تخصيص ونسخ البرومبت' : 'Step 1: Configure & Copy Prompt'}</span>
          </button>

          <button
            onClick={() => setActiveStep(2)}
            className={`py-3 px-4 text-xs sm:text-sm font-bold flex items-center justify-center gap-2 border-b-2 transition-all cursor-pointer ${activeStep === 2
              ? 'border-blue-600 text-blue-600 bg-blue-50/40'
              : 'border-transparent text-slate-500 hover:text-slate-900'
              }`}
          >
            <span className={`w-5 h-5 rounded-full flex items-center justify-center text-xs ${activeStep === 2 ? 'bg-blue-600 text-white' : 'bg-slate-200 text-slate-600'
              }`}>
              2
            </span>
            <span>{isArabic ? 'الخطوة 2: لصق واستيراد الاختبار' : 'Step 2: Paste & Create Quiz'}</span>
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto flex-1 space-y-6">
          {activeStep === 1 ? (
            <div className="space-y-5 animate-fade-in">
              {/* Parameters Bar */}
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {/* Count */}
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                    {isArabic ? 'عدد الأسئلة' : 'Number of MCQs'}
                  </label>
                  <select
                    value={config.numQuestions}
                    onChange={e => setConfig({ ...config, numQuestions: Number(e.target.value) as any })}
                    className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 bg-white font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value={5}>5 {isArabic ? 'أسئلة' : 'Questions'}</option>
                    <option value={10}>10 {isArabic ? 'أسئلة' : 'Questions'}</option>
                    <option value={15}>15 {isArabic ? 'سؤالاً' : 'Questions'}</option>
                    <option value={20}>20 {isArabic ? 'سؤالاً' : 'Questions'}</option>
                  </select>
                </div>

                {/* Difficulty */}
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                    {isArabic ? 'مستوى الصعوبة' : 'Difficulty Level'}
                  </label>
                  <select
                    value={config.difficulty}
                    onChange={e => setConfig({ ...config, difficulty: e.target.value as any })}
                    className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 bg-white font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="easy">{isArabic ? 'سهل (أساسي)' : 'Easy (Foundational)'}</option>
                    <option value="medium">{isArabic ? 'متوسط (معياري)' : 'Medium (Standard)'}</option>
                    <option value="hard">{isArabic ? 'صعب (متقدم)' : 'Hard (Advanced)'}</option>
                  </select>
                </div>

                {/* Language */}
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                    {isArabic ? 'لغة الاختبار' : 'Language'}
                  </label>
                  <select
                    value={config.language}
                    onChange={e => setConfig({ ...config, language: e.target.value as any })}
                    className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 bg-white font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="ar">العربية (Arabic)</option>
                    <option value="en">English (الإنجليزية)</option>
                  </select>
                </div>

                {/* Explanations */}
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                    {isArabic ? 'تضمين الشرح والتعليل' : 'Include Explanations'}
                  </label>
                  <select
                    value={config.includeExplanations ? 'yes' : 'no'}
                    onChange={e => setConfig({ ...config, includeExplanations: e.target.value === 'yes' })}
                    className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 bg-white font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="yes">{isArabic ? 'نعم (موصى به)' : 'Yes (Recommended)'}</option>
                    <option value="no">{isArabic ? 'لا (موجز فقط)' : 'No (Concise)'}</option>
                  </select>
                </div>
              </div>

              {/* Instructions banner */}
              <div className="p-3.5 rounded-2xl bg-blue-50/70 border border-blue-200/60 flex items-start gap-3 text-xs sm:text-sm text-blue-950">
                <Sparkles className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
                <p className="m-0 leading-relaxed">
                  {isArabic ? (
                    <>
                      <strong>كيف يعمل هذا؟</strong> انسخ هذا البرومبت وألصقه في <strong>ChatGPT</strong> أو <strong>Google Gemini</strong> أو <strong>Claude</strong> مع ملف المحاضرة أو نص الدرس، وسينشئ لك الذكاء الاصطناعي ملخصاً دقيقاً واختباراً منسقاً.
                    </>
                  ) : (
                    <>
                      <strong>How it works:</strong> Copy this prompt and paste it into <strong>ChatGPT</strong>, <strong>Gemini</strong>, or <strong>Claude</strong> along with your lecture notes or PDF text. The AI will output a structured summary & quiz.
                    </>
                  )}
                </p>
              </div>

              {/* Prompt Textbox */}
              <div className="relative">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                    {isArabic ? 'نص البرومبت الذكي الجاهز للنسخ' : 'Generated Smart Prompt (Ready to Copy)'}
                  </span>
                  <button
                    onClick={handleCopy}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all shadow-sm cursor-pointer ${copied
                      ? 'bg-emerald-600 text-white'
                      : 'bg-blue-600 hover:bg-blue-700 text-white hover:scale-[1.02]'
                      }`}
                  >
                    {copied ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>{isArabic ? 'تم النسخ بنجاح!' : 'Copied to Clipboard!'}</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>{isArabic ? 'نسخ البرومبت الذكي' : 'Copy Smart Prompt'}</span>
                      </>
                    )}
                  </button>
                </div>
                <textarea
                  readOnly
                  value={promptText}
                  rows={8}
                  className="w-full p-4 rounded-2xl bg-slate-900 text-slate-100 font-mono text-xs leading-relaxed border border-slate-800 resize-none focus:outline-none selection:bg-blue-500"
                />
              </div>

              {/* Move to Step 2 CTA */}
              <div className="pt-2 flex justify-end">
                <button
                  onClick={() => setActiveStep(2)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold bg-slate-900 hover:bg-slate-800 text-white transition-all hover:scale-[1.02] cursor-pointer"
                >
                  <span>{isArabic ? 'الانتقال إلى لصق النتيجة' : 'Proceed to Paste AI Response'}</span>
                  <ArrowRight className="w-4 h-4 rtl:rotate-180" />
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4 animate-fade-in">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-800">
                    {isArabic ? 'ألصق مخرجات الذكاء الاصطناعي (JSON)' : 'Paste AI Output (JSON)'}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {isArabic
                      ? 'يقوم النظام تلقائياً باستخراج كود الـ JSON حتى لو كان محاطاً بكلام ترحيبي من الذكاء الاصطناعي.'
                      : 'Robust parser automatically extracts the JSON code block even if surrounded by conversational AI text.'}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleLoadSample}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 transition-colors cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>{isArabic ? 'تجربة نموذج اختباري' : 'Load Demo Sample'}</span>
                </button>
              </div>

              {parseError && (
                <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 flex items-start gap-3 text-rose-800 text-xs sm:text-sm animate-fade-in">
                  <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0 mt-0.5" />
                  <div className="flex-1">
                    <p className="font-bold m-0">{isArabic ? 'تنبيه في تحليل البيانات:' : 'Parsing Error:'}</p>
                    <p className="m-0 mt-0.5">{parseError}</p>
                  </div>
                </div>
              )}

              <textarea
                value={aiOutput}
                onChange={e => {
                  setAiOutput(e.target.value);
                  if (parseError) setParseError(null);
                }}
                placeholder={isArabic ? '```json\n{\n  "quiz_title": "...",\n  "lecture_summary": "...",\n  "questions": [...]\n}\n```' : 'Paste ChatGPT or Gemini response here...'}
                rows={11}
                className="w-full p-4 rounded-2xl bg-slate-50 border border-slate-200 text-slate-900 font-mono text-xs sm:text-sm leading-relaxed focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />

              <div className="flex items-center justify-between pt-2">
                <button
                  onClick={() => setActiveStep(1)}
                  className="px-4 py-2 text-xs sm:text-sm font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
                >
                  {isArabic ? '← العودة لتعديل البرومبت' : '← Back to Prompt'}
                </button>

                <button
                  onClick={handleCreateQuiz}
                  disabled={!aiOutput.trim() || isSubmitting}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-bold bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white shadow-md shadow-blue-200 transition-all hover:scale-[1.02] active:scale-[0.98] cursor-pointer"
                >
                  {isSubmitting ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>{isArabic ? 'جاري التحقق والحفظ...' : 'Saving Quiz...'}</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      <span>{isArabic ? 'حفظ وإنشاء الاختبار فوراً' : 'Save & Create Quiz'}</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
