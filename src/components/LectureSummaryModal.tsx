import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  X,
  BookOpen,
  Copy,
  Check,
  Play,
  Edit3,
  Save,
  Plus,
  Trash2,
  Image as ImageIcon,
  UploadCloud,
  Flame,
  Lightbulb,
  Maximize2,
  Sparkles,
  Paperclip,
  Code2
} from 'lucide-react';
import type { Quiz, LectureNoteItem, LectureAttachment, LectureNoteTag } from '../types/quiz';
import { storageService } from '../services/storage';
import { compressImage, extractImageFile } from '../services/imageCompression';
import { uploadLectureAttachment, deleteLectureAttachmentFromStorage, isSupabaseConfigured } from '../services/supabaseClient';
import { authService } from '../services/authService';
import { SmartCodeModal } from './SmartCodeModal';

interface LectureSummaryModalProps {
  quiz: Quiz | null;
  isOpen: boolean;
  onClose: () => void;
  onStartQuiz: (quiz: Quiz) => void;
  onUpdateQuiz?: (quiz: Quiz) => void;
  isArabic: boolean;
}

// Inline parser that protects English terms, acronyms, and parentheses in RTL
function renderInlineContent(text: string): React.ReactNode {
  const regex = /(\*\*[^*]+\*\*|`[^`]+`|\([A-Za-z0-9\s,\-_/]+\)|[A-Za-z]{2,}(?:\s+[A-Za-z0-9\-_/]+)*(?:\s*\([A-Za-z0-9\s,\-_/]+\))?)/g;
  const parts = text.split(regex);

  return parts.map((part, idx) => {
    if (!part) return null;

    // Bold text: **...**
    if (part.startsWith('**') && part.endsWith('**')) {
      const inner = part.slice(2, -2);
      return (
        <strong
          key={idx}
          className="font-semibold text-zinc-950 dark:text-zinc-100 bg-zinc-100 dark:bg-zinc-800 px-1.5 py-0.5 rounded border border-zinc-200/60 dark:border-zinc-700 mx-0.5 inline-flex items-center gap-1"
        >
          {renderInlineContent(inner)}
        </strong>
      );
    }

    // Inline Code: `...`
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code
          key={idx}
          dir="ltr"
          className="inline-block font-mono text-xs bg-white dark:bg-zinc-900 px-1.5 py-0.5 rounded border border-zinc-200 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 mx-0.5"
        >
          {part.slice(1, -1)}
        </code>
      );
    }

    // Parenthetical acronyms or technical English terms: (PCB), (FCFS)
    const isEnglishWithParen = /^\([A-Za-z0-9\s,\-_/]+\)$/.test(part) || /^[A-Za-z]{2,}/.test(part);
    if (isEnglishWithParen) {
      return (
        <span
          key={idx}
          dir="ltr"
          className="inline-block font-mono text-xs bg-white dark:bg-zinc-900 px-1.5 py-0.5 rounded border border-zinc-200 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 mx-0.5 align-baseline"
        >
          {part}
        </span>
      );
    }

    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function renderStructuredMarkdown(content: string): React.ReactNode {
  const lines = content.split('\n');
  const elements: React.ReactNode[] = [];
  let inCodeBlock = false;
  let codeBuffer: string[] = [];
  let codeBlockKey = 0;

  lines.forEach((rawLine, i) => {
    const line = rawLine.trim();

    // Code block toggle (```)
    if (line.startsWith('```')) {
      if (inCodeBlock) {
        elements.push(
          <pre
            key={`code-${codeBlockKey++}`}
            dir="ltr"
            className="my-3 p-3.5 rounded-lg bg-zinc-900 dark:bg-zinc-950 text-zinc-100 text-xs font-mono overflow-x-auto leading-relaxed border border-zinc-800"
          >
            <code>{codeBuffer.join('\n')}</code>
          </pre>
        );
        codeBuffer = [];
        inCodeBlock = false;
      } else {
        inCodeBlock = true;
      }
      return;
    }

    if (inCodeBlock) {
      codeBuffer.push(rawLine);
      return;
    }

    if (!line) return;

    // Blockquote / Callout (> ...)
    if (line.startsWith('>')) {
      const quoteText = line.replace(/^>\s*/, '');
      elements.push(
        <div
          key={i}
          className="my-3 p-3.5 rounded-lg bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200/90 dark:border-zinc-800 text-xs sm:text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed text-start flex items-start gap-2.5 shadow-2xs"
        >
          <span className="text-sm select-none flex-shrink-0 mt-0.5">💡</span>
          <div className="flex-1">
            {renderInlineContent(quoteText)}
          </div>
        </div>
      );
      return;
    }

    // ### Heading 3
    if (line.startsWith('### ')) {
      elements.push(
        <h3
          key={i}
          className="text-sm sm:text-base font-bold text-zinc-800 dark:text-zinc-200 mt-5 mb-2 pb-1 text-start flex items-center gap-2"
        >
          <span className="w-1.5 h-1.5 rounded-full bg-zinc-600 dark:bg-zinc-400 inline-block flex-shrink-0" />
          <span>{renderInlineContent(line.replace(/^###\s+/, ''))}</span>
        </h3>
      );
      return;
    }

    // ## Heading 2
    if (line.startsWith('## ') || line.startsWith('# ')) {
      const title = line.replace(/^#+\s+/, '');
      elements.push(
        <h2
          key={i}
          className="text-base sm:text-lg font-bold text-zinc-950 dark:text-zinc-100 mt-6 mb-3 pb-2 border-b border-zinc-200/80 dark:border-zinc-800 text-start flex items-center gap-2.5"
        >
          <span className="w-1 h-4 rounded-full bg-zinc-900 dark:bg-zinc-100 inline-block flex-shrink-0" />
          <span>{renderInlineContent(title)}</span>
        </h2>
      );
      return;
    }

    // Bullet item (- or *)
    if (line.startsWith('- ') || line.startsWith('* ')) {
      const itemText = line.replace(/^[-*]\s+/, '');
      elements.push(
        <div
          key={i}
          className="py-2 px-3.5 my-1.5 rounded-lg bg-white dark:bg-zinc-900/50 hover:bg-zinc-50/70 dark:hover:bg-zinc-900/80 border border-zinc-200/70 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700 transition-colors text-xs sm:text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed text-start flex items-start gap-2.5 shadow-2xs"
        >
          <span className="w-1.5 h-1.5 rounded-full bg-zinc-400 dark:bg-zinc-500 mt-2 flex-shrink-0" />
          <div className="flex-1">
            {renderInlineContent(itemText)}
          </div>
        </div>
      );
      return;
    }

    // Numbered item (1. 2. etc)
    const numMatch = line.match(/^(\d+)\.\s+(.*)/);
    if (numMatch) {
      elements.push(
        <div
          key={i}
          className="py-2 px-3.5 my-1.5 rounded-lg bg-white dark:bg-zinc-900/50 hover:bg-zinc-50/70 dark:hover:bg-zinc-900/80 border border-zinc-200/70 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700 transition-colors text-xs sm:text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed text-start flex items-start gap-2.5 shadow-2xs"
        >
          <span className="font-mono text-[11px] font-bold text-zinc-600 dark:text-zinc-300 bg-zinc-100 dark:bg-zinc-800 px-1.5 py-0.5 rounded border border-zinc-200/80 dark:border-zinc-700 mt-0.5 flex-shrink-0">
            {numMatch[1]}
          </span>
          <div className="flex-1">
            {renderInlineContent(numMatch[2])}
          </div>
        </div>
      );
      return;
    }

    // Regular paragraph
    elements.push(
      <p key={i} className="text-xs sm:text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed my-2 text-start">
        {renderInlineContent(line)}
      </p>
    );
  });

  // Flush any open code block
  if (inCodeBlock && codeBuffer.length > 0) {
    elements.push(
      <pre
        key={`code-${codeBlockKey}`}
        dir="ltr"
        className="my-3 p-3.5 rounded-lg bg-zinc-900 text-zinc-100 text-xs font-mono overflow-x-auto leading-relaxed border border-zinc-800"
      >
        <code>{codeBuffer.join('\n')}</code>
      </pre>
    );
  }

  return elements;
}

export const LectureSummaryModal: React.FC<LectureSummaryModalProps> = ({
  quiz: initialQuiz,
  isOpen,
  onClose,
  onStartQuiz,
  onUpdateQuiz,
  isArabic: appIsArabic,
}) => {
  const [activeTab, setActiveTab] = useState<'summary' | 'notes' | 'attachments'>('summary');
  const [currentQuiz, setCurrentQuiz] = useState<Quiz | null>(initialQuiz);
  const [copied, setCopied] = useState(false);
  const [showSmartCode, setShowSmartCode] = useState(false);

  // Summary Edit state
  const [isEditingSummary, setIsEditingSummary] = useState(false);
  const [editedSummary, setEditedSummary] = useState(initialQuiz?.lecture_summary || '');

  // Custom Note Input state
  const [noteText, setNoteText] = useState('');
  const [noteTag, setNoteTag] = useState<LectureNoteTag>('important');

  // Attachments & Compression state
  const [isCompressing, setIsCompressing] = useState(false);
  const [uploadCaption, setUploadCaption] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [lastCompressedNotice, setLastCompressedNotice] = useState<string | null>(null);
  const [lightboxImage, setLightboxImage] = useState<LectureAttachment | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Sync when initialQuiz prop updates
  useEffect(() => {
    setCurrentQuiz(initialQuiz);
    if (initialQuiz) {
      setEditedSummary(initialQuiz.lecture_summary || '');
    }
  }, [initialQuiz]);

  // 1. Process & Compress Image File (Hook defined unconditionally)
  const handleProcessImageFile = useCallback(async (file: File, caption?: string) => {
    if (!currentQuiz) return;
    setIsCompressing(true);
    try {
      const result = await compressImage(file, 1200, 0.78);
      let finalDataUrl = result.dataUrl;

      // Cloud storage upload if authenticated & Supabase configured
      const user = authService.getCachedUser();
      if (user?.id && isSupabaseConfigured()) {
        try {
          const cloudUrl = await uploadLectureAttachment(
            user.id,
            currentQuiz.id,
            file.name,
            result.blob
          );
          if (cloudUrl) {
            finalDataUrl = cloudUrl;
          }
        } catch (uploadErr) {
          console.warn('Fallback to local WebP after upload failure:', uploadErr);
        }
      }

      const updated = storageService.addLectureAttachment(currentQuiz.id, {
        dataUrl: finalDataUrl,
        caption: (caption || uploadCaption).trim() || file.name.replace(/\.[^/.]+$/, ''),
      });

      if (updated) {
        setCurrentQuiz(updated);
        setUploadCaption('');
        const isCloud = finalDataUrl.startsWith('http');
        setLastCompressedNotice(
          appIsArabic
            ? `تم ${isCloud ? 'رفع وتخزين' : 'ضغط وحفظ'} الصورة بنجاح (${result.sizeKb} KB - ${isCloud ? 'Cloud Storage' : 'Canvas WebP'})`
            : `Image ${isCloud ? 'uploaded to Cloud Storage' : 'compressed & saved'} (${result.sizeKb} KB)`
        );
        setTimeout(() => setLastCompressedNotice(null), 3500);
        onUpdateQuiz?.(updated);
      }
    } catch (err) {
      console.error('Failed to compress/save image:', err);
      alert(appIsArabic ? 'تعذر ضغط أو حفظ الصورة' : 'Failed to compress or save image');
    } finally {
      setIsCompressing(false);
    }
  }, [currentQuiz, uploadCaption, appIsArabic, onUpdateQuiz]);

  // 2. Global Paste Listener for Screenshots (Ctrl+V anywhere in modal - Hook defined unconditionally)
  useEffect(() => {
    if (!isOpen || !currentQuiz) return;

    const handlePaste = (e: ClipboardEvent) => {
      // Don't intercept paste if typing inside textarea/input
      const target = e.target as HTMLElement | null;
      const isInput = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA');

      const file = extractImageFile(e.clipboardData);
      if (file) {
        if (!isInput || activeTab === 'attachments') {
          e.preventDefault();
          setActiveTab('attachments');
          handleProcessImageFile(file);
        }
      }
    };

    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [isOpen, currentQuiz, activeTab, handleProcessImageFile]);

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

  // ALL HOOKS FINISHED: Early return if modal is closed or quiz is null
  if (!isOpen || !currentQuiz) return null;
  const quiz = currentQuiz;

  const quizIsArabic = quiz.language === 'ar';
  const notesCount = quiz.custom_notes?.length || 0;
  const attachmentsCount = quiz.attachments?.length || 0;

  const handleCopySummary = () => {
    navigator.clipboard.writeText(quiz.lecture_summary);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Save Edited Summary
  const handleSaveSummary = () => {
    const updated = storageService.updateLectureSummary(quiz.id, editedSummary);
    if (updated) {
      setCurrentQuiz(updated);
      setIsEditingSummary(false);
      onUpdateQuiz?.(updated);
    }
  };

  // Add Custom Note
  const handleAddNote = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!noteText.trim()) return;

    const updated = storageService.addLectureNote(quiz.id, {
      tag: noteTag,
      text: noteText.trim(),
    });

    if (updated) {
      setCurrentQuiz(updated);
      setNoteText('');
      onUpdateQuiz?.(updated);
    }
  };

  const handleDeleteNote = (noteId: string) => {
    const updated = storageService.deleteLectureNote(quiz.id, noteId);
    if (updated) {
      setCurrentQuiz(updated);
      onUpdateQuiz?.(updated);
    }
  };

  const handleDeleteAttachment = async (attachment: LectureAttachment) => {
    if (attachment.dataUrl && !attachment.dataUrl.startsWith('data:')) {
      deleteLectureAttachmentFromStorage(attachment.dataUrl).catch(console.warn);
    }
    const updated = storageService.deleteLectureAttachment(quiz.id, attachment.id);
    if (updated) {
      setCurrentQuiz(updated);
      if (lightboxImage?.id === attachment.id) {
        setLightboxImage(null);
      }
      onUpdateQuiz?.(updated);
    }
  };

  // File Input Change
  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      handleProcessImageFile(file);
    }
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  // Drag and Drop
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = extractImageFile(e.dataTransfer);
    if (file) {
      setActiveTab('attachments');
      handleProcessImageFile(file);
    }
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className="fixed inset-0 z-50 overflow-y-auto bg-zinc-900/40 dark:bg-zinc-950/75 backdrop-blur-xs flex items-end sm:items-center justify-center p-2 sm:p-4 animate-fade-in"
    >
      <div className="relative bg-white dark:bg-[#18181b] rounded-t-2xl sm:rounded-xl max-w-3xl lg:max-w-4xl w-full max-h-[90dvh] sm:max-h-[90vh] flex flex-col border border-zinc-200/90 dark:border-zinc-800 shadow-xl overflow-hidden">
        {/* Top Header Bar */}
        <div
          dir={appIsArabic ? 'rtl' : 'ltr'}
          className="px-3.5 sm:px-5 py-2.5 sm:py-3.5 border-b border-zinc-200/80 dark:border-zinc-800 flex items-center justify-between bg-zinc-50/60 dark:bg-zinc-900/40 flex-shrink-0"
        >
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-zinc-900 dark:bg-zinc-800 text-white flex items-center justify-center font-bold text-xs shadow-2xs flex-shrink-0">
              📓
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] sm:text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">
                  {appIsArabic ? 'دفتر المحاضرة' : 'Lecture Notebook'}
                </span>
                <span className="text-zinc-300 dark:text-zinc-700">•</span>
                <span className="text-[11px] sm:text-xs text-zinc-500 dark:text-zinc-400 font-medium">
                  {quiz.questions.length} {appIsArabic ? 'أسئلة' : 'Questions'}
                </span>
              </div>
              <h3 dir="auto" className="text-xs sm:text-base font-bold text-zinc-900 dark:text-zinc-100 truncate">
                {quiz.title}
              </h3>
            </div>
          </div>

          <div className="flex items-center gap-1 sm:gap-1.5 flex-shrink-0">
            <button
              onClick={() => setShowSmartCode(true)}
              className="btn-tactile-secondary h-8 px-2.5 rounded-lg text-xs font-semibold flex items-center gap-1 cursor-pointer"
              title={appIsArabic ? 'عرض البرومبت الذكي وكود المحاضرة' : 'View Smart Prompt & Code'}
            >
              <Code2 className="w-3.5 h-3.5 text-[#00bcff]" />
              <span className="hidden sm:inline">{appIsArabic ? 'البرومبت الذكي' : 'Smart Code'}</span>
            </button>

            {activeTab === 'summary' && !isEditingSummary && (
              <button
                onClick={handleCopySummary}
                className="btn-tactile-secondary p-1.5 rounded-lg cursor-pointer"
                title={appIsArabic ? 'نسخ الملخص' : 'Copy Summary'}
              >
                {copied ? <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" /> : <Copy className="w-4 h-4 text-zinc-600 dark:text-zinc-400" />}
              </button>
            )}
            <button
              onClick={onClose}
              className="btn-tactile-secondary p-1.5 rounded-lg cursor-pointer"
              title={appIsArabic ? 'إغلاق' : 'Close'}
            >
              <X className="w-4 h-4 text-zinc-600 dark:text-zinc-400" />
            </button>
          </div>
        </div>

        {/* Tab Navigation Strip (Segmented Control) */}
        <div
          dir={appIsArabic ? 'rtl' : 'ltr'}
          className="px-3.5 sm:px-5 py-2 bg-zinc-50/30 dark:bg-zinc-900/60 border-b border-zinc-200/70 dark:border-zinc-800 flex items-center justify-between gap-2 flex-wrap flex-shrink-0"
        >
          <div className="segmented-control">
            <button
              type="button"
              onClick={() => setActiveTab('summary')}
              className={`flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-1 text-xs cursor-pointer ${
                activeTab === 'summary' ? 'segmented-pill-active' : 'segmented-pill-inactive'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>{appIsArabic ? 'الملخص' : 'Summary'}</span>
              <span className="hidden sm:inline">{appIsArabic ? ' والمفاهيم' : ' & Notes'}</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('notes')}
              className={`flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-1 text-xs cursor-pointer ${
                activeTab === 'notes' ? 'segmented-pill-active' : 'segmented-pill-inactive'
              }`}
            >
              <Flame className="w-3.5 h-3.5 text-amber-500" />
              <span>
                {appIsArabic ? `ملاحظات (${notesCount})` : `Notes (${notesCount})`}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('attachments')}
              className={`flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-1 text-xs cursor-pointer ${
                activeTab === 'attachments' ? 'segmented-pill-active' : 'segmented-pill-inactive'
              }`}
            >
              <ImageIcon className="w-3.5 h-3.5 text-sky-500" />
              <span>
                {appIsArabic ? `مرفقات (${attachmentsCount})` : `Media (${attachmentsCount})`}
              </span>
            </button>
          </div>

          {/* Quick Notice Banner if recently compressed */}
          {lastCompressedNotice && (
            <div className="text-[10px] sm:text-[11px] font-medium text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-2.5 py-1 rounded-md border border-emerald-200 dark:border-emerald-800 animate-slide-up-fade">
              {lastCompressedNotice}
            </div>
          )}
        </div>

        {/* Tab 1: Lecture Summary & TL;DR (Editable) */}
        {activeTab === 'summary' && (
          <div className="flex-1 flex flex-col overflow-hidden">
            {/* Action Bar for Summary */}
            <div
              dir={appIsArabic ? 'rtl' : 'ltr'}
              className="px-6 py-2 border-b border-zinc-100 dark:border-zinc-800 flex items-center justify-between bg-white dark:bg-zinc-900/40 text-xs"
            >
              <span className="text-zinc-400 dark:text-zinc-500 font-medium">
                {isEditingSummary
                  ? (appIsArabic ? 'محرر ملخص المحاضرة (يدعم Markdown)' : 'Summary Markdown Editor')
                  : (appIsArabic ? 'الملخص الذكي للمحاضرة' : 'AI Structured Summary')}
              </span>

              {isEditingSummary ? (
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      setEditedSummary(quiz.lecture_summary || '');
                      setIsEditingSummary(false);
                    }}
                    className="btn-tactile-secondary px-2.5 py-1 rounded text-xs cursor-pointer"
                  >
                    {appIsArabic ? 'إلغاء' : 'Cancel'}
                  </button>
                  <button
                    onClick={handleSaveSummary}
                    className="btn-tactile-primary px-3 py-1 rounded text-xs font-medium flex items-center gap-1 cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>{appIsArabic ? 'حفظ التعديلات' : 'Save Changes'}</span>
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => setIsEditingSummary(true)}
                  className="btn-tactile-secondary px-2.5 py-1 rounded text-xs font-medium flex items-center gap-1 cursor-pointer"
                >
                  <Edit3 className="w-3 h-3 text-zinc-500 dark:text-zinc-400" />
                  <span>{appIsArabic ? 'تعديل الملخص' : 'Edit Summary'}</span>
                </button>
              )}
            </div>

            {/* Content Area */}
            <div
              dir={quizIsArabic ? 'rtl' : 'ltr'}
              className={`p-6 overflow-y-auto flex-1 text-zinc-800 dark:text-zinc-200 ${
                quizIsArabic ? 'font-arabic' : 'font-sans'
              }`}
            >
              {isEditingSummary ? (
                <textarea
                  value={editedSummary}
                  onChange={(e) => setEditedSummary(e.target.value)}
                  dir="auto"
                  placeholder={appIsArabic ? 'اكتب أو عدل ملخص المحاضرة هنا...' : 'Write or edit lecture summary here...'}
                  className="w-full h-full min-h-[360px] p-4 rounded-xl border border-zinc-300 dark:border-zinc-700 focus:outline-none focus:ring-1 focus:ring-zinc-900 dark:focus:ring-zinc-400 font-mono text-xs sm:text-sm text-zinc-900 dark:text-zinc-100 bg-zinc-50/40 dark:bg-zinc-900 leading-relaxed resize-none"
                />
              ) : (
                <div className="max-w-2xl mx-auto space-y-2">
                  {renderStructuredMarkdown(quiz.lecture_summary)}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Tab 2: Custom Exam Notes & Callouts */}
        {activeTab === 'notes' && (
          <div
            dir={appIsArabic ? 'rtl' : 'ltr'}
            className="flex-1 flex flex-col overflow-hidden p-5 sm:p-6 space-y-4"
          >
            {/* Note Composer Card */}
            <form onSubmit={handleAddNote} className="p-4 rounded-xl bg-zinc-50/80 dark:bg-zinc-900/60 border border-zinc-200/80 dark:border-zinc-800 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                  <span>{appIsArabic ? 'إضافة تريكة / ملاحظة هامة للمحاضرة' : 'Add Exam Tip / Important Note'}</span>
                </span>

                {/* Tag Selector */}
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setNoteTag('important')}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer transition-all ${
                      noteTag === 'important'
                        ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-300 border border-amber-300 dark:border-amber-800 font-semibold shadow-2xs'
                        : 'bg-white dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-50 dark:hover:bg-zinc-700'
                    }`}
                  >
                    🔥 {appIsArabic ? 'هام للامتحان' : 'High Yield'}
                  </button>

                  <button
                    type="button"
                    onClick={() => setNoteTag('tip')}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer transition-all ${
                      noteTag === 'tip'
                        ? 'bg-sky-100 dark:bg-sky-950/60 text-sky-900 dark:text-sky-300 border border-sky-300 dark:border-sky-800 font-semibold shadow-2xs'
                        : 'bg-white dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-50 dark:hover:bg-zinc-700'
                    }`}
                  >
                    💡 {appIsArabic ? 'فكرة / ملحوظة' : 'Tip / Insight'}
                  </button>

                  <button
                    type="button"
                    onClick={() => setNoteTag('formula')}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer transition-all ${
                      noteTag === 'formula'
                        ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800 font-semibold shadow-2xs'
                        : 'bg-white dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-50 dark:hover:bg-zinc-700'
                    }`}
                  >
                    📐 {appIsArabic ? 'قانون / قاعدة' : 'Formula / Rule'}
                  </button>
                </div>
              </div>

              <textarea
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                dir="auto"
                rows={2}
                placeholder={
                  noteTag === 'important'
                    ? (appIsArabic ? 'اكتب ملاحظة أو سؤال متوقع بالامتحان...' : 'Write an exam-critical note...')
                    : noteTag === 'tip'
                    ? (appIsArabic ? 'اكتب فكرة سريعة أو تبسيط للمفهوم...' : 'Write a quick shortcut or tip...')
                    : (appIsArabic ? 'اكتب قانون رياضي أو قاعدة لحل المسائل...' : 'Write a formula or rule...')
                }
                className="w-full p-2.5 rounded-lg border border-zinc-300 dark:border-zinc-700 focus:outline-none focus:ring-1 focus:ring-zinc-900 dark:focus:ring-zinc-400 text-xs sm:text-sm bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500"
              />

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={!noteText.trim()}
                  className="btn-tactile-primary px-3.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{appIsArabic ? 'إضافة الملاحظة' : 'Add Note'}</span>
                </button>
              </div>
            </form>

            {/* Notes List */}
            <div className="flex-1 overflow-y-auto space-y-2.5 pe-1">
              {(!quiz.custom_notes || quiz.custom_notes.length === 0) ? (
                <div className="p-8 text-center rounded-xl bg-zinc-50/50 dark:bg-zinc-900/40 border border-dashed border-zinc-200 dark:border-zinc-800 text-zinc-500 dark:text-zinc-400 text-xs space-y-1">
                  <Lightbulb className="w-6 h-6 text-zinc-400 dark:text-zinc-500 mx-auto mb-1" />
                  <p className="font-semibold text-zinc-700 dark:text-zinc-300">
                    {appIsArabic ? 'لا توجد ملاحظات مخصصة بعد' : 'No custom notes added yet'}
                  </p>
                  <p className="text-zinc-400 dark:text-zinc-500">
                    {appIsArabic
                      ? 'أضف تريكات الامتحان، القوانين والملاحظات الهامة لتثبيتها ومراجعتها سريعاً.'
                      : 'Capture exam tips, formulas, and tricky points here for fast revision.'}
                  </p>
                </div>
              ) : (
                quiz.custom_notes.map((item) => {
                  let badge = { text: '🔥 هام للامتحان', bg: 'bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-300 border-amber-300 dark:border-amber-800', cardBg: 'bg-amber-50/30 dark:bg-amber-950/20 border-amber-200/70 dark:border-amber-900/50' };
                  if (item.tag === 'tip') {
                    badge = { text: '💡 فكرة / ملاحظة', bg: 'bg-sky-100 dark:bg-sky-950/60 text-sky-900 dark:text-sky-300 border-sky-300 dark:border-sky-800', cardBg: 'bg-sky-50/30 dark:bg-sky-950/20 border-sky-200/70 dark:border-sky-900/50' };
                  } else if (item.tag === 'formula') {
                    badge = { text: '📐 قانون / قاعدة', bg: 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800', cardBg: 'bg-emerald-50/30 dark:bg-emerald-950/20 border-emerald-200/70 dark:border-emerald-900/50' };
                  }

                  const formattedDate = new Date(item.createdAt).toLocaleDateString(appIsArabic ? 'ar-EG' : 'en-US', {
                    month: 'short',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  });

                  return (
                    <div
                      key={item.id}
                      className={`p-3.5 rounded-xl border ${badge.cardBg} space-y-2 text-start transition-all`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className={`text-[11px] font-semibold px-2 py-0.5 rounded border ${badge.bg}`}>
                            {badge.text}
                          </span>
                          <span className="text-[10px] text-zinc-400 dark:text-zinc-500 font-mono">
                            {formattedDate}
                          </span>
                        </div>

                        <button
                          onClick={() => handleDeleteNote(item.id)}
                          className="p-1 rounded text-zinc-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors cursor-pointer"
                          title={appIsArabic ? 'حذف الملاحظة' : 'Delete Note'}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <p dir="auto" className="text-xs sm:text-sm text-zinc-800 dark:text-zinc-200 leading-relaxed whitespace-pre-wrap font-normal">
                        {item.text}
                      </p>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* Tab 3: Lecture Attachments & Canvas-Compressed Images */}
        {activeTab === 'attachments' && (
          <div
            dir={appIsArabic ? 'rtl' : 'ltr'}
            className="flex-1 flex flex-col overflow-hidden p-5 sm:p-6 space-y-4"
          >
            {/* Hidden File Input */}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleFileInputChange}
            />

            {/* Drop & Paste Zone */}
            <div
              onClick={() => fileInputRef.current?.click()}
              className={`p-5 rounded-xl border-2 border-dashed transition-all cursor-pointer text-center space-y-2 ${
                isDragging
                  ? 'border-zinc-900 dark:border-zinc-100 bg-zinc-100/80 dark:bg-zinc-800/80 scale-[1.01]'
                  : 'border-zinc-300 dark:border-zinc-700 hover:border-zinc-400 dark:hover:border-zinc-600 bg-zinc-50/50 dark:bg-zinc-900/40'
              }`}
            >
              <UploadCloud className="w-7 h-7 text-zinc-400 dark:text-zinc-500 mx-auto" />
              <div>
                <p className="text-xs sm:text-sm font-semibold text-zinc-800 dark:text-zinc-200">
                  {appIsArabic
                    ? 'اضغط لاختيار صورة، أو اسحبها هنا، أو الصق مباشرة بـ Ctrl+V'
                    : 'Click to upload, drag & drop, or paste directly with Ctrl+V'}
                </p>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5 flex items-center justify-center gap-1">
                  <span>⚡</span>
                  <span>
                    {appIsArabic
                      ? 'يتم ضغط الصور تلقائياً عبر Canvas إلى WebP فائقة الخفة لحماية مساحة المتصفح'
                      : 'Automatically compressed via Canvas to ultra-light WebP (30-80KB)'}
                  </span>
                </p>
              </div>

              {isCompressing && (
                <div className="text-xs font-semibold text-zinc-800 dark:text-zinc-200 animate-pulse">
                  {appIsArabic ? 'جاري ضغط ومعالجة الصورة...' : 'Compressing image via Canvas...'}
                </div>
              )}
            </div>

            {/* Attachments Grid */}
            <div className="flex-1 overflow-y-auto pe-1">
              {(!quiz.attachments || quiz.attachments.length === 0) ? (
                <div className="p-8 text-center rounded-xl bg-zinc-50/50 dark:bg-zinc-900/40 border border-dashed border-zinc-200 dark:border-zinc-800 text-zinc-500 dark:text-zinc-400 text-xs space-y-1">
                  <Paperclip className="w-6 h-6 text-zinc-400 dark:text-zinc-500 mx-auto mb-1" />
                  <p className="font-semibold text-zinc-700 dark:text-zinc-300">
                    {appIsArabic ? 'لا توجد مخططات أو صور مرفقة بعد' : 'No attachments or diagrams yet'}
                  </p>
                  <p className="text-zinc-400 dark:text-zinc-500">
                    {appIsArabic
                      ? 'التقط سكرين شوت لسلايد المحاضرة واضغط Ctrl+V هنا لتخزينها بجانب الشرح.'
                      : 'Take a screenshot of any slide and paste Ctrl+V here to keep it beside the lecture.'}
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                  {quiz.attachments.map((att) => {
                    const formattedDate = new Date(att.createdAt).toLocaleDateString(appIsArabic ? 'ar-EG' : 'en-US', {
                      month: 'short',
                      day: 'numeric',
                    });

                    return (
                      <div
                        key={att.id}
                        className="group relative rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-hidden shadow-2xs hover:shadow-md transition-all flex flex-col"
                      >
                        {/* Image Preview Container */}
                        <div
                          onClick={() => setLightboxImage(att)}
                          className="relative aspect-video bg-zinc-100 dark:bg-zinc-800 cursor-pointer overflow-hidden group-hover:opacity-95"
                        >
                          <img
                            src={att.dataUrl}
                            alt={att.caption || 'Lecture Attachment'}
                            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                          />
                          <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white">
                            <Maximize2 className="w-5 h-5 drop-shadow" />
                          </div>
                        </div>

                        {/* Caption and Meta */}
                        <div className="p-2.5 flex items-center justify-between gap-2 text-start flex-1">
                          <div className="min-w-0 flex-1">
                            <p dir="auto" className="text-xs font-semibold text-zinc-800 dark:text-zinc-200 truncate" title={att.caption}>
                              {att.caption || (appIsArabic ? 'مخطط بدون عنوان' : 'Attachment')}
                            </p>
                            <span className="text-[10px] text-zinc-400 dark:text-zinc-500 font-mono">
                              {formattedDate}
                            </span>
                          </div>

                          <button
                            onClick={() => handleDeleteAttachment(att)}
                            className="p-1 rounded text-zinc-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors cursor-pointer flex-shrink-0"
                            title={appIsArabic ? 'حذف المرفق' : 'Delete Attachment'}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Modal Bottom Footer */}
        <div
          dir={appIsArabic ? 'rtl' : 'ltr'}
          className="px-5 py-3 border-t border-zinc-200/80 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-900/40 flex items-center justify-between flex-shrink-0"
        >
          <button
            onClick={onClose}
            className="btn-tactile-secondary px-3.5 py-1.5 text-xs font-semibold rounded-lg cursor-pointer"
          >
            {appIsArabic ? 'إغلاق' : 'Close'}
          </button>

          <button
            onClick={() => {
              onClose();
              onStartQuiz(quiz);
            }}
            className="btn-tactile-primary px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Play className="w-3.5 h-3.5 fill-white" />
            <span>{appIsArabic ? 'بدء اختبار هذه المحاضرة' : 'Start Lecture Quiz'}</span>
          </button>
        </div>
      </div>

      {/* Lightbox Modal for Full Resolution Image Viewing */}
      {lightboxImage && (
        <div
          onClick={() => setLightboxImage(null)}
          className="fixed inset-0 z-60 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-4xl max-h-[90vh] bg-zinc-900 rounded-xl overflow-hidden flex flex-col border border-zinc-700 shadow-2xl"
          >
            <div className="p-3 bg-zinc-900/90 border-b border-zinc-800 flex items-center justify-between text-white text-xs">
              <span dir="auto" className="font-medium truncate max-w-md">
                {lightboxImage.caption}
              </span>
              <button
                onClick={() => setLightboxImage(null)}
                className="p-1 text-zinc-400 hover:text-white rounded cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-2 overflow-auto flex items-center justify-center max-h-[82vh]">
              <img
                src={lightboxImage.dataUrl}
                alt={lightboxImage.caption}
                className="max-w-full max-h-[80vh] object-contain rounded"
              />
            </div>
          </div>
        </div>
      )}

      {/* Smart Code View Modal */}
      <SmartCodeModal
        quiz={currentQuiz}
        isOpen={showSmartCode}
        onClose={() => setShowSmartCode(false)}
        isArabic={appIsArabic}
      />
    </div>
  );
};
