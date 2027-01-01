import React, { useState, useEffect } from 'react';
import { X, Copy, Check, Share2, Link as LinkIcon, Sparkles, MessageCircle, AlertCircle } from 'lucide-react';
import { Subject, Quiz } from '../types/quiz';
import { shareLecture, ShareLectureResult } from '../services/shareService';

interface ShareQuizModalProps {
  isOpen: boolean;
  onClose: () => void;
  subject: Subject;
  quiz: Quiz;
  isArabic: boolean;
}

export const ShareQuizModal: React.FC<ShareQuizModalProps> = ({
  isOpen,
  onClose,
  subject,
  quiz,
  isArabic,
}) => {
  const [loading, setLoading] = useState(false);
  const [shareData, setShareData] = useState<ShareLectureResult | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Generate / publish share link upon opening
  useEffect(() => {
    if (!isOpen) {
      setShareData(null);
      setCopiedLink(false);
      setCopiedCode(false);
      setErrorMessage(null);
      return;
    }

    let isMounted = true;
    setLoading(true);
    setErrorMessage(null);

    shareLecture(subject, quiz)
      .then(res => {
        if (!isMounted) return;
        setLoading(false);
        if (res.success) {
          setShareData(res);
        } else {
          setErrorMessage(res.error || (isArabic ? 'تعذر إنشاء رابط المشاركة.' : 'Failed to generate share link.'));
        }
      })
      .catch(err => {
        if (!isMounted) return;
        setLoading(false);
        setErrorMessage(err?.message || (isArabic ? 'حدث خطأ غير متوقع.' : 'An unexpected error occurred.'));
      });

    return () => {
      isMounted = false;
    };
  }, [isOpen, subject, quiz, isArabic]);

  if (!isOpen) return null;

  const handleCopyLink = async () => {
    if (!shareData?.shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareData.shareUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      // Fallback
    }
  };

  const handleCopyCode = async () => {
    if (!shareData?.shareCode) return;
    try {
      await navigator.clipboard.writeText(shareData.shareCode);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2500);
    } catch {
      // Fallback
    }
  };

  const handleNativeShare = async () => {
    if (!shareData) return;
    if (navigator.share) {
      try {
        await navigator.share({
          title: quiz.title,
          text: isArabic
            ? `امتحان تجريبي: ${quiz.title} (${subject.title}) على منصة cequ AI`
            : `Practice Quiz: ${quiz.title} (${subject.title}) on cequ AI`,
          url: shareData.shareUrl,
        });
      } catch {
        // User cancelled share
      }
    } else {
      handleCopyLink();
    }
  };

  const handleWhatsAppShare = () => {
    if (!shareData) return;
    const msg = isArabic
      ? `امتحان تجريبي للمذاكرة: *${quiz.title}* (${subject.title}) على منصة cequ AI 🚀\nاضغط على الرابط التالي لحفظ المادة والامتحان في حسابك:\n${shareData.shareUrl}`
      : `Practice Quiz: *${quiz.title}* (${subject.title}) on cequ AI 🚀\nClick the link below to import this quiz to your account:\n${shareData.shareUrl}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank');
  };

  return (
    <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-zinc-950/70 backdrop-blur-sm animate-fade-in select-none">
      <div
        dir={isArabic ? 'rtl' : 'ltr'}
        className="relative w-full max-w-md bg-white dark:bg-[#121214] border border-zinc-200 dark:border-zinc-800 rounded-2xl shadow-2xl overflow-hidden text-zinc-900 dark:text-zinc-100"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-100 dark:border-zinc-800/80">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#00bcff]/10 border border-[#00bcff]/20 flex items-center justify-center text-[#00bcff]">
              <Share2 className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-white">
                {isArabic ? 'مشاركة الامتحان والمحاضرة' : 'Share Quiz & Lecture'}
              </h3>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                {isArabic ? 'إرسال الرابط لأي حساب آخر للاستيراد الفوري' : 'Send link to import into any other account'}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800/60 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <div className="p-5 space-y-4">
          {/* Quiz Preview Capsule */}
          <div className="p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200/80 dark:border-zinc-800 flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 text-[11px] text-zinc-500 dark:text-zinc-400 font-medium mb-1 truncate">
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: subject.color || '#4F46E5' }} />
                <span>{subject.title}</span>
              </div>
              <h4 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                {quiz.title}
              </h4>
              <div className="flex items-center gap-2 mt-2 text-[11px] text-zinc-500 dark:text-zinc-400">
                <span className="px-2 py-0.5 rounded-md bg-zinc-200/60 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 font-medium">
                  {quiz.questions?.length || 0} {isArabic ? 'سؤال' : 'Questions'}
                </span>
                {quiz.flashcards && quiz.flashcards.length > 0 && (
                  <span className="px-2 py-0.5 rounded-md bg-zinc-200/60 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 font-medium">
                    {quiz.flashcards.length} {isArabic ? 'بطاقة استذكار' : 'Flashcards'}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Loading State */}
          {loading && (
            <div className="py-6 flex flex-col items-center justify-center text-center space-y-2">
              <div className="w-6 h-6 border-2 border-sky-500/20 border-t-[#00bcff] rounded-full animate-spin" />
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                {isArabic ? 'جارٍ توليد رابط المشاركة المشفر...' : 'Generating secure share link...'}
              </p>
            </div>
          )}

          {/* Error State */}
          {!loading && errorMessage && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/60 text-rose-700 dark:text-rose-400 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <p>{errorMessage}</p>
            </div>
          )}

          {/* Success State */}
          {!loading && shareData && (
            <div className="space-y-3.5">
              {/* Full URL Input Box */}
              <div>
                <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                  {isArabic ? 'رابط المشاركة المباشر' : 'Direct Share Link'}
                </label>
                <div className="flex items-center gap-1.5">
                  <div className="relative flex-1">
                    <input
                      type="text"
                      readOnly
                      dir="ltr"
                      value={shareData.shareUrl}
                      onClick={e => (e.target as HTMLInputElement).select()}
                      className="w-full text-xs font-mono bg-zinc-100/80 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl px-3 py-2 text-zinc-800 dark:text-zinc-200 focus:outline-none focus:ring-1 focus:ring-[#00bcff]"
                    />
                  </div>
                  <button
                    onClick={handleCopyLink}
                    className="btn-tactile-primary h-9 px-3.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer shrink-0"
                  >
                    {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedLink ? (isArabic ? 'تم النسخ!' : 'Copied!') : (isArabic ? 'نسخ الرابط' : 'Copy Link')}</span>
                  </button>
                </div>
              </div>

              {/* Short Code Row */}
              <div className="flex items-center justify-between p-3 rounded-xl bg-zinc-50 dark:bg-zinc-900/40 border border-zinc-200/80 dark:border-zinc-800 text-xs">
                <div>
                  <span className="text-zinc-500 dark:text-zinc-400 block text-[11px]">
                    {isArabic ? 'كود المشاركة المختصر' : 'Short Share Code'}
                  </span>
                  <span className="font-mono font-bold text-sm text-[#00bcff] tracking-wider">
                    {shareData.shareCode}
                  </span>
                </div>
                <button
                  onClick={handleCopyCode}
                  className="px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white transition-colors cursor-pointer text-xs font-medium flex items-center gap-1"
                >
                  {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedCode ? (isArabic ? 'تم النسخ' : 'Copied') : (isArabic ? 'نسخ الكود' : 'Copy Code')}</span>
                </button>
              </div>

              {/* Social Share Buttons */}
              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  onClick={handleWhatsAppShare}
                  className="h-9 px-3 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 font-medium text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>{isArabic ? 'مشاركة عبر واتساب' : 'Share to WhatsApp'}</span>
                </button>

                <button
                  onClick={handleNativeShare}
                  className="h-9 px-3 rounded-xl bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 border border-zinc-200 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 font-medium text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>{isArabic ? 'مشاركة عبر الهاتف' : 'System Share'}</span>
                </button>
              </div>

              {/* Information Hint */}
              <div className="pt-2 text-[11px] text-zinc-500 dark:text-zinc-400 leading-relaxed bg-zinc-50/50 dark:bg-zinc-900/30 p-2.5 rounded-lg border border-zinc-100 dark:border-zinc-800/60">
                <Sparkles className="w-3.5 h-3.5 text-[#00bcff] inline-block me-1 -mt-0.5" />
                {isArabic
                  ? 'بمجرد أن يفتح المستلم الرابط أو يُدخل الكود، سيتم إنشاء مادة جديدة وامتحان جديد تلقائياً في حسابه الخاص بكافة الأسئلة والملخص والبطاقات.'
                  : 'Whenever the recipient opens the link or enters this code, a new course and exam will automatically be imported into their private account.'}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-zinc-100 dark:border-zinc-800/80 bg-zinc-50/50 dark:bg-zinc-900/30 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg text-xs font-semibold text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white transition-colors cursor-pointer"
          >
            {isArabic ? 'إغلاق' : 'Close'}
          </button>
        </div>
      </div>
    </div>
  );
};
