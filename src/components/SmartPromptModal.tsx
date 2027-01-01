import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  X,
  Sparkles,
  Copy,
  Check,
  AlertCircle,
  FileText,
  CheckCircle2,
  ClipboardPaste,
  Zap,
  Key,
  ExternalLink,
  Upload,
  ChevronDown,
  ChevronUp,
  RefreshCw,
  Cpu,
  Loader2,
  Trash2
} from 'lucide-react';
import type { PromptConfig, QuestionType, Quiz, Subject } from '../types/quiz';
import { generateSmartPrompt, parseAIQuizResponse } from '../services/smartPrompt';
import {
  getAIConfig,
  saveAIConfig,
  analyzeLectureWithAI,
  testAIConnection,
  getSessionWorkingGeminiModel,
  AIAuthError,
  AIRuntimeError,
  AIProvider,
  AIAgentConfig
} from '../services/aiAgent';
import { storageService } from '../services/storage';
import {
  extractDocumentContent,
  DocumentExtractionResult,
} from '../services/pdfExtractor';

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
  // Mode selection: 1 = Bridge (copy-paste), 2 = Direct AI Agent
  const [studioMode, setStudioMode] = useState<'bridge' | 'agent'>('bridge');

  // Shared Parameters
  const [lectureTitle, setLectureTitle] = useState('');
  const [numQuestions, setNumQuestions] = useState<5 | 10 | 15 | 20>(10);
  const [questionType, setQuestionType] = useState<QuestionType>('mcq');
  const [difficulty, setDifficulty] = useState<'easy' | 'medium' | 'hard'>('medium');
  const [language, setLanguage] = useState<'ar' | 'en'>('en');
  const [keywordColor, setKeywordColor] = useState<string>('#f59e0b');

  // Mode 1: Bridge State
  const [copied, setCopied] = useState(false);
  const [showPromptPreview, setShowPromptPreview] = useState(false);
  const [aiOutput, setAiOutput] = useState('');
  const [bridgeError, setBridgeError] = useState<string | null>(null);

  // Document Extraction State (.pdf, .txt, .md)
  const [extractedDoc, setExtractedDoc] = useState<DocumentExtractionResult | null>(null);
  const [isExtractingDoc, setIsExtractingDoc] = useState(false);
  const [docExtractionError, setDocExtractionError] = useState<string | null>(null);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [includeExtractedInPrompt, setIncludeExtractedInPrompt] = useState(true);

  // Mode 2: AI Agent State
  const [aiConfig, setAiConfig] = useState<AIAgentConfig>(() => getAIConfig());
  const [isEditingKey, setIsEditingKey] = useState(!aiConfig.apiKey);
  const [tempKey, setTempKey] = useState(aiConfig.apiKey);
  const [tempProvider, setTempProvider] = useState<AIProvider>(aiConfig.provider);
  const [lectureContent, setLectureContent] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [agentError, setAgentError] = useState<string | null>(null);
  const [isTestingKey, setIsTestingKey] = useState(false);
  const [keyTestResult, setKeyTestResult] = useState<{ ok: boolean; messageAr: string; rawError?: string } | null>(null);
  const [agentRawError, setAgentRawError] = useState<string | null>(null);
  const [activeModelName, setActiveModelName] = useState<string | null>(() => getSessionWorkingGeminiModel());

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Re-generate Prompt string when config changes
  const promptConfig: PromptConfig = useMemo(() => ({
    numQuestions,
    difficulty,
    language,
    includeExplanations: true,
    keywordColor,
    questionType,
  }), [numQuestions, difficulty, language, keywordColor, questionType]);

  const targetTitle = lectureTitle.trim() || subject.title;
  const basePromptText = useMemo(() => {
    return generateSmartPrompt(promptConfig, targetTitle);
  }, [promptConfig, targetTitle]);

  const promptText = useMemo(() => {
    if (extractedDoc && includeExtractedInPrompt && extractedDoc.text) {
      const header = `\n\n=========================================\n📄 ATTACHED LECTURE CONTENT (${extractedDoc.fileName} - ${extractedDoc.numPages} pages):\n=========================================\n\n`;
      return basePromptText + header + extractedDoc.text;
    }
    return basePromptText;
  }, [basePromptText, extractedDoc, includeExtractedInPrompt]);

  // Mode 1 Live Validation
  const liveValidation = useMemo(() => {
    const trimmed = aiOutput.trim();
    if (!trimmed) return null;
    const parsed = parseAIQuizResponse(trimmed);
    if (parsed.success && parsed.data) {
      return { valid: true, count: parsed.data.questions.length, error: null };
    }
    return { valid: false, count: 0, error: parsed.error };
  }, [aiOutput]);

  // Handle Escape key to close modal
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  // Mode 1 Handlers
  const handleCopyPrompt = () => {
    navigator.clipboard.writeText(promptText);
    setCopied(true);
    setTimeout(() => setCopied(false), 3500);
  };

  const handlePasteClipboard = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        setAiOutput(text);
        setBridgeError(null);
      }
    } catch {
      const area = document.getElementById('bridge-output-textarea') as HTMLTextAreaElement;
      area?.focus();
    }
  };

  const handleLoadSample = () => {
    if (questionType === 'true_false') {
      const tfSample = language === 'ar'
        ? `\`\`\`json
{
  "quiz_title": "أسئلة صح وخطأ - ${targetTitle}",
  "lecture_summary": "ملخص شامل يغطي أهم الركائز والمفاهيم الأساسية في ${targetTitle}.",
  "questions": [
    {
      "question_type": "true_false",
      "question_text": "التصميم المعياري للأنظمة يسهل الصيانة وعزل الأعطال دون التأثير على باقي المكونات.",
      "options": ["صح", "خطأ"],
      "correct_index": 0,
      "explanation": "صحيح، لأن فصل المكونات (Modularity) يتيح تطوير واختبار كل جزء بشكل مستقل."
    },
    {
      "question_type": "true_false",
      "question_text": "إهمال الاختبارات التلقائية يزيد من موثوقية النظام عند التوسع.",
      "options": ["صح", "خطأ"],
      "correct_index": 1,
      "explanation": "خطأ، فالاختبارات التلقائية ضرورية لضمان عدم كسر الوظائف عند التعديل أو التوسع."
    }
  ]
}
\`\`\``
        : `\`\`\`json
{
  "quiz_title": "True/False Check - ${targetTitle}",
  "lecture_summary": "A concise overview of the core principles of ${targetTitle}.",
  "questions": [
    {
      "question_type": "true_false",
      "question_text": "Modular architecture improves maintainability and isolates faults across independent components.",
      "options": ["True", "False"],
      "correct_index": 0,
      "explanation": "True. Decoupling components allows independent iteration and easier fault isolation."
    },
    {
      "question_type": "true_false",
      "question_text": "Skipping automated unit and integration tests improves production reliability.",
      "options": ["True", "False"],
      "correct_index": 1,
      "explanation": "False. Automated tests catch regressions early and protect production stability."
    }
  ]
}
\`\`\``;
      setAiOutput(tfSample);
      setBridgeError(null);
      return;
    }

    const sample = language === 'ar'
      ? `\`\`\`json
{
  "quiz_title": "مقدمة في ${targetTitle}",
  "lecture_summary": "ملخص شامل يغطي أهم الركائز والمفاهيم الأساسية في ${targetTitle}، مع التركيز على المبادئ المعمارية وحلول المشاكل العملية.",
  "questions": [
    {
      "question_text": "ما هي الفائدة الأساسية من دراسة المفاهيم الأساسية في ${targetTitle}؟",
      "options": [
        "بناء فهم عميق يتيح تطبيق الحلول العملية بكفاءة وموثوقية",
        "تجنب استخدام الأدوات البرمجية الحديثة تماماً",
        "تقليل الحاجة إلى الفهم المعماري للنظام",
        "الاعتماد على الحلول الجاهزة دون مراعاة السياق"
      ],
      "correct_index": 0,
      "explanation": "الفهم التأسيسي الدقيق يمنح المهندس القدرة على اتخاذ قرارات معمارية صائبة وحل المشاكل المعقدة بكفاءة عالية."
    },
    {
      "question_text": "أي من الخيارات التالية يمثل أفضل ممارسة عند التعامل مع الأنظمة الحديثة؟",
      "options": [
        "إهمال التوثيق واختبارات الأداء التلقائية",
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
  "quiz_title": "Essentials of ${targetTitle} - Diagnostic Quiz",
  "lecture_summary": "A concise overview of the core principles of ${targetTitle}, focusing on fundamental architectures, algorithmic considerations, and production trade-offs.",
  "questions": [
    {
      "question_text": "What is the primary benefit of adopting a modular architecture in ${targetTitle}?",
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
    setBridgeError(null);
  };

  const handleSaveBridgeQuiz = () => {
    setBridgeError(null);
    const parsed = parseAIQuizResponse(aiOutput);
    if (!parsed.success || !parsed.data) {
      setBridgeError(parsed.error || (isArabic ? 'صيغة JSON غير صالحة.' : 'Invalid JSON format.'));
      return;
    }

    try {
      const finalTitle = lectureTitle.trim() || parsed.data.title;
      const saved = storageService.saveQuiz({
        subjectId: subject.id,
        title: finalTitle,
        lecture_summary: parsed.data.lecture_summary,
        questions: parsed.data.questions,
        flashcards: parsed.data.flashcards || [],
        difficulty,
        language,
        smart_prompt: promptText,
      });

      onQuizCreated(saved);
      onClose();
    } catch (err: any) {
      setBridgeError(err.message || 'Error saving quiz');
    }
  };

  // Mode 2 Handlers
  const handleTestAPIKey = async (providerToTest: AIProvider, keyToTest: string) => {
    const clean = keyToTest.replace(/[\r\n\s]+/g, '').trim();
    if (!clean) return;
    setIsTestingKey(true);
    setKeyTestResult(null);
    const res = await testAIConnection(providerToTest, clean);
    setIsTestingKey(false);
    setKeyTestResult(res);
    if (res.selectedModel) {
      setActiveModelName(res.selectedModel);
    }
    const updatedConf: AIAgentConfig = {
      provider: providerToTest,
      apiKey: clean,
      verified: res.ok,
    };
    saveAIConfig(updatedConf);
    setAiConfig(updatedConf);
    if (res.ok) {
      setIsEditingKey(false);
    }
  };

  const handleSaveAPIKey = async () => {
    const clean = tempKey.replace(/[\r\n\s]+/g, '').trim();
    if (!clean) return;
    setTempKey(clean);
    await handleTestAPIKey(tempProvider, clean);
  };

  const handleProcessDocument = async (file: File) => {
    const ext = file.name.split('.').pop()?.toLowerCase();
    if (!['pdf', 'txt', 'md'].includes(ext || '')) {
      setDocExtractionError(
        isArabic
          ? 'يرجى اختيار ملف مدعوم: PDF أو TXT أو Markdown (.pdf, .txt, .md)'
          : 'Please select a supported file: PDF, TXT, or Markdown (.pdf, .txt, .md)'
      );
      return;
    }

    setIsExtractingDoc(true);
    setDocExtractionError(null);

    try {
      const result = await extractDocumentContent(file);
      if (!result.text || !result.text.trim()) {
        throw new Error(
          isArabic
            ? 'لم يتم العثور على نصوص قابلة للاستخراج في هذا الملف (تأكد من أنه ليس مجرد صور ممسوحة ضوئياً بدون نصوص).'
            : 'No selectable text found in this file (it may be a scanned image-only PDF).'
        );
      }

      setExtractedDoc(result);

      // Auto-set title from file name if user hasn't typed one
      if (!lectureTitle.trim()) {
        const cleanName = file.name
          .replace(/\.[^/.]+$/, '')
          .replace(/[-_]+/g, ' ')
          .trim();
        setLectureTitle(cleanName);
      }

      // Populate Mode 2 lecture content
      setLectureContent(result.text);
      if (agentError) setAgentError(null);
    } catch (err: any) {
      console.error('Document extraction error:', err);
      setDocExtractionError(
        err.message || (isArabic ? 'فشل استخراج محتوى الملف' : 'Failed to extract file content')
      );
    } finally {
      setIsExtractingDoc(false);
    }
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      handleProcessDocument(file);
    }
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDraggingFile(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDraggingFile(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDraggingFile(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      handleProcessDocument(file);
    }
  };

  const handleAgentGenerate = async () => {
    setAgentError(null);
    setAgentRawError(null);
    if (!lectureContent.trim()) {
      setAgentError(isArabic ? 'يرجى لصق نص أو مذكرات المحاضرة أولاً.' : 'Please paste lecture notes or content first.');
      return;
    }
    if (!aiConfig.apiKey) {
      setIsEditingKey(true);
      setAgentError(isArabic ? 'يرجى حفظ مفتاح API أولاً.' : 'Please configure your API key first.');
      return;
    }

    setIsGenerating(true);
    try {
      const result = await analyzeLectureWithAI(
        lectureContent,
        promptConfig,
        subject.title,
        lectureTitle.trim() || undefined,
        (modelName) => setActiveModelName(modelName)
      );

      if (result.modelUsed) {
        setActiveModelName(result.modelUsed);
      }

      const saved = storageService.saveQuiz({
        subjectId: subject.id,
        title: lectureTitle.trim() || result.title,
        lecture_summary: result.lecture_summary,
        questions: result.questions,
        flashcards: result.flashcards || [],
        difficulty,
        language,
        smart_prompt: promptText,
      });

      setIsGenerating(false);
      onQuizCreated(saved);
      onClose();
    } catch (err: unknown) {
      setIsGenerating(false);
      if (err instanceof AIAuthError) {
        setAgentError(err.message);
        setAgentRawError(err.rawError);
        const unverified: AIAgentConfig = { ...aiConfig, verified: false };
        saveAIConfig(unverified);
        setAiConfig(unverified);
      } else if (err instanceof AIRuntimeError) {
        setAgentError(err.message);
        setAgentRawError(err.rawError);
      } else {
        const msg = err instanceof Error ? err.message : String(err);
        setAgentError(msg || (isArabic ? 'حدث خطأ أثناء تحليل المحاضرة.' : 'Failed to analyze lecture.'));
      }
    }
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 overflow-y-auto bg-zinc-900/40 dark:bg-zinc-950/75 backdrop-blur-xs flex items-end sm:items-center justify-center p-2 sm:p-5 lg:p-6 animate-fade-in"
    >
      <div className="relative bg-white dark:bg-[#18181b] rounded-t-2xl sm:rounded-xl max-w-3xl lg:max-w-4xl w-full max-h-[92dvh] sm:max-h-[88vh] flex flex-col border border-zinc-200/90 dark:border-zinc-800 shadow-xl overflow-hidden">
        {/* A. Header & Mode Switcher */}
        <div className="px-4 sm:px-6 py-3 sm:py-3.5 border-b border-zinc-100 dark:border-zinc-800 flex items-center justify-between bg-zinc-50/50 dark:bg-zinc-900/40 flex-shrink-0">
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
            <span
              className="w-2.5 h-2.5 rounded-full flex-shrink-0"
              style={{ backgroundColor: subject.color || '#18181b' }}
            />
            <h2 dir="auto" className="text-xs sm:text-sm font-bold text-zinc-900 dark:text-zinc-100 truncate">
              {subject.title}
            </h2>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0">
            {/* Mode Switcher Segmented Control */}
            <div className="segmented-control">
              <button
                type="button"
                onClick={() => setStudioMode('bridge')}
                className={`px-2.5 sm:px-3 py-1 text-xs cursor-pointer transition-all ${studioMode === 'bridge' ? 'segmented-pill-active' : 'segmented-pill-inactive'
                  }`}
              >
                <span>{isArabic ? '🔗 البرومبت' : '🔗 Prompt'}</span>
                <span className="hidden sm:inline">{isArabic ? ' الذكي' : ' Smart'}</span>
              </button>

              <button
                type="button"
                onClick={() => setStudioMode('agent')}
                className={`px-2.5 sm:px-3 py-1 text-xs cursor-pointer transition-all ${studioMode === 'agent' ? 'segmented-pill-active' : 'segmented-pill-inactive'
                  }`}
              >
                <span>{isArabic ? '⚡ تلقائي' : '⚡ AI Agent'}</span>
                <span className="hidden sm:inline">{isArabic ? ' (AI)' : ''}</span>
              </button>
            </div>

            <button
              onClick={onClose}
              className="p-1 rounded-md text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* B. Compact Shared Configuration Bar */}
        <div className="p-3.5 sm:p-5 bg-zinc-50/80 dark:bg-zinc-900/60 border-b border-zinc-200/80 dark:border-zinc-800 space-y-3 flex-shrink-0">
          {/* Row 1: Full-width Title Input */}
          <div>
            <input
              type="text"
              dir="auto"
              value={lectureTitle}
              onChange={e => setLectureTitle(e.target.value)}
              placeholder={isArabic ? 'عنوان المحاضرة (مثال: المحاضرة 1 - مقدمة في أنظمة التشغيل) — اختياري' : 'Lecture Title (e.g. Lecture 1 - Introduction) — optional'}
              className="w-full px-3.5 py-2 text-xs sm:text-sm rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:border-zinc-900 dark:focus:border-[#00bcff] shadow-2xs font-medium"
            />
          </div>

          {/* Row 2: Segmented Pill Selectors */}
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
            {/* Question Count */}
            <div className="flex items-center gap-2">
              <span className="text-zinc-500 dark:text-zinc-400 font-medium">
                {isArabic ? 'الأسئلة:' : 'MCQs:'}
              </span>
              <div className="segmented-control">
                {([5, 10, 15, 20] as const).map(n => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setNumQuestions(n)}
                    className={`px-2 py-0.5 text-xs font-semibold cursor-pointer transition-all ${numQuestions === n ? 'segmented-pill-active' : 'segmented-pill-inactive'
                      }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>

            {/* Difficulty */}
            <div className="flex items-center gap-2">
              <span className="text-zinc-500 dark:text-zinc-400 font-medium">
                {isArabic ? 'الصعوبة:' : 'Level:'}
              </span>
              <div className="segmented-control">
                {(['easy', 'medium', 'hard'] as const).map(lvl => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setDifficulty(lvl)}
                    className={`px-2.5 py-0.5 text-xs font-semibold cursor-pointer transition-all ${difficulty === lvl ? 'segmented-pill-active' : 'segmented-pill-inactive'
                      }`}
                  >
                    {lvl === 'easy' ? (isArabic ? 'سهل' : 'Easy') : lvl === 'medium' ? (isArabic ? 'متوسط' : 'Med') : (isArabic ? 'صعب' : 'Hard')}
                  </button>
                ))}
              </div>
            </div>

            {/* Question Type */}
            <div className="flex items-center gap-2">
              <span className="text-zinc-500 dark:text-zinc-400 font-medium">
                {isArabic ? 'النوع:' : 'Type:'}
              </span>
              <div className="segmented-control">
                {([
                  { id: 'mcq', labelAr: 'اختيارات (4)', labelEn: 'MCQ (4)' },
                  { id: 'true_false', labelAr: 'صح / خطأ (2)', labelEn: 'True / False' },
                  { id: 'mixed', labelAr: 'مختلط', labelEn: 'Mixed' },
                ] as const).map(qt => (
                  <button
                    key={qt.id}
                    type="button"
                    onClick={() => setQuestionType(qt.id)}
                    className={`px-2 py-0.5 text-xs font-semibold cursor-pointer transition-all ${questionType === qt.id ? 'segmented-pill-active' : 'segmented-pill-inactive'}`}
                  >
                    {isArabic ? qt.labelAr : qt.labelEn}
                  </button>
                ))}
              </div>
            </div>

            {/* Language */}
            <div className="flex items-center gap-2">
              <span className="text-zinc-500 dark:text-zinc-400 font-medium">
                {isArabic ? 'اللغة:' : 'Lang:'}
              </span>
              <div className="segmented-control">
                {(['ar', 'en'] as const).map(l => (
                  <button
                    key={l}
                    type="button"
                    onClick={() => setLanguage(l)}
                    className={`px-2.5 py-0.5 text-xs font-semibold cursor-pointer transition-all uppercase ${language === l ? 'segmented-pill-active' : 'segmented-pill-inactive'
                      }`}
                  >
                    {l}
                  </button>
                ))}
              </div>
            </div>

            {/* Keyword Highlight Color Picker (Bsmaja) */}
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                {isArabic ? 'لون الكلمة المميزة:' : 'Keyword Color:'}
              </span>
              <div className="flex items-center gap-1">
                {['#f59e0b', '#00bcff', '#10b981', '#ec4899', '#a855f7'].map(c => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setKeywordColor(c)}
                    className={`w-4 h-4 rounded-full cursor-pointer transition-transform ${
                      keywordColor.toLowerCase() === c ? 'scale-125 ring-2 ring-zinc-900 dark:ring-white' : ''
                    }`}
                    style={{ backgroundColor: c }}
                    title={c}
                  />
                ))}
                <input
                  type="text"
                  dir="ltr"
                  value={keywordColor}
                  onChange={e => setKeywordColor(e.target.value)}
                  className="w-16 h-6 px-1.5 rounded border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 font-mono text-[10px] text-center"
                  title={isArabic ? 'كود اللون (Hex)' : 'Hex Color Code'}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Modal Scrollable Body */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1 space-y-4">
          {/* Document Import Dropzone (.pdf, .txt, .md) */}
          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={`p-4 rounded-xl border transition-all text-start relative overflow-hidden ${
              isDraggingFile
                ? 'border-zinc-950 dark:border-zinc-100 bg-zinc-100/90 dark:bg-zinc-800/80 ring-2 ring-zinc-950/10 dark:ring-white/10'
                : extractedDoc
                ? 'border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/50'
                : 'border-dashed border-zinc-300 dark:border-zinc-700 bg-zinc-50/40 dark:bg-zinc-900/30 hover:border-zinc-400 dark:hover:border-zinc-600'
            }`}
          >
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileInputChange}
              accept=".pdf,.txt,.md"
              className="hidden"
            />

            {isExtractingDoc ? (
              <div className="py-4 text-center space-y-2">
                <Loader2 className="w-6 h-6 animate-spin mx-auto text-zinc-900 dark:text-zinc-100" />
                <p className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                  {isArabic ? 'جاري استخراج وقراءة نصوص الملف محلياً...' : 'Extracting document text client-side...'}
                </p>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  {isArabic ? 'يتم استخراج جميع الصفحات داخل متصفحك مباشرة عبر pdf.js' : 'Extracted across all pages completely in-browser via pdf.js'}
                </p>
              </div>
            ) : extractedDoc ? (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 flex items-center justify-center text-xs font-bold shrink-0">
                    {extractedDoc.fileType.toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p dir="auto" className="text-xs sm:text-sm font-bold text-zinc-900 dark:text-zinc-100 truncate">
                        {extractedDoc.fileName}
                      </p>
                      <span className="text-[10px] px-1.5 py-0.5 rounded font-medium bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200/60 dark:border-emerald-800/60 shrink-0">
                        {isArabic ? '✓ جاهز' : '✓ Ready'}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                      <span>📄 {extractedDoc.numPages} {isArabic ? (extractedDoc.numPages === 1 ? 'صفحة' : 'صفحات') : (extractedDoc.numPages === 1 ? 'page' : 'pages')}</span>
                      <span>•</span>
                      <span className="font-mono">{extractedDoc.characterCount.toLocaleString()} {isArabic ? 'حرف' : 'chars'}</span>
                      {studioMode === 'bridge' && (
                        <>
                          <span>•</span>
                          <label className="inline-flex items-center gap-1.5 cursor-pointer text-zinc-700 dark:text-zinc-300 font-medium">
                            <input
                              type="checkbox"
                              checked={includeExtractedInPrompt}
                              onChange={e => setIncludeExtractedInPrompt(e.target.checked)}
                              className="rounded border-zinc-300 text-zinc-900 focus:ring-0 cursor-pointer w-3.5 h-3.5"
                            />
                            <span>{isArabic ? 'تضمين المحتوى في البرومبت المنسوخ' : 'Include text in copied prompt'}</span>
                          </label>
                        </>
                      )}
                      {studioMode === 'agent' && (
                        <>
                          <span>•</span>
                          <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                            {isArabic ? 'تمت تعبئة النص في حقل المحتوى أدناه' : 'Populated in content box below'}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="btn-tactile-secondary px-2.5 py-1 text-xs font-semibold rounded-lg cursor-pointer"
                  >
                    {isArabic ? 'تغيير الملف' : 'Change File'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setExtractedDoc(null);
                      setLectureContent('');
                    }}
                    className="p-1.5 rounded-lg text-zinc-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors cursor-pointer"
                    title={isArabic ? 'إزالة الملف' : 'Remove file'}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ) : (
              <div
                onClick={() => fileInputRef.current?.click()}
                className="py-3 text-center cursor-pointer group"
              >
                <Upload className="w-6 h-6 text-zinc-400 dark:text-zinc-500 mx-auto group-hover:text-zinc-900 dark:group-hover:text-zinc-100 transition-colors" />
                <p className="text-xs sm:text-sm font-semibold text-zinc-800 dark:text-zinc-200 mt-1.5">
                  {isArabic
                    ? 'اسحب وأفلت ملف المحاضرة (PDF, TXT, MD) هنا أو اضغط للاختيار'
                    : 'Drop lecture file here (PDF, TXT, MD) or click to browse'}
                </p>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                  {isArabic
                    ? 'يتم استخراج جميع النصوص والصفحات فورياً في المتصفح وتعبئة البرومبت والاختبار تلقائياً'
                    : 'Extracts full text across all pages client-side and auto-populates the prompt'}
                </p>
              </div>
            )}

            {docExtractionError && (
              <div className="mt-3 p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/60 text-rose-800 dark:text-rose-300 text-xs flex items-center gap-2 animate-fade-in">
                <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                <span>{docExtractionError}</span>
              </div>
            )}
          </div>

          {studioMode === 'bridge' ? (
            /* ==================================================== */
            /* C. MODE 1 VIEW: Smart Prompt Bridge (NO Black Box!)   */
            /* ==================================================== */
            <div className="space-y-4 animate-fade-in">
              {/* Step 1 Card: 1-Click Copy Action */}
              <div className="p-4 sm:p-5 rounded-xl bg-white dark:bg-zinc-900/60 border border-zinc-200/90 dark:border-zinc-800 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <span className="w-6 h-6 rounded-md bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-bold flex items-center justify-center flex-shrink-0 mt-0.5">
                    1
                  </span>
                  <div>
                    <h3 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                      {isArabic ? 'انسخ البرومبت الذكي وأرسله لـ Gemini' : 'Copy Smart Prompt for ChatGPT / Gemini'}
                    </h3>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="text-xs text-zinc-500 dark:text-zinc-400">
                        {isArabic ? 'مجهز لطلب ملخص شامل وعدد الأسئلة المحدد بدقة' : 'Formatted for structured summary + clean JSON MCQs'}
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowPromptPreview(!showPromptPreview)}
                        className="text-[11px] font-semibold text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200 underline flex items-center gap-0.5 cursor-pointer"
                      >
                        <span>{showPromptPreview ? (isArabic ? 'إخفاء النص' : 'Hide') : (isArabic ? 'معاينة النص' : 'Preview')}</span>
                        {showPromptPreview ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                      </button>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleCopyPrompt}
                  className="btn-tactile-primary px-4 py-2.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 shrink-0 cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? (isArabic ? 'تم النسخ!' : 'Copied!') : (isArabic ? '📋 نسخ البرومبت الذكي' : '📋 Copy Smart Prompt')}</span>
                </button>
              </div>

              {/* Toast confirmation */}
              {copied && (
                <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 text-emerald-800 dark:text-emerald-300 text-xs flex items-center gap-2 animate-fade-in">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 flex-shrink-0" />
                  <span>
                    {isArabic
                      ? '✓ تم النسخ بنجاح! الصق هذا البرومبت في محادثة Google Gemini أو ChatGPT مع ملف المحاضرة.'
                      : '✓ Copied! Paste this prompt into Gemini or ChatGPT alongside your lecture text.'}
                  </span>
                </div>
              )}

              {/* Optional Collapsible Prompt Preview */}
              {showPromptPreview && (
                <div dir="ltr" className="p-3.5 rounded-lg bg-zinc-900 dark:bg-zinc-950 text-zinc-200 dark:text-zinc-300 font-mono text-xs leading-relaxed min-h-[140px] max-h-60 sm:max-h-72 overflow-y-auto animate-fade-in border border-zinc-800 text-left">
                  <pre dir="ltr" className="whitespace-pre-wrap font-mono">{promptText}</pre>
                </div>
              )}

              {/* Step 2 Card: Dropzone with Instant Auto-Validation */}
              <div className="p-4 sm:p-5 rounded-xl bg-white dark:bg-zinc-900/60 border border-zinc-200/90 dark:border-zinc-800 shadow-2xs space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <span className="w-6 h-6 rounded-md bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 text-xs font-bold flex items-center justify-center flex-shrink-0">
                      2
                    </span>
                    <h3 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                      {isArabic ? 'ألصق رد الذكاء الاصطناعي (JSON)' : 'Paste AI Output (JSON)'}
                    </h3>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handlePasteClipboard}
                      className="btn-tactile-secondary px-2.5 py-1 rounded-md text-xs font-semibold flex items-center gap-1 cursor-pointer"
                      title="Paste from clipboard"
                    >
                      <ClipboardPaste className="w-3.5 h-3.5 text-zinc-600 dark:text-zinc-400" />
                      <span>{isArabic ? '📋 لصق سريع من الحافظة' : '📋 Paste from Clipboard'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleLoadSample}
                      className="btn-tactile-secondary px-2.5 py-1 rounded-md text-xs font-semibold flex items-center gap-1 cursor-pointer text-zinc-600 dark:text-zinc-400"
                    >
                      <FileText className="w-3 h-3 text-zinc-400" />
                      <span>{isArabic ? 'تجربة نموذج' : 'Demo Sample'}</span>
                    </button>
                  </div>
                </div>

                <textarea
                  id="bridge-output-textarea"
                  dir="ltr"
                  value={aiOutput}
                  onChange={e => {
                    setAiOutput(e.target.value);
                    if (bridgeError) setBridgeError(null);
                  }}
                  rows={8}
                  placeholder={
                    isArabic
                      ? 'ألصق رد الذكاء الاصطناعي كاملاً هنا (يقوم النظام تلقائياً باستخراج كود الـ JSON والتحقق منه فورياً)...'
                      : 'Paste raw Gemini or ChatGPT response here (JSON block is automatically extracted and validated)...'
                  }
                  className="w-full min-h-[200px] lg:min-h-[250px] p-3.5 sm:p-4 rounded-lg bg-zinc-50 dark:bg-zinc-900/90 border border-zinc-200/90 dark:border-zinc-700 text-xs sm:text-sm font-mono text-zinc-800 dark:text-zinc-200 leading-relaxed focus:bg-white dark:focus:bg-zinc-900 focus:outline-none focus:border-zinc-900 dark:focus:border-zinc-500 shadow-2xs"
                />

                {/* Instant Validation Feedback Bar */}
                {liveValidation && (
                  <div
                    className={`p-3 rounded-lg text-xs flex items-center gap-2 ${liveValidation.valid
                      ? 'bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 text-emerald-800 dark:text-emerald-300'
                      : 'bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/60 text-rose-800 dark:text-rose-300'
                      }`}
                  >
                    {liveValidation.valid ? (
                      <>
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 flex-shrink-0" />
                        <span className="font-medium">
                          {isArabic
                            ? `✓ جاهز للحفظ: تم استخراج الملخص بنجاح مع ${liveValidation.count} أسئلة تفاعلية.`
                            : `✓ Ready to save: Extracted summary and ${liveValidation.count} interactive MCQs.`}
                        </span>
                      </>
                    ) : (
                      <>
                        <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 flex-shrink-0" />
                        <span>{liveValidation.error || (isArabic ? 'صيغة غير صالحة' : 'Invalid JSON structure')}</span>
                      </>
                    )}
                  </div>
                )}

                {bridgeError && (
                  <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/60 text-rose-800 dark:text-rose-300 text-xs flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 flex-shrink-0" />
                    <span>{bridgeError}</span>
                  </div>
                )}
              </div>
            </div>
          ) : (
            /* ==================================================== */
            /* D. MODE 2 VIEW: Direct Free AI Agent                 */
            /* ==================================================== */
            <div className="space-y-4 animate-fade-in">
              {/* API Key Strip */}
              <div className="p-4 rounded-xl bg-white dark:bg-zinc-900/60 border border-zinc-200/90 dark:border-zinc-800 shadow-2xs space-y-2.5">
                {!isEditingKey && aiConfig.apiKey ? (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2 text-xs">
                        <span
                          className={`w-2 h-2 rounded-full ${
                            aiConfig.verified ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'
                          }`}
                        />
                        <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                          {aiConfig.verified
                            ? aiConfig.provider === 'gemini'
                              ? (isArabic ? 'متصل بـ Google Gemini (المفتاح شغال)' : 'Connected to Google Gemini (Verified)')
                              : (isArabic ? 'متصل بـ Groq Llama 3.3 70B (المفتاح شغال)' : 'Connected to Groq (Verified)')
                            : (isArabic ? 'مفتاح محفوظ — اضغط «اختبار الاتصال» للتحقق' : 'Key saved — click Test Connection')}
                        </span>
                        {activeModelName && (
                          <span
                            dir="ltr"
                            className="text-[11px] font-mono px-2 py-0.5 rounded bg-[#00bcff]/10 text-[#00bcff] border border-[#00bcff]/20"
                          >
                            {isArabic ? `النموذج المستخدم: ${activeModelName}` : `Model: ${activeModelName}`}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={isTestingKey}
                          onClick={() => handleTestAPIKey(aiConfig.provider, aiConfig.apiKey)}
                          className="btn-tactile-secondary px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer disabled:opacity-50"
                        >
                          {isTestingKey
                            ? (isArabic ? 'جارٍ الاختبار...' : 'Testing...')
                            : (isArabic ? 'اختبار الاتصال' : 'Test Connection')}
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setTempKey(aiConfig.apiKey);
                            setTempProvider(aiConfig.provider);
                            setKeyTestResult(null);
                            setIsEditingKey(true);
                          }}
                          className="text-xs font-semibold text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200 underline cursor-pointer"
                        >
                          {isArabic ? 'تغيير المفتاح' : 'Change Key'}
                        </button>
                      </div>
                    </div>

                    {keyTestResult && (
                      <div
                        className={`p-2.5 rounded-lg text-xs border ${
                          keyTestResult.ok
                            ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/60 text-emerald-700 dark:text-emerald-300'
                            : 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800/60 text-rose-700 dark:text-rose-300'
                        }`}
                      >
                        <p className="font-semibold">{keyTestResult.messageAr}</p>
                        {keyTestResult.rawError && (
                          <details className="mt-1 text-[11px] opacity-80">
                            <summary className="cursor-pointer">{isArabic ? 'تفاصيل الخطأ' : 'Error details'}</summary>
                            <pre dir="ltr" className="mt-1 whitespace-pre-wrap font-mono text-[10px]">{keyTestResult.rawError}</pre>
                          </details>
                        )}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-zinc-900 dark:text-zinc-100 flex items-center gap-1.5">
                        <Key className="w-3.5 h-3.5 text-zinc-500 dark:text-zinc-400" />
                        <span>{isArabic ? 'إعداد مفتاح API المجاني' : 'Configure Free API Key'}</span>
                      </span>

                      <div className="segmented-control">
                        <button
                          type="button"
                          onClick={() => setTempProvider('gemini')}
                          className={`px-2.5 py-0.5 text-xs font-semibold cursor-pointer ${tempProvider === 'gemini' ? 'segmented-pill-active' : 'segmented-pill-inactive'
                            }`}
                        >
                          Gemini Free
                        </button>
                        <button
                          type="button"
                          onClick={() => setTempProvider('groq')}
                          className={`px-2.5 py-0.5 text-xs font-semibold cursor-pointer ${tempProvider === 'groq' ? 'segmented-pill-active' : 'segmented-pill-inactive'
                            }`}
                        >
                          Groq Free
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <input
                        type="password"
                        dir="ltr"
                        value={tempKey}
                        onChange={e => {
                          setTempKey(e.target.value);
                          setKeyTestResult(null);
                        }}
                        placeholder={
                          tempProvider === 'gemini'
                            ? (isArabic ? 'ألصق Gemini Auth Key هنا (AQ... أو AIza...)' : 'Paste Gemini Key here (AQ... or AIza...)')
                            : (isArabic ? 'ألصق Groq API Key هنا (gsk_...)' : 'Paste Groq API Key here (gsk_...)')
                        }
                        className="flex-1 px-3 py-1.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 font-mono text-zinc-900 dark:text-zinc-100 focus:outline-none focus:bg-white dark:focus:bg-zinc-900 focus:border-zinc-900 dark:focus:border-[#00bcff]"
                      />

                      <button
                        type="button"
                        onClick={handleSaveAPIKey}
                        disabled={!tempKey.trim() || isTestingKey}
                        className="btn-tactile-primary px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-40"
                      >
                        {isTestingKey
                          ? (isArabic ? 'جارٍ الاختبار...' : 'Testing...')
                          : (isArabic ? 'حفظ واختبار' : 'Save & Test')}
                      </button>
                    </div>

                    {keyTestResult && (
                      <div
                        className={`p-2.5 rounded-lg text-xs border ${
                          keyTestResult.ok
                            ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/60 text-emerald-700 dark:text-emerald-300'
                            : 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800/60 text-rose-700 dark:text-rose-300'
                        }`}
                      >
                        <p className="font-semibold">{keyTestResult.messageAr}</p>
                        {keyTestResult.rawError && (
                          <details className="mt-1 text-[11px] opacity-80">
                            <summary className="cursor-pointer">{isArabic ? 'تفاصيل الخطأ' : 'Error details'}</summary>
                            <pre dir="ltr" className="mt-1 whitespace-pre-wrap font-mono text-[10px]">{keyTestResult.rawError}</pre>
                          </details>
                        )}
                      </div>
                    )}

                    <div className="text-[11px] text-zinc-500 dark:text-zinc-400 flex items-center justify-between">
                      <span>
                        {isArabic
                          ? 'يُحفظ المفتاح بأمان داخل متصفحك (LocalStorage) ولا يُرسل لأي سيرفر وسيط.'
                          : 'Your API key is stored locally in your browser and used directly with the provider.'}
                      </span>
                      <a
                        href={tempProvider === 'gemini' ? 'https://aistudio.google.com/app/apikey' : 'https://console.groq.com/keys'}
                        target="_blank"
                        rel="noreferrer"
                        className="text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-zinc-100 font-semibold inline-flex items-center gap-1 underline shrink-0 ms-2"
                      >
                        <span>{isArabic ? 'احصل على مفتاح مجاني' : 'Get Free Key'}</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </div>
                )}
              </div>

              {/* Lecture Content Input Box */}
              <div className="p-4 sm:p-5 rounded-xl bg-white dark:bg-zinc-900/60 border border-zinc-200/90 dark:border-zinc-800 shadow-2xs space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                      {isArabic ? 'نص المحاضرة أو الملاحظات' : 'Lecture Content or Slides Text'}
                    </h3>
                    {lectureContent.trim().length > 0 && (
                      <span className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400">
                        ({lectureContent.trim().length.toLocaleString()} {isArabic ? 'حرف' : 'chars'})
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="btn-tactile-secondary px-2.5 py-1 rounded-md text-xs font-semibold flex items-center gap-1 cursor-pointer text-zinc-700 dark:text-zinc-300"
                    >
                      <Upload className="w-3.5 h-3.5 text-zinc-500 dark:text-zinc-400" />
                      <span>{isArabic ? 'رفع ملف (PDF, TXT, MD)' : 'Upload (PDF, TXT, MD)'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          const text = await navigator.clipboard.readText();
                          if (text) setLectureContent(text);
                        } catch { }
                      }}
                      className="btn-tactile-secondary px-2.5 py-1 rounded-md text-xs font-semibold flex items-center gap-1 cursor-pointer text-zinc-700 dark:text-zinc-300"
                    >
                      <ClipboardPaste className="w-3.5 h-3.5 text-zinc-500 dark:text-zinc-400" />
                      <span>{isArabic ? '📋 لصق النص' : 'Paste Text'}</span>
                    </button>
                  </div>
                </div>

                <textarea
                  dir="auto"
                  value={lectureContent}
                  onChange={e => {
                    setLectureContent(e.target.value);
                    if (agentError) setAgentError(null);
                  }}
                  rows={8}
                  placeholder={
                    isArabic
                      ? 'ألصق شرح المحاضرة، محتوى السلايدز، أو ملخص نقاشك هنا ليقوم الـ Agent بتحليله وبناء الاختبار فوراً...'
                      : 'Paste lecture slides text, transcript, or study notes here for 1-click AI synthesis...'
                  }
                  className="w-full min-h-[200px] lg:min-h-[260px] p-3.5 sm:p-4 rounded-lg bg-zinc-50 dark:bg-zinc-900/90 border border-zinc-200/90 dark:border-zinc-700 text-xs sm:text-sm text-zinc-900 dark:text-zinc-100 leading-relaxed focus:bg-white dark:focus:bg-zinc-900 focus:outline-none focus:border-zinc-900 dark:focus:border-zinc-500 shadow-2xs font-normal"
                />

                {agentError && (
                  <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/60 text-rose-800 dark:text-rose-300 text-xs space-y-1">
                    <div className="flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 flex-shrink-0" />
                      <span className="font-semibold">{agentError}</span>
                    </div>
                    {agentRawError && (
                      <details className="ps-6 text-[11px] opacity-80">
                        <summary className="cursor-pointer">{isArabic ? 'تفاصيل الخطأ للمراجعة' : 'Error details'}</summary>
                        <pre dir="ltr" className="mt-1 whitespace-pre-wrap font-mono text-[10px]">{agentRawError}</pre>
                      </details>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer Actions */}
        <div className="px-5 sm:px-6 py-3.5 border-t border-zinc-100 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-900/40 flex items-center justify-between flex-shrink-0">
          <button
            onClick={onClose}
            className="btn-tactile-secondary px-3 py-1.5 text-xs font-semibold rounded-lg cursor-pointer"
          >
            {isArabic ? 'إلغاء' : 'Cancel'}
          </button>

          {studioMode === 'bridge' ? (
            <button
              onClick={handleSaveBridgeQuiz}
              disabled={!liveValidation?.valid}
              className="btn-tactile-primary px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
            >
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              <span>{isArabic ? 'حفظ وبدء الاختبار فوراً' : 'Save & Start Quiz'}</span>
            </button>
          ) : (
            <button
              onClick={handleAgentGenerate}
              disabled={isGenerating || !lectureContent.trim()}
              className="btn-tactile-primary px-5 py-2 rounded-lg text-xs sm:text-sm font-semibold flex items-center gap-2 cursor-pointer disabled:opacity-40"
            >
              {isGenerating ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin text-zinc-300" />
                  <span>{isArabic ? 'جاري تحليل المحاضرة وبناء الأسئلة...' : 'Synthesizing with AI Agent...'}</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 text-amber-300" />
                  <span>{isArabic ? '✨ تحليل المحاضرة وإنشاء الاختبار فوراً' : '✨ Generate Quiz with AI'}</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
