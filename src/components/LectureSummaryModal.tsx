import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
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
  Code2,
  Layers,
  RotateCw,
  ChevronLeft,
  ChevronRight,
  Clock,
  Shuffle,
  Share2
} from 'lucide-react';
import type { Quiz, LectureNoteItem, LectureAttachment, LectureNoteTag, Flashcard, Subject } from '../types/quiz';
import { storageService } from '../services/storage';
import { compressImage, extractImageFile } from '../services/imageCompression';
import { uploadLectureAttachment, deleteLectureAttachmentFromStorage, isSupabaseConfigured } from '../services/supabaseClient';
import { authService } from '../services/authService';
import {
  calculateSM2,
  isDueForReview,
  formatIntervalDays,
  generateFlashcardsFromQuestions,
  calculateDeckStats,
  SpacedRepetitionRating
} from '../services/spacedRepetition';
import { SmartCodeModal } from './SmartCodeModal';
import { ShareQuizModal } from './ShareQuizModal';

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
  const [activeTab, setActiveTab] = useState<'summary' | 'notes' | 'attachments' | 'flashcards'>('summary');
  const [currentQuiz, setCurrentQuiz] = useState<Quiz | null>(initialQuiz);
  const [copied, setCopied] = useState(false);
  const [showSmartCode, setShowSmartCode] = useState(false);
  const [isShareOpen, setIsShareOpen] = useState(false);

  const parentSubject: Subject | null = useMemo(() => {
    if (!initialQuiz) return null;
    return storageService.getSubjects().find(s => s.id === initialQuiz.subjectId) || {
      id: initialQuiz.subjectId,
      title: 'المادة',
      color: '#4F46E5',
      icon: 'BookOpen',
      description: '',
      createdAt: 0,
      updatedAt: 0,
    };
  }, [initialQuiz]);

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

  // Flashcards & Spaced Repetition (SM-2) state
  const [cardIndex, setCardIndex] = useState(0);
  const [isCardFlipped, setIsCardFlipped] = useState(false);
  const [onlyDueCards, setOnlyDueCards] = useState(false);
  const [isAddingCard, setIsAddingCard] = useState(false);
  const [newCardFront, setNewCardFront] = useState('');
  const [newCardBack, setNewCardBack] = useState('');
  const [newCardTermEn, setNewCardTermEn] = useState('');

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

  // Flashcard Deck Calculations (Unconditional Hooks)
  const allFlashcards = useMemo(() => {
    return currentQuiz?.flashcards || [];
  }, [currentQuiz?.flashcards]);

  const deckStats = useMemo(() => {
    return calculateDeckStats(allFlashcards);
  }, [allFlashcards]);

  const activeDeck = useMemo(() => {
    if (onlyDueCards) {
      return allFlashcards.filter(c => isDueForReview(c));
    }
    return allFlashcards;
  }, [allFlashcards, onlyDueCards]);

  const currentCard = activeDeck[cardIndex] || null;

  // Keep cardIndex within valid bounds
  useEffect(() => {
    if (cardIndex >= activeDeck.length && activeDeck.length > 0) {
      setCardIndex(0);
    }
  }, [cardIndex, activeDeck.length]);

  // SM-2 Rating Handler
  const handleRateCard = useCallback((rating: SpacedRepetitionRating) => {
    if (!currentQuiz || !currentCard) return;
    const sm2 = calculateSM2(rating, currentCard);
    const updated = storageService.updateFlashcard(currentQuiz.id, currentCard.id, {
      easeFactor: sm2.easeFactor,
      interval: sm2.interval,
      repetitions: sm2.repetitions,
      nextReviewDate: sm2.nextReviewDate,
    });

    if (updated) {
      setCurrentQuiz(updated);
      onUpdateQuiz?.(updated);
    }

    setIsCardFlipped(false);
    if (cardIndex < activeDeck.length - 1) {
      setCardIndex(prev => prev + 1);
    } else {
      setCardIndex(0);
    }
  }, [currentQuiz, currentCard, cardIndex, activeDeck.length, onUpdateQuiz]);

  // Keyboard navigation for Flashcards tab
  useEffect(() => {
    if (!isOpen || activeTab !== 'flashcards' || isAddingCard || !currentCard) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        setIsCardFlipped(prev => !prev);
      } else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        e.preventDefault();
        setIsCardFlipped(false);
        setCardIndex(prev => (prev < activeDeck.length - 1 ? prev + 1 : 0));
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        e.preventDefault();
        setIsCardFlipped(false);
        setCardIndex(prev => (prev > 0 ? prev - 1 : activeDeck.length - 1));
      } else if (e.key === '1') {
        if (isCardFlipped) {
          e.preventDefault();
          handleRateCard('again');
        }
      } else if (e.key === '2') {
        if (isCardFlipped) {
          e.preventDefault();
          handleRateCard('good');
        }
      } else if (e.key === '3') {
        if (isCardFlipped) {
          e.preventDefault();
          handleRateCard('easy');
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, activeTab, isAddingCard, isCardFlipped, activeDeck.length, currentCard, handleRateCard]);

  // ALL HOOKS FINISHED: Early return if modal is closed or quiz is null
  if (!isOpen || !currentQuiz) return null;
  const quiz = currentQuiz;

  const quizIsArabic = quiz.language === 'ar';
  const notesCount = quiz.custom_notes?.length || 0;
  const attachmentsCount = quiz.attachments?.length || 0;
  const flashcardsCount = allFlashcards.length;

  const handleGenerateFlashcardsFromQuestions = () => {
    if (!currentQuiz) return;
    const derived = generateFlashcardsFromQuestions(currentQuiz.questions);
    const updated = storageService.setFlashcards(currentQuiz.id, derived);
    if (updated) {
      setCurrentQuiz(updated);
      setCardIndex(0);
      setIsCardFlipped(false);
      onUpdateQuiz?.(updated);
    }
  };

  const handleCreateNewCard = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentQuiz || !newCardFront.trim() || !newCardBack.trim()) return;

    const updated = storageService.addFlashcard(currentQuiz.id, {
      front: newCardFront.trim(),
      back: newCardBack.trim(),
      term_en: newCardTermEn.trim() || undefined,
      easeFactor: 2.5,
      interval: 0,
      repetitions: 0,
      nextReviewDate: Date.now(),
    });

    if (updated) {
      setCurrentQuiz(updated);
      setNewCardFront('');
      setNewCardBack('');
      setNewCardTermEn('');
      setIsAddingCard(false);
      setCardIndex((updated.flashcards?.length || 1) - 1);
      setIsCardFlipped(false);
      onUpdateQuiz?.(updated);
    }
  };

  const handleDeleteCurrentCard = (cardId: string) => {
    if (!currentQuiz) return;
    const updated = storageService.deleteFlashcard(currentQuiz.id, cardId);
    if (updated) {
      setCurrentQuiz(updated);
      if (cardIndex > 0) {
        setCardIndex(prev => prev - 1);
      }
      setIsCardFlipped(false);
      onUpdateQuiz?.(updated);
    }
  };

  const handleShuffleDeck = () => {
    if (!currentQuiz || allFlashcards.length <= 1) return;
    const shuffled = [...allFlashcards].sort(() => Math.random() - 0.5);
    const updated = storageService.setFlashcards(currentQuiz.id, shuffled);
    if (updated) {
      setCurrentQuiz(updated);
      setCardIndex(0);
      setIsCardFlipped(false);
      onUpdateQuiz?.(updated);
    }
  };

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
            {/* Share Exam Button */}
            <button
              onClick={() => setIsShareOpen(true)}
              className="btn-tactile-secondary h-8 px-2.5 rounded-lg text-xs font-semibold flex items-center gap-1 cursor-pointer"
              title={appIsArabic ? 'مشاركة هذا الامتحان برابط أو كود' : 'Share this Exam via Link'}
            >
              <Share2 className="w-3.5 h-3.5 text-[#00bcff]" />
              <span className="hidden sm:inline">{appIsArabic ? 'مشاركة' : 'Share'}</span>
            </button>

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

            <button
              type="button"
              onClick={() => setActiveTab('flashcards')}
              className={`flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-1 text-xs cursor-pointer ${
                activeTab === 'flashcards' ? 'segmented-pill-active' : 'segmented-pill-inactive'
              }`}
            >
              <Layers className="w-3.5 h-3.5 text-indigo-500" />
              <span>
                {appIsArabic ? `بطاقات (${flashcardsCount})` : `Cards (${flashcardsCount})`}
              </span>
              {deckStats.due > 0 && (
                <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse shrink-0" />
              )}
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

        {/* ========================================== */}
        {/* TAB 4: FLASHCARDS & SPACED REPETITION (SM-2) */}
        {/* ========================================== */}
        {activeTab === 'flashcards' && (
          <div className="flex-1 flex flex-col p-3 sm:p-5 overflow-y-auto animate-fade-in">
            {/* Top Toolbar */}
            <div
              dir={appIsArabic ? 'rtl' : 'ltr'}
              className="flex items-center justify-between gap-2 pb-3 mb-3 border-b border-zinc-200/80 dark:border-zinc-800 flex-wrap flex-shrink-0"
            >
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-bold text-zinc-900 dark:text-zinc-100 flex items-center gap-1.5">
                  <Layers className="w-4 h-4 text-indigo-500" />
                  <span>
                    {activeDeck.length > 0
                      ? appIsArabic
                        ? `بطاقة ${cardIndex + 1} من ${activeDeck.length}`
                        : `Card ${cardIndex + 1} of ${activeDeck.length}`
                      : appIsArabic ? 'لا توجد بطاقات' : 'No Cards'}
                  </span>
                </span>

                {deckStats.due > 0 && (
                  <span className="text-[11px] px-2 py-0.5 rounded-md font-semibold bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60 flex items-center gap-1">
                    <Clock className="w-3 h-3 text-amber-500" />
                    <span>{appIsArabic ? `${deckStats.due} مستحق للمراجعة` : `${deckStats.due} due for review`}</span>
                  </span>
                )}

                {deckStats.mastered > 0 && (
                  <span className="text-[11px] px-2 py-0.5 rounded-md font-semibold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60 flex items-center gap-1">
                    <Check className="w-3 h-3 text-emerald-500" />
                    <span>{appIsArabic ? `${deckStats.mastered} متقن` : `${deckStats.mastered} mastered`}</span>
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                {allFlashcards.length > 0 && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setOnlyDueCards(prev => !prev);
                        setCardIndex(0);
                        setIsCardFlipped(false);
                      }}
                      className={`px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer border transition-colors ${
                        onlyDueCards
                          ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-700'
                          : 'btn-tactile-secondary text-zinc-700 dark:text-zinc-300'
                      }`}
                    >
                      {onlyDueCards
                        ? (appIsArabic ? 'عرض كل البطاقات' : 'Show All')
                        : (appIsArabic ? `المستحق فقط (${deckStats.due})` : `Due Only (${deckStats.due})`)}
                    </button>

                    <button
                      type="button"
                      onClick={handleShuffleDeck}
                      title={appIsArabic ? 'خلط عشوائي' : 'Shuffle Deck'}
                      className="btn-tactile-secondary p-1.5 rounded-md text-zinc-600 dark:text-zinc-400 cursor-pointer"
                    >
                      <Shuffle className="w-3.5 h-3.5" />
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={() => setIsAddingCard(!isAddingCard)}
                  className="btn-tactile-secondary px-2.5 py-1 rounded-md text-xs font-semibold flex items-center gap-1 cursor-pointer text-zinc-700 dark:text-zinc-300"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{appIsArabic ? 'إضافة بطاقة' : 'Add Card'}</span>
                </button>
              </div>
            </div>

            {/* Inline Add Card Drawer / Form */}
            {isAddingCard && (
              <form
                onSubmit={handleCreateNewCard}
                dir={appIsArabic ? 'rtl' : 'ltr'}
                className="mb-4 p-4 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200/90 dark:border-zinc-800 shadow-2xs space-y-3 animate-fade-in"
              >
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold text-zinc-900 dark:text-zinc-100">
                    {appIsArabic ? 'إضافة بطاقة استذكار جديدة' : 'Add New Flashcard'}
                  </h4>
                  <button
                    type="button"
                    onClick={() => setIsAddingCard(false)}
                    className="p-1 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="space-y-2">
                  <div>
                    <label className="text-[11px] font-semibold text-zinc-600 dark:text-zinc-400 block mb-1">
                      {appIsArabic ? 'السؤال أو المفهوم (الوجه الأمامي) *' : 'Prompt / Concept (Front) *'}
                    </label>
                    <input
                      type="text"
                      value={newCardFront}
                      onChange={e => setNewCardFront(e.target.value)}
                      placeholder={appIsArabic ? 'مثال: ما هو دور بروتوكول TCP؟' : 'e.g. What is the role of TCP?'}
                      className="w-full px-3 py-1.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-zinc-900 dark:focus:border-[#00bcff]"
                      required
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-semibold text-zinc-600 dark:text-zinc-400 block mb-1">
                      {appIsArabic ? 'المصطلح الإنجليزي التقني (اختياري)' : 'English Technical Term (Optional)'}
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      value={newCardTermEn}
                      onChange={e => setNewCardTermEn(e.target.value)}
                      placeholder="e.g. Transmission Control Protocol (TCP)"
                      className="w-full px-3 py-1.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-zinc-900 dark:focus:border-[#00bcff] font-mono"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-semibold text-zinc-600 dark:text-zinc-400 block mb-1">
                      {appIsArabic ? 'الإجابة أو الشرح المركز (الوجه الخلفي) *' : 'Answer / Definition (Back) *'}
                    </label>
                    <textarea
                      value={newCardBack}
                      onChange={e => setNewCardBack(e.target.value)}
                      rows={3}
                      placeholder={appIsArabic ? 'اكتب الشرح المركز أو التعريف العلمي...' : 'Enter the concise definition or answer...'}
                      className="w-full px-3 py-1.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-zinc-900 dark:focus:border-[#00bcff] leading-relaxed"
                      required
                    />
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setIsAddingCard(false)}
                    className="btn-tactile-secondary px-3 py-1 text-xs font-semibold rounded-lg cursor-pointer"
                  >
                    {appIsArabic ? 'إلغاء' : 'Cancel'}
                  </button>
                  <button
                    type="submit"
                    className="btn-tactile-primary px-3.5 py-1 text-xs font-semibold rounded-lg cursor-pointer"
                  >
                    {appIsArabic ? 'حفظ البطاقة' : 'Save Flashcard'}
                  </button>
                </div>
              </form>
            )}

            {/* Empty State when no cards exist */}
            {activeDeck.length === 0 ? (
              <div className="my-auto py-12 text-center rounded-2xl bg-zinc-50/50 dark:bg-zinc-900/40 border border-dashed border-zinc-200 dark:border-zinc-800 p-6 space-y-3">
                <Layers className="w-10 h-10 text-zinc-400 dark:text-zinc-500 mx-auto" />
                <div className="max-w-md mx-auto space-y-1">
                  <h4 className="text-sm font-bold text-zinc-800 dark:text-zinc-200">
                    {onlyDueCards
                      ? (appIsArabic ? '🎉 لقد راجعت جميع البطاقات المستحقة حالياً!' : '🎉 All due flashcards reviewed!')
                      : (appIsArabic ? 'لا توجد بطاقات استذكار بعد لهذه المحاضرة' : 'No flashcards in this lecture yet')}
                  </h4>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
                    {onlyDueCards
                      ? (appIsArabic ? 'يمكنك تبديل العرض لمراجعة كل البطاقات في أي وقت.' : 'You can switch back to view all cards anytime.')
                      : (appIsArabic
                          ? 'يمكنك توليد 8-12 بطاقة استذكار ذكية تلقائياً من أسئلة هذه المحاضرة ومفاهيمها بنقرة واحدة لتدعيم التكرار المتباعد (SM-2).'
                          : 'Automatically derive high-yield flashcards from this lecture’s questions and concepts with 1 click.')}
                  </p>
                </div>

                <div className="flex items-center justify-center gap-2 pt-2 flex-wrap">
                  {onlyDueCards ? (
                    <button
                      type="button"
                      onClick={() => setOnlyDueCards(false)}
                      className="btn-tactile-primary px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer"
                    >
                      {appIsArabic ? 'عرض كل البطاقات' : 'Show All Cards'}
                    </button>
                  ) : (
                    <>
                      {quiz.questions && quiz.questions.length > 0 && (
                        <button
                          type="button"
                          onClick={handleGenerateFlashcardsFromQuestions}
                          className="btn-tactile-primary px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>
                            {appIsArabic
                              ? `✨ توليد بطاقات من الأسئلة (${quiz.questions.length})`
                              : `✨ Generate from Questions (${quiz.questions.length})`}
                          </span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setIsAddingCard(true)}
                        className="btn-tactile-secondary px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>{appIsArabic ? 'إضافة بطاقة يدوياً' : 'Add Card Manually'}</span>
                      </button>
                    </>
                  )}
                </div>
              </div>
            ) : currentCard ? (
              /* ==================================== */
              /* Active Flashcard Viewer (3D Flippable) */
              /* ==================================== */
              <div className="flex-1 flex flex-col items-center justify-center max-w-xl mx-auto w-full space-y-4 py-2">
                {/* 3D Perspective Card Container */}
                <div
                  style={{ perspective: '1200px' }}
                  className="w-full cursor-pointer select-none"
                  onClick={() => setIsCardFlipped(prev => !prev)}
                >
                  <div
                    style={{
                      transformStyle: 'preserve-3d',
                      transform: isCardFlipped ? 'rotateY(180deg)' : 'rotateY(0deg)',
                      transition: 'transform 0.42s cubic-bezier(0.4, 0, 0.2, 1)',
                    }}
                    className="relative w-full min-h-[280px] sm:min-h-[310px] rounded-2xl"
                  >
                    {/* Front Face */}
                    <div
                      style={{
                        backfaceVisibility: 'hidden',
                        WebkitBackfaceVisibility: 'hidden',
                      }}
                      className="absolute inset-0 bg-white dark:bg-zinc-900 border border-zinc-200/90 dark:border-zinc-800 rounded-2xl p-5 sm:p-7 flex flex-col justify-between shadow-2xs hover:shadow-md transition-shadow"
                    >
                      <div className="flex items-center justify-between gap-2 border-b border-zinc-100 dark:border-zinc-800/80 pb-3">
                        <div className="flex items-center gap-2">
                          <span className="w-6 h-6 rounded-md bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-bold flex items-center justify-center font-mono">
                            Q
                          </span>
                          <span className="text-xs font-semibold text-zinc-600 dark:text-zinc-400">
                            {appIsArabic ? 'سؤال / مفهوم' : 'Concept / Prompt'}
                          </span>
                          {isDueForReview(currentCard) && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded font-semibold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-200/60 dark:border-amber-800/60">
                              {appIsArabic ? 'مستحق' : 'Due'}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5">
                          {currentCard.term_en && (
                            <span dir="ltr" className="text-xs font-mono font-semibold px-2 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 border border-zinc-200/80 dark:border-zinc-700">
                              {currentCard.term_en}
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteCurrentCard(currentCard.id);
                            }}
                            className="p-1 text-zinc-400 hover:text-rose-600 rounded transition-colors"
                            title={appIsArabic ? 'حذف البطاقة' : 'Delete Card'}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="my-auto py-4 text-center px-2">
                        <p dir="auto" className="text-base sm:text-lg font-bold text-zinc-900 dark:text-zinc-100 leading-relaxed">
                          {currentCard.front}
                        </p>
                      </div>

                      <div className="pt-3 border-t border-zinc-100 dark:border-zinc-800/80 flex items-center justify-between text-[11px] text-zinc-400 dark:text-zinc-500">
                        <span className="flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          <span>{appIsArabic ? `تكرار: ${currentCard.repetitions || 0}` : `Reps: ${currentCard.repetitions || 0}`}</span>
                        </span>
                        <span className="text-zinc-500 dark:text-zinc-400 font-medium flex items-center gap-1">
                          <RotateCw className="w-3 h-3" />
                          <span>{appIsArabic ? 'Space أو اضغط للقلب' : 'Space or click to flip'}</span>
                        </span>
                        <span className="font-mono">
                          {formatIntervalDays(currentCard.interval || 0, appIsArabic)}
                        </span>
                      </div>
                    </div>

                    {/* Back Face */}
                    <div
                      style={{
                        backfaceVisibility: 'hidden',
                        WebkitBackfaceVisibility: 'hidden',
                        transform: 'rotateY(180deg)',
                      }}
                      className="absolute inset-0 bg-zinc-50/90 dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-2xl p-5 sm:p-7 flex flex-col justify-between shadow-md text-start select-text"
                    >
                      <div className="flex items-center justify-between gap-2 border-b border-zinc-200/80 dark:border-zinc-800 pb-3">
                        <div className="flex items-center gap-2">
                          <span className="w-6 h-6 rounded-md bg-emerald-600 text-white text-xs font-bold flex items-center justify-center font-mono">
                            A
                          </span>
                          <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                            {appIsArabic ? 'الإجابة والتعريف' : 'Answer & Definition'}
                          </span>
                        </div>
                        <span className="text-[10px] font-mono font-medium px-2 py-0.5 rounded bg-zinc-200/70 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400">
                          EF: {currentCard.easeFactor || 2.5}
                        </span>
                      </div>

                      <div className="my-auto py-3 overflow-y-auto max-h-[160px] pe-1">
                        <div
                          dir="auto"
                          style={{ unicodeBidi: 'plaintext', whiteSpace: 'pre-line' }}
                          className="text-sm sm:text-base font-medium text-zinc-900 dark:text-zinc-100 leading-[1.8]"
                        >
                          {currentCard.back}
                        </div>
                      </div>

                      <div className="pt-3 border-t border-zinc-200/80 dark:border-zinc-800 flex items-center justify-between text-[11px] text-zinc-500 dark:text-zinc-400">
                        <span>{appIsArabic ? 'قيّم استذكارك لاحتساب الموعد القادم (SM-2):' : 'Rate recall for SM-2 scheduling:'}</span>
                        <span className="font-mono text-zinc-400">1 / 2 / 3</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Rating Buttons (Shown Prominently When Card is Flipped) */}
                {isCardFlipped ? (
                  <div
                    dir={appIsArabic ? 'rtl' : 'ltr'}
                    className="w-full space-y-2 animate-fade-in"
                  >
                    <div className="flex items-center gap-2">
                      {/* Again Button */}
                      <button
                        type="button"
                        onClick={() => handleRateCard('again')}
                        className="flex-1 p-2 sm:p-2.5 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/30 hover:bg-rose-100 dark:hover:bg-rose-950/60 text-rose-800 dark:text-rose-300 transition-all text-center cursor-pointer shadow-2xs group"
                      >
                        <div className="flex items-center justify-center gap-1.5 text-xs font-bold">
                          <span className="w-4 h-4 rounded text-[10px] bg-rose-200 dark:bg-rose-800 text-rose-900 dark:text-rose-100 flex items-center justify-center font-mono">1</span>
                          <span>{appIsArabic ? 'إعادة' : 'Again'}</span>
                        </div>
                        <div className="text-[10px] text-rose-600 dark:text-rose-400 mt-0.5 font-medium">
                          {appIsArabic ? 'غداً (1d)' : '1 day'}
                        </div>
                      </button>

                      {/* Good Button */}
                      <button
                        type="button"
                        onClick={() => handleRateCard('good')}
                        className="flex-1 p-2 sm:p-2.5 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800/80 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-800 dark:text-zinc-200 transition-all text-center cursor-pointer shadow-2xs group"
                      >
                        <div className="flex items-center justify-center gap-1.5 text-xs font-bold">
                          <span className="w-4 h-4 rounded text-[10px] bg-zinc-200 dark:bg-zinc-700 text-zinc-900 dark:text-zinc-100 flex items-center justify-center font-mono">2</span>
                          <span>{appIsArabic ? 'جيد' : 'Good'}</span>
                        </div>
                        <div className="text-[10px] text-zinc-500 dark:text-zinc-400 mt-0.5 font-medium">
                          {formatIntervalDays(calculateSM2('good', currentCard).interval, appIsArabic)}
                        </div>
                      </button>

                      {/* Easy Button */}
                      <button
                        type="button"
                        onClick={() => handleRateCard('easy')}
                        className="flex-1 p-2 sm:p-2.5 rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/30 hover:bg-emerald-100 dark:hover:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 transition-all text-center cursor-pointer shadow-2xs group"
                      >
                        <div className="flex items-center justify-center gap-1.5 text-xs font-bold">
                          <span className="w-4 h-4 rounded text-[10px] bg-emerald-200 dark:bg-emerald-800 text-emerald-900 dark:text-emerald-100 flex items-center justify-center font-mono">3</span>
                          <span>{appIsArabic ? 'سهل ومتقن' : 'Easy'}</span>
                        </div>
                        <div className="text-[10px] text-emerald-600 dark:text-emerald-400 mt-0.5 font-medium">
                          {formatIntervalDays(calculateSM2('easy', currentCard).interval, appIsArabic)}
                        </div>
                      </button>
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-zinc-400 px-1">
                      <button
                        type="button"
                        onClick={() => {
                          setIsCardFlipped(false);
                          setCardIndex(prev => (prev > 0 ? prev - 1 : activeDeck.length - 1));
                        }}
                        className="hover:text-zinc-700 dark:hover:text-zinc-200 flex items-center gap-1 cursor-pointer"
                      >
                        <ChevronLeft className="w-3.5 h-3.5 rtl:rotate-180" />
                        <span>{appIsArabic ? 'السابقة' : 'Prev'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsCardFlipped(false)}
                        className="hover:text-zinc-700 dark:hover:text-zinc-200 flex items-center gap-1 cursor-pointer"
                      >
                        <RotateCw className="w-3 h-3" />
                        <span>{appIsArabic ? 'الوجه الأمامي' : 'Flip to Front'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setIsCardFlipped(false);
                          setCardIndex(prev => (prev < activeDeck.length - 1 ? prev + 1 : 0));
                        }}
                        className="hover:text-zinc-700 dark:hover:text-zinc-200 flex items-center gap-1 cursor-pointer"
                      >
                        <span>{appIsArabic ? 'التالية' : 'Next'}</span>
                        <ChevronRight className="w-3.5 h-3.5 rtl:rotate-180" />
                      </button>
                    </div>
                  </div>
                ) : (
                  /* Navigation Controls (When Card is NOT Flipped) */
                  <div
                    dir={appIsArabic ? 'rtl' : 'ltr'}
                    className="w-full flex items-center justify-between gap-2"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setIsCardFlipped(false);
                        setCardIndex(prev => (prev > 0 ? prev - 1 : activeDeck.length - 1));
                      }}
                      className="btn-tactile-secondary px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1 cursor-pointer"
                      title={appIsArabic ? 'البطاقة السابقة' : 'Previous Card'}
                    >
                      <ChevronLeft className="w-4 h-4 rtl:rotate-180" />
                      <span>{appIsArabic ? 'السابقة' : 'Prev'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setIsCardFlipped(true)}
                      className="btn-tactile-secondary px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer text-zinc-900 dark:text-zinc-100"
                    >
                      <RotateCw className="w-3.5 h-3.5" />
                      <span>{appIsArabic ? 'اقلب لرؤية الإجابة (Space)' : 'Flip for Answer (Space)'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setIsCardFlipped(false);
                        setCardIndex(prev => (prev < activeDeck.length - 1 ? prev + 1 : 0));
                      }}
                      className="btn-tactile-secondary px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1 cursor-pointer"
                      title={appIsArabic ? 'البطاقة التالية' : 'Next Card'}
                    >
                      <span>{appIsArabic ? 'التالية' : 'Next'}</span>
                      <ChevronRight className="w-4 h-4 rtl:rotate-180" />
                    </button>
                  </div>
                )}
              </div>
            ) : null}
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

      {/* Share Quiz Modal */}
      {isShareOpen && currentQuiz && parentSubject && (
        <ShareQuizModal
          isOpen={isShareOpen}
          subject={parentSubject}
          quiz={currentQuiz}
          onClose={() => setIsShareOpen(false)}
          isArabic={appIsArabic}
        />
      )}
    </div>
  );
};
