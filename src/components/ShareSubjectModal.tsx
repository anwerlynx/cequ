import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  Copy,
  Check,
  Share2,
  MessageCircle,
  AlertCircle,
  UserCheck,
  Lock,
  Sparkles,
  FileCode2,
} from 'lucide-react';
import { Subject, Quiz } from '../types/quiz';
import {
  shareSubject,
  updateSharedRequireAuth,
  ShareLectureResult,
} from '../services/shareService';
import { downloadSubjectHtml } from '../services/htmlExporter';
import { DynamicIcon } from '../services/iconService';

interface ShareSubjectModalProps {
  isOpen: boolean;
  onClose: () => void;
  subject: Subject;
  quizzes: Quiz[];
  isArabic: boolean;
}

export const ShareSubjectModal: React.FC<ShareSubjectModalProps> = ({
  isOpen,
  onClose,
  subject,
  quizzes,
  isArabic,
}) => {
  const [requireAuth, setRequireAuth] = useState(false);
  const [loading, setLoading] = useState(false);
  const [updatingMode, setUpdatingMode] = useState(false);
  const [shareData, setShareData] = useState<ShareLectureResult | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const totalQuestions = useMemo(
    () => quizzes.reduce((acc, q) => acc + (q.questions?.length || 0), 0),
    [quizzes]
  );

  useEffect(() => {
    if (!isOpen) {
      setShareData(null);
      setCopiedLink(false);
      setCopiedCode(false);
      setErrorMessage(null);
      setRequireAuth(false);
      return;
    }

    let isMounted = true;
    setLoading(true);
    setErrorMessage(null);

    shareSubject(subject, quizzes, { requireAuth: false })
      .then(res => {
        if (!isMounted) return;
        setLoading(false);
        if (res.success) {
          setShareData(res);
        } else {
          setErrorMessage(
            res.error ||
              (isArabic ? 'تعذر إنشاء رابط مشاركة المادة.' : 'Failed to generate subject share link.')
          );
        }
      })
      .catch(err => {
        if (!isMounted) return;
        setLoading(false);
        setErrorMessage(
          err?.message || (isArabic ? 'حدث خطأ غير متوقع.' : 'An unexpected error occurred.')
        );
      });

    return () => {
      isMounted = false;
    };
  }, [isOpen, subject, quizzes, isArabic]);

  if (!isOpen) return null;

  const handleToggleRequireAuth = async (nextRequireAuth: boolean) => {
    if (nextRequireAuth === requireAuth) return;
    setRequireAuth(nextRequireAuth);

    if (shareData?.shareCode) {
      setUpdatingMode(true);
      const res = await updateSharedRequireAuth(shareData.shareCode, nextRequireAuth);
      setUpdatingMode(false);
      if (!res.success && res.error) {
        setErrorMessage(res.error);
      }
    }
  };

  const handleCopyLink = async () => {
    if (!shareData?.shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareData.shareUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    } catch {}
  };

  const handleCopyCode = async () => {
    if (!shareData?.shareCode) return;
    try {
      await navigator.clipboard.writeText(shareData.shareCode);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2500);
    } catch {}
  };

  const handleNativeShare = async () => {
    if (!shareData) return;
    if (navigator.share) {
      try {
        await navigator.share({
          title: subject.title,
          text: isArabic
            ? `اختبار مادة: ${subject.title} (${totalQuestions} سؤال) على منصة cequ AI`
            : `Subject Exam: ${subject.title} (${totalQuestions} questions) on cequ AI`,
          url: shareData.shareUrl,
        });
      } catch {}
    } else {
      handleCopyLink();
    }
  };

  const handleWhatsAppShare = () => {
    if (!shareData) return;
    const msg = requireAuth
      ? isArabic
        ? `مادة دراسية كاملة: *${subject.title}* (${totalQuestions} سؤال) على منصة cequ AI 🚀\nافتح الرابط وسجّل الدخول لحفظ المادة والاختبار في حسابك:\n${shareData.shareUrl}`
        : `Full Subject: *${subject.title}* (${totalQuestions} questions) on cequ AI 🚀\nSign in via the link to import it:\n${shareData.shareUrl}`
      : isArabic
        ? `اختبار شامل لمادة: *${subject.title}* (${totalQuestions} سؤال) 🚀\nافتح الرابط واكتب اسمك فقط وابدأ الاختبار مباشرة بدون تسجيل:\n${shareData.shareUrl}`
        : `Practice Exam for *${subject.title}* (${totalQuestions} questions) 🚀\nOpen the link, enter your name, and start immediately without signing up:\n${shareData.shareUrl}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank');
  };

  return (
    <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-zinc-950/70 backdrop-blur-sm animate-fade-in select-none">
      <div
        dir={isArabic ? 'rtl' : 'ltr'}
        className="relative w-full max-w-md bg-white dark:bg-[#121214] border border-zinc-200 dark:border-zinc-800 rounded-2xl shadow-2xl overflow-hidden text-zinc-900 dark:text-zinc-100 max-h-[92vh] flex flex-col"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-100 dark:border-zinc-800/80 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#00bcff]/10 border border-[#00bcff]/20 flex items-center justify-center text-[#00bcff]">
              <Share2 className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-white">
                {isArabic ? 'مشاركة المادة بالكامل' : 'Share Entire Subject'}
              </h3>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                {isArabic
                  ? 'مشاركة جميع أسئلة المادة في رابط واحد'
                  : 'Share all questions in this subject via one link'}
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
        <div className="p-5 space-y-4 overflow-y-auto">
          {/* Subject Preview Capsule */}
          <div className="p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200/80 dark:border-zinc-800 flex items-center gap-3">
            <div
              className="w-10 h-10 rounded-lg flex items-center justify-center text-white shrink-0 shadow-xs"
              style={{ backgroundColor: subject.color || '#4F46E5' }}
            >
              <DynamicIcon name={subject.icon} className="w-5 h-5 text-white" />
            </div>
            <div className="min-w-0 flex-1">
              <h4 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                {subject.title}
              </h4>
              <div className="flex items-center gap-2 mt-1 text-[11px] text-zinc-500 dark:text-zinc-400">
                <span className="px-2 py-0.5 rounded-md bg-zinc-200/60 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 font-medium">
                  {totalQuestions} {isArabic ? 'سؤال' : 'Questions'}
                </span>
                <span className="px-2 py-0.5 rounded-md bg-zinc-200/60 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 font-medium">
                  {quizzes.length} {isArabic ? 'محاضرات' : 'Lectures'}
                </span>
              </div>
            </div>
          </div>

          {/* Access Mode Toggle */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                {isArabic ? 'طريقة فتح الرابط' : 'Link Access Mode'}
              </label>
              {updatingMode && (
                <span className="text-[11px] text-[#00bcff] font-medium">
                  {isArabic ? 'جارٍ الحفظ...' : 'Saving...'}
                </span>
              )}
            </div>

            {/* Option 1: Guest Name-Only */}
            <button
              type="button"
              onClick={() => handleToggleRequireAuth(false)}
              disabled={loading || updatingMode}
              className={`w-full text-start p-3 rounded-xl border transition-all cursor-pointer flex items-start gap-2.5 ${
                !requireAuth
                  ? 'border-[#00bcff] bg-[#00bcff]/5 dark:bg-[#00bcff]/10'
                  : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-900/30 hover:border-zinc-300 dark:hover:border-zinc-700'
              }`}
            >
              <div
                className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                  !requireAuth
                    ? 'bg-[#00bcff]/15 text-[#00bcff]'
                    : 'bg-zinc-200/70 dark:bg-zinc-800 text-zinc-500'
                }`}
              >
                <UserCheck className="w-4 h-4" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-zinc-900 dark:text-white">
                    {isArabic ? 'بدون تسجيل دخول (بالاسم فقط)' : 'No Sign-In Required (Name Only)'}
                  </span>
                  {!requireAuth && (
                    <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#00bcff]/15 text-[#00bcff]">
                      {isArabic ? 'مفعّل' : 'Active'}
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5 leading-relaxed">
                  {isArabic
                    ? `يكتب اسمه فقط وتظهر له كل الـ ${totalQuestions} سؤال فوراً للاختبار بدون حساب أو إيميل.`
                    : `Opens all ${totalQuestions} questions directly after entering only a name — no account or email.`}
                </p>
              </div>
            </button>

            {/* Option 2: Require Auth */}
            <button
              type="button"
              onClick={() => handleToggleRequireAuth(true)}
              disabled={loading || updatingMode}
              className={`w-full text-start p-3 rounded-xl border transition-all cursor-pointer flex items-start gap-2.5 ${
                requireAuth
                  ? 'border-[#00bcff] bg-[#00bcff]/5 dark:bg-[#00bcff]/10'
                  : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-900/30 hover:border-zinc-300 dark:hover:border-zinc-700'
              }`}
            >
              <div
                className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                  requireAuth
                    ? 'bg-[#00bcff]/15 text-[#00bcff]'
                    : 'bg-zinc-200/70 dark:bg-zinc-800 text-zinc-500'
                }`}
              >
                <Lock className="w-4 h-4" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-zinc-900 dark:text-white">
                    {isArabic ? 'يتطلب تسجيل دخول' : 'Require Sign-In'}
                  </span>
                  {requireAuth && (
                    <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#00bcff]/15 text-[#00bcff]">
                      {isArabic ? 'مفعّل' : 'Active'}
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5 leading-relaxed">
                  {isArabic
                    ? 'يتطلب تسجيل الدخول أو إنشاء حساب لحفظ المادة ومحاضراتها داخل حسابه.'
                    : 'Requires the recipient to sign in to import and save the subject to their account.'}
                </p>
              </div>
            </button>
          </div>

          {/* Loading State */}
          {loading && (
            <div className="py-5 flex flex-col items-center justify-center text-center space-y-2">
              <div className="w-6 h-6 border-2 border-sky-500/20 border-t-[#00bcff] rounded-full animate-spin" />
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                {isArabic ? 'جارٍ تجهيز رابط مشاركة المادة...' : 'Generating subject share link...'}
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
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                  {isArabic ? 'رابط المشاركة المباشر' : 'Direct Share Link'}
                </label>
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    readOnly
                    dir="ltr"
                    value={shareData.shareUrl}
                    onClick={e => (e.target as HTMLInputElement).select()}
                    className="flex-1 text-xs font-mono bg-zinc-100/80 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl px-3 py-2 text-zinc-800 dark:text-zinc-200 focus:outline-none focus:ring-1 focus:ring-[#00bcff]"
                  />
                  <button
                    onClick={handleCopyLink}
                    className="btn-tactile-primary h-9 px-3.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer shrink-0"
                  >
                    {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedLink ? (isArabic ? 'تم النسخ!' : 'Copied!') : (isArabic ? 'نسخ الرابط' : 'Copy')}</span>
                  </button>
                </div>
              </div>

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

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  onClick={handleWhatsAppShare}
                  className="h-9 px-3 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 font-medium text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>{isArabic ? 'مشاركة عبر واتساب' : 'WhatsApp'}</span>
                </button>

                <button
                  onClick={handleNativeShare}
                  className="h-9 px-3 rounded-xl bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 border border-zinc-200 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 font-medium text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>{isArabic ? 'مشاركة عبر الهاتف' : 'System Share'}</span>
                </button>
              </div>

              <button
                onClick={() => downloadSubjectHtml(subject, quizzes)}
                className="w-full h-9 px-3 rounded-xl bg-indigo-500/10 hover:bg-indigo-500/20 border border-indigo-500/25 text-indigo-600 dark:text-indigo-400 font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <FileCode2 className="w-3.5 h-3.5" />
                <span>{isArabic ? 'تصدير كملف HTML مستقل (لإرساله مباشرة)' : 'Export Standalone HTML File'}</span>
              </button>

              <div className="text-[11px] text-zinc-500 dark:text-zinc-400 leading-relaxed bg-zinc-50/50 dark:bg-zinc-900/30 p-2.5 rounded-lg border border-zinc-100 dark:border-zinc-800/60">
                <Sparkles className="w-3.5 h-3.5 text-[#00bcff] inline-block me-1 -mt-0.5" />
                {!requireAuth
                  ? isArabic
                    ? 'أي شخص يفتح هذا الرابط الآن سيدخل بكتابة اسمه فقط ويبدأ اختبار المادة كاملة مباشرة.'
                    : 'Anyone opening this link will only enter their name and start the full subject exam immediately.'
                  : isArabic
                    ? 'سيُطلب من المستلم تسجيل الدخول أولاً قبل استيراد المادة إلى حسابه.'
                    : 'Recipients will be asked to sign in first before importing the subject.'}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-zinc-100 dark:border-zinc-800/80 bg-zinc-50/50 dark:bg-zinc-900/30 flex justify-end shrink-0">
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
