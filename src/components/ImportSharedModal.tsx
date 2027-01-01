import React, { useState, useEffect } from 'react';
import { X, Download, BookOpen, HelpCircle, Sparkles, CheckCircle2, AlertCircle, ArrowRight, ArrowLeft } from 'lucide-react';
import { Subject, Quiz, SharedLecture } from '../types/quiz';
import { fetchSharedLecture, importSharedLecture, extractShareCode } from '../services/shareService';
import { storageService } from '../services/storage';

interface ImportSharedModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialCode?: string;
  onImportSuccess: (subject: Subject, quiz: Quiz, startQuizImmediately?: boolean) => void;
  isArabic: boolean;
}

export const ImportSharedModal: React.FC<ImportSharedModalProps> = ({
  isOpen,
  onClose,
  initialCode,
  onImportSuccess,
  isArabic,
}) => {
  const [codeInput, setCodeInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [importing, setImporting] = useState(false);
  const [sharedLecture, setSharedLecture] = useState<SharedLecture | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successResult, setSuccessResult] = useState<{ subject: Subject; quiz: Quiz } | null>(null);

  // Destination course choice: 'new' or existing subject ID
  const [targetMode, setTargetMode] = useState<'new' | 'existing'>('new');
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>('');

  const currentSubjects = storageService.getSubjects();

  // Reset or auto-fetch if initialCode provided
  useEffect(() => {
    if (!isOpen) {
      setCodeInput('');
      setSharedLecture(null);
      setErrorMessage(null);
      setSuccessResult(null);
      setTargetMode('new');
      return;
    }

    if (initialCode) {
      const cleaned = extractShareCode(initialCode);
      setCodeInput(cleaned);
      handleFetchCode(cleaned);
    } else {
      setCodeInput('');
      setSharedLecture(null);
    }
  }, [isOpen, initialCode]);

  const handleFetchCode = async (codeToFetch: string) => {
    const code = extractShareCode(codeToFetch);
    if (!code) {
      setErrorMessage(isArabic ? 'يرجى إدخال كود أو رابط مشاركة صالح.' : 'Please enter a valid share code or link.');
      return;
    }

    setLoading(true);
    setErrorMessage(null);
    setSuccessResult(null);

    try {
      const data = await fetchSharedLecture(code);
      setLoading(false);
      if (!data) {
        setErrorMessage(
          isArabic
            ? 'لم يتم العثور على امتحان بهذا الكود. تأكد من صحة الرابط أو الكود.'
            : 'No shared exam found with this code. Please verify the code or link.'
        );
        setSharedLecture(null);
      } else {
        setSharedLecture(data);
      }
    } catch (err: unknown) {
      setLoading(false);
      const msg = err instanceof Error ? err.message : String(err);
      setErrorMessage(msg || (isArabic ? 'حدث خطأ أثناء جلب تفاصيل الامتحان.' : 'Error fetching quiz details.'));
    }
  };

  const handleExecuteImport = async (startImmediately = false) => {
    if (!sharedLecture) return;

    setImporting(true);
    setErrorMessage(null);

    const targetId = targetMode === 'existing' && selectedSubjectId ? selectedSubjectId : undefined;
    const res = await importSharedLecture(sharedLecture, targetId);

    setImporting(false);
    if (res.success && res.subject && res.quiz) {
      setSuccessResult({ subject: res.subject, quiz: res.quiz });
      onImportSuccess(res.subject, res.quiz, startImmediately);
    } else {
      setErrorMessage(res.error || (isArabic ? 'تعذر استيراد الامتحان.' : 'Failed to import quiz.'));
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-zinc-950/70 backdrop-blur-sm animate-fade-in select-none">
      <div
        dir={isArabic ? 'rtl' : 'ltr'}
        className="relative w-full max-w-lg bg-white dark:bg-[#121214] border border-zinc-200 dark:border-zinc-800 rounded-2xl shadow-2xl overflow-hidden text-zinc-900 dark:text-zinc-100 max-h-[90vh] flex flex-col"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-100 dark:border-zinc-800/80 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-500">
              <Download className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-white">
                {isArabic ? 'استيراد امتحان مشترك' : 'Import Shared Exam'}
              </h3>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                {isArabic ? 'حفظ المحاضرة والأسئلة في حسابك كـ مادة وامتحان جديد' : 'Save lecture & questions into your account'}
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

        {/* Scrollable Body */}
        <div className="p-5 space-y-4 overflow-y-auto">
          {/* Input Box if not loaded or if user wants to change code */}
          {!successResult && (
            <div>
              <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                {isArabic ? 'أدخل رابط أو كود المشاركة (مثال: CQ-8K2P9D)' : 'Enter Share Code or URL (e.g. CQ-8K2P9D)'}
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  placeholder={isArabic ? 'الصق الرابط أو الكود هنا...' : 'Paste link or code here...'}
                  value={codeInput}
                  onChange={e => setCodeInput(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && handleFetchCode(codeInput)}
                  className="flex-1 text-xs font-mono bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl px-3 py-2 text-zinc-800 dark:text-zinc-200 focus:outline-none focus:ring-1 focus:ring-[#00bcff]"
                />
                <button
                  onClick={() => handleFetchCode(codeInput)}
                  disabled={loading || !codeInput.trim()}
                  className="btn-tactile-primary h-9 px-4 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 shrink-0"
                >
                  {loading ? (
                    <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5" />
                  )}
                  <span>{isArabic ? 'استعراض' : 'Lookup'}</span>
                </button>
              </div>
            </div>
          )}

          {/* Error Notice */}
          {errorMessage && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/60 text-rose-700 dark:text-rose-400 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <p>{errorMessage}</p>
            </div>
          )}

          {/* Success Banner */}
          {successResult && (
            <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 text-emerald-800 dark:text-emerald-300 text-xs space-y-2 text-center">
              <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto" />
              <h4 className="font-semibold text-sm">
                {isArabic ? 'تم استيراد الامتحان بنجاح إلى حسابك!' : 'Exam Successfully Imported!'}
              </h4>
              <p className="text-[11px] text-emerald-700 dark:text-emerald-400">
                {isArabic
                  ? `أصبح الامتحان متاحاً الآن داخل مادة "${successResult.subject.title}". يمكنك المذاكرة في أي وقت.`
                  : `The exam is now available under course "${successResult.subject.title}".`}
              </p>
              <div className="pt-2 flex justify-center gap-2">
                <button
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl text-xs font-semibold border border-emerald-300 dark:border-emerald-700 bg-white dark:bg-zinc-900 text-emerald-800 dark:text-emerald-200 hover:bg-emerald-50 cursor-pointer"
                >
                  {isArabic ? 'الانتقال إلى المادة' : 'Go to Course'}
                </button>
                <button
                  onClick={() => {
                    onClose();
                    onImportSuccess(successResult.subject, successResult.quiz, true);
                  }}
                  className="btn-tactile-primary px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{isArabic ? 'بدء الاختبار فوراً' : 'Start Quiz Now'}</span>
                </button>
              </div>
            </div>
          )}

          {/* Exam Preview Card */}
          {sharedLecture && !successResult && (
            <div className="space-y-4 pt-1">
              <div className="p-4 rounded-xl bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span
                      className="w-3 h-3 rounded-full shrink-0"
                      style={{ backgroundColor: sharedLecture.course_color || '#4F46E5' }}
                    />
                    <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                      {sharedLecture.course_title}
                    </span>
                  </div>
                  <span className="text-[11px] font-mono px-2 py-0.5 rounded-md bg-zinc-200/60 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 font-semibold">
                    {sharedLecture.share_code}
                  </span>
                </div>

                <div>
                  <h4 className="text-base font-bold text-zinc-900 dark:text-white">
                    {sharedLecture.lecture_title}
                  </h4>
                  {sharedLecture.lecture_summary && (
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 line-clamp-2 leading-relaxed">
                      {sharedLecture.lecture_summary.replace(/###|##|#|\*\*|\*/g, '')}
                    </p>
                  )}
                </div>

                {/* Stats row */}
                <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-zinc-200/60 dark:border-zinc-800/80 text-[11px]">
                  <span className="px-2.5 py-1 rounded-lg bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 font-medium text-zinc-700 dark:text-zinc-300">
                    📝 {sharedLecture.questions?.length || 0} {isArabic ? 'سؤال' : 'Questions'}
                  </span>
                  {sharedLecture.share_type === 'subject' && sharedLecture.lectures_payload && (
                    <span className="px-2.5 py-1 rounded-lg bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 font-medium text-zinc-700 dark:text-zinc-300">
                      📚 {sharedLecture.lectures_payload.length} {isArabic ? 'محاضرات' : 'Lectures'}
                    </span>
                  )}
                  {sharedLecture.flashcards && sharedLecture.flashcards.length > 0 && (
                    <span className="px-2.5 py-1 rounded-lg bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 font-medium text-zinc-700 dark:text-zinc-300">
                      🃏 {sharedLecture.flashcards.length} {isArabic ? 'بطاقة استذكار' : 'Flashcards'}
                    </span>
                  )}
                  <span className="px-2.5 py-1 rounded-lg bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 font-medium text-zinc-600 dark:text-zinc-400">
                    🎯 {sharedLecture.difficulty === 'hard' ? (isArabic ? 'صعب' : 'Hard') : sharedLecture.difficulty === 'easy' ? (isArabic ? 'سهل' : 'Easy') : (isArabic ? 'متوسط' : 'Medium')}
                  </span>
                </div>
              </div>

              {/* Destination Options */}
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  {isArabic ? 'أين ترغب في حفظ هذا الامتحان في حسابك؟' : 'Where would you like to save this exam?'}
                </label>

                {/* Option 1: New Course */}
                <label className="flex items-start gap-2.5 p-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-900/30 cursor-pointer hover:border-[#00bcff]/60 transition-colors">
                  <input
                    type="radio"
                    name="targetMode"
                    checked={targetMode === 'new'}
                    onChange={() => setTargetMode('new')}
                    className="mt-0.5 text-[#00bcff] focus:ring-[#00bcff]"
                  />
                  <div>
                    <span className="text-xs font-semibold text-zinc-900 dark:text-white block">
                      {isArabic ? `إنشاء مادة دراسية جديدة باسم "${sharedLecture.course_title}"` : `Create new course "${sharedLecture.course_title}"`}
                      <span className="ms-2 text-[10px] text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-1.5 py-0.5 rounded font-normal">
                        {isArabic ? 'موصى به' : 'Recommended'}
                      </span>
                    </span>
                    <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                      {isArabic ? 'سيتم إنشاء المادة تلقائياً مع نفس اللون والأيقونة والاسم' : 'A new course with the same icon and color will be added to your account'}
                    </span>
                  </div>
                </label>

                {/* Option 2: Existing Course (if user has any) */}
                {currentSubjects.length > 0 && (
                  <label className="flex items-start gap-2.5 p-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-900/30 cursor-pointer hover:border-[#00bcff]/60 transition-colors">
                    <input
                      type="radio"
                      name="targetMode"
                      checked={targetMode === 'existing'}
                      onChange={() => {
                        setTargetMode('existing');
                        if (!selectedSubjectId && currentSubjects[0]) {
                          setSelectedSubjectId(currentSubjects[0].id);
                        }
                      }}
                      className="mt-0.5 text-[#00bcff] focus:ring-[#00bcff]"
                    />
                    <div className="flex-1">
                      <span className="text-xs font-semibold text-zinc-900 dark:text-white block">
                        {isArabic ? 'إضافة إلى إحدى موادي الحالية' : 'Add to one of my existing courses'}
                      </span>
                      {targetMode === 'existing' && (
                        <select
                          value={selectedSubjectId}
                          onChange={e => setSelectedSubjectId(e.target.value)}
                          className="mt-2 w-full text-xs bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-lg px-2.5 py-1.5 text-zinc-800 dark:text-zinc-200 focus:outline-none focus:ring-1 focus:ring-[#00bcff]"
                        >
                          {currentSubjects.map(s => {
                            const sStats = storageService.getSubjectStats(s.id);
                            return (
                              <option key={s.id} value={s.id}>
                                {s.title} ({sStats.totalQuizzes} {isArabic ? 'محاضرات' : 'lec'} • {sStats.totalQuestions} {isArabic ? 'سؤال' : 'Q'} • #{s.id.slice(-4)})
                              </option>
                            );
                          })}
                        </select>
                      )}
                    </div>
                  </label>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        {sharedLecture && !successResult && (
          <div className="px-5 py-3 border-t border-zinc-100 dark:border-zinc-800/80 bg-zinc-50/50 dark:bg-zinc-900/30 flex items-center justify-between shrink-0">
            <button
              onClick={onClose}
              disabled={importing}
              className="px-4 py-1.5 rounded-lg text-xs font-semibold text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white transition-colors cursor-pointer"
            >
              {isArabic ? 'إلغاء' : 'Cancel'}
            </button>

            <button
              onClick={() => handleExecuteImport(false)}
              disabled={importing}
              className="btn-tactile-primary px-5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {importing ? (
                <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
              <span>
                {importing
                  ? (isArabic ? 'جارٍ الاستيراد والحفظ...' : 'Importing...')
                  : (isArabic ? 'استيراد إلى حسابي الآن' : 'Import to My Account')}
              </span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
