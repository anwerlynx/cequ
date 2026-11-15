import React, { useState, useEffect } from 'react';
import { Database, Check, X, Copy, ExternalLink, RefreshCw, AlertCircle } from 'lucide-react';
import {
  getSupabaseConfig,
  saveSupabaseConfig,
  clearSupabaseConfig,
  testSupabaseConnection,
  isSupabaseConfigured,
  upsertCourseInSupabase,
  upsertLectureInSupabase,
  fetchCoursesFromSupabase,
} from '../services/supabaseClient';
import { storageService } from '../services/storage';

interface SupabaseModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSyncComplete?: () => void;
  isArabic: boolean;
}

const SQL_MIGRATION_SNIPPET = `-- Run this in your Supabase SQL Editor:
-- 1. Courses Table
CREATE TABLE IF NOT EXISTS public.courses (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    description TEXT DEFAULT '',
    color TEXT DEFAULT '#4F46E5',
    icon_name TEXT DEFAULT 'BookOpen',
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE DEFAULT auth.uid(),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Lectures Table
CREATE TABLE IF NOT EXISTS public.lectures (
    id TEXT PRIMARY KEY,
    course_id TEXT NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    lecture_summary TEXT DEFAULT '',
    tldr_points JSONB DEFAULT '[]'::jsonb,
    custom_notes JSONB DEFAULT '[]'::jsonb,
    attachments JSONB DEFAULT '[]'::jsonb,
    questions JSONB DEFAULT '[]'::jsonb,
    difficulty TEXT DEFAULT 'medium',
    language TEXT DEFAULT 'ar',
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE DEFAULT auth.uid(),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Quiz Attempts Table
CREATE TABLE IF NOT EXISTS public.quiz_attempts (
    id TEXT PRIMARY KEY,
    quiz_id TEXT NOT NULL REFERENCES public.lectures(id) ON DELETE CASCADE,
    timestamp BIGINT DEFAULT (EXTRACT(EPOCH FROM NOW()) * 1000)::BIGINT,
    total_questions INT DEFAULT 0,
    score INT DEFAULT 0,
    accuracy INT DEFAULT 0,
    time_spent_seconds INT DEFAULT 0,
    user_answers JSONB DEFAULT '[]'::jsonb,
    missed_question_ids JSONB DEFAULT '[]'::jsonb,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE DEFAULT auth.uid(),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. Study Tasks Table
CREATE TABLE IF NOT EXISTS public.study_tasks (
    id TEXT PRIMARY KEY,
    day TEXT NOT NULL,
    subject_id TEXT REFERENCES public.courses(id) ON DELETE SET NULL,
    quiz_id TEXT REFERENCES public.lectures(id) ON DELETE SET NULL,
    title TEXT NOT NULL,
    target_questions INT DEFAULT 0,
    completed BOOLEAN DEFAULT false,
    time_estimated_minutes INT DEFAULT 0,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE DEFAULT auth.uid(),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. Add user_id column if tables already exist
ALTER TABLE public.courses ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE DEFAULT auth.uid();
ALTER TABLE public.lectures ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE DEFAULT auth.uid();
ALTER TABLE public.quiz_attempts ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE DEFAULT auth.uid();
ALTER TABLE public.study_tasks ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE DEFAULT auth.uid();

-- 6. Enable Row Level Security (RLS)
ALTER TABLE public.courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lectures ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quiz_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_tasks ENABLE ROW LEVEL SECURITY;

-- 7. Grant API access
GRANT ALL ON public.courses TO anon, authenticated;
GRANT ALL ON public.lectures TO anon, authenticated;
GRANT ALL ON public.quiz_attempts TO anon, authenticated;
GRANT ALL ON public.study_tasks TO anon, authenticated;

-- 8. Multi-User Policies (Users isolate their own data; public demo rows with user_id IS NULL are visible to all)
DROP POLICY IF EXISTS "Allow public all access on courses" ON public.courses;
DROP POLICY IF EXISTS "Users can manage own courses" ON public.courses;
CREATE POLICY "Users can manage own courses" ON public.courses FOR ALL TO anon, authenticated USING (user_id IS NULL OR user_id = (SELECT auth.uid())) WITH CHECK (user_id IS NULL OR user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "Allow public all access on lectures" ON public.lectures;
DROP POLICY IF EXISTS "Users can manage own lectures" ON public.lectures;
CREATE POLICY "Users can manage own lectures" ON public.lectures FOR ALL TO anon, authenticated USING (user_id IS NULL OR user_id = (SELECT auth.uid())) WITH CHECK (user_id IS NULL OR user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "Allow public all access on quiz_attempts" ON public.quiz_attempts;
DROP POLICY IF EXISTS "Users can manage own quiz_attempts" ON public.quiz_attempts;
CREATE POLICY "Users can manage own quiz_attempts" ON public.quiz_attempts FOR ALL TO anon, authenticated USING (user_id IS NULL OR user_id = (SELECT auth.uid())) WITH CHECK (user_id IS NULL OR user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "Allow public all access on study_tasks" ON public.study_tasks;
DROP POLICY IF EXISTS "Users can manage own study_tasks" ON public.study_tasks;
CREATE POLICY "Users can manage own study_tasks" ON public.study_tasks FOR ALL TO anon, authenticated USING (user_id IS NULL OR user_id = (SELECT auth.uid())) WITH CHECK (user_id IS NULL OR user_id = (SELECT auth.uid()));`;

export const SupabaseModal: React.FC<SupabaseModalProps> = ({
  isOpen,
  onClose,
  onSyncComplete,
  isArabic,
}) => {
  const currentCfg = getSupabaseConfig();
  const [url, setUrl] = useState(currentCfg.url);
  const [anonKey, setAnonKey] = useState(currentCfg.anonKey);
  const [statusMessage, setStatusMessage] = useState<{ text: string; ok: boolean } | null>(null);
  const [isTesting, setIsTesting] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isPulling, setIsPulling] = useState(false);
  const [copiedSql, setCopiedSql] = useState(false);
  const [showSql, setShowSql] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const isConnected = isSupabaseConfigured();

  const handleTestAndSave = async () => {
    if (!url.trim() || !anonKey.trim()) {
      setStatusMessage({
        text: isArabic ? 'يرجى إدخال الرابط ومفتاح Anon Key' : 'Please provide both URL and Anon Key',
        ok: false,
      });
      return;
    }

    saveSupabaseConfig(url, anonKey);
    setIsTesting(true);
    setStatusMessage(null);

    const res = await testSupabaseConnection();
    setIsTesting(false);
    setStatusMessage({
      text: res.ok
        ? (isArabic ? 'تم الاتصال بقاعدة بيانات Supabase بنجاح! 🎉' : 'Connected to Supabase successfully! 🎉')
        : (isArabic ? `فشل الاتصال: ${res.message}` : `Connection error: ${res.message}`),
      ok: res.ok,
    });

    if (res.ok) {
      onSyncComplete?.();
    }
  };

  const handleDisconnect = () => {
    clearSupabaseConfig();
    setUrl('');
    setAnonKey('');
    setStatusMessage({
      text: isArabic ? 'تم فصل Supabase والعودة للتخزين المحلي' : 'Disconnected from Supabase',
      ok: true,
    });
    onSyncComplete?.();
  };

  const handleSyncLocalToCloud = async () => {
    if (!isSupabaseConfigured()) {
      setStatusMessage({
        text: isArabic ? 'قم بتوصيل Supabase أولاً قبل المزامنة' : 'Configure Supabase first',
        ok: false,
      });
      return;
    }

    setIsSyncing(true);
    setStatusMessage(null);

    try {
      const res = await storageService.syncAllToSupabase();

      setIsSyncing(false);
      if (res.success) {
        setStatusMessage({
          text: isArabic
            ? `تم رفع كافة البيانات للسحابة بنجاح! (${res.counts.subjects} مواد، ${res.counts.quizzes} محاضرات، ${res.counts.attempts} محاولات اختبار، ${res.counts.tasks} مهام خطة دراسية)`
            : `Synced all data! (${res.counts.subjects} courses, ${res.counts.quizzes} lectures, ${res.counts.attempts} attempts, ${res.counts.tasks} study tasks)`,
          ok: true,
        });
        onSyncComplete?.();
      } else {
        setStatusMessage({
          text: isArabic ? `تعذر المزامنة: ${res.error}` : `Sync failed: ${res.error}`,
          ok: false,
        });
      }
    } catch (err: unknown) {
      setIsSyncing(false);
      const msg = err instanceof Error ? err.message : String(err);
      setStatusMessage({
        text: isArabic ? `حدث خطأ أثناء المزامنة: ${msg}` : `Sync error: ${msg}`,
        ok: false,
      });
    }
  };

  const handlePullFromCloud = async () => {
    if (!isSupabaseConfigured()) {
      setStatusMessage({
        text: isArabic ? 'قم بتوصيل Supabase أولاً قبل المزامنة' : 'Configure Supabase first',
        ok: false,
      });
      return;
    }

    setIsPulling(true);
    setStatusMessage(null);

    try {
      const res = await storageService.pullFromSupabase();

      setIsPulling(false);
      if (res.success) {
        setStatusMessage({
          text: isArabic
            ? `تم استيراد كافة البيانات من السحابة بنجاح! (${res.counts.subjects} مواد، ${res.counts.quizzes} محاضرات، ${res.counts.attempts} محاولات اختبار، ${res.counts.tasks} مهام)`
            : `Pulled all data from cloud! (${res.counts.subjects} courses, ${res.counts.quizzes} lectures, ${res.counts.attempts} attempts, ${res.counts.tasks} study tasks)`,
          ok: true,
        });
        onSyncComplete?.();
      } else {
        setStatusMessage({
          text: isArabic ? `تعذر الاستيراد: ${res.error}` : `Pull failed: ${res.error}`,
          ok: false,
        });
      }
    } catch (err: unknown) {
      setIsPulling(false);
      const msg = err instanceof Error ? err.message : String(err);
      setStatusMessage({
        text: isArabic ? `حدث خطأ أثناء الاستيراد: ${msg}` : `Pull error: ${msg}`,
        ok: false,
      });
    }
  };

  const handleCopySql = () => {
    navigator.clipboard.writeText(SQL_MIGRATION_SNIPPET);
    setCopiedSql(true);
    setTimeout(() => setCopiedSql(false), 2000);
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-70 bg-zinc-900/40 dark:bg-black/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 animate-fade-in"
    >
      <div
        dir={isArabic ? 'rtl' : 'ltr'}
        className="relative bg-white dark:bg-[#18181b] rounded-xl max-w-lg w-full max-h-[90dvh] overflow-y-auto border border-zinc-200/90 dark:border-zinc-800 shadow-xl flex flex-col"
      >
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-zinc-100 dark:border-zinc-800/80 flex items-center justify-between bg-zinc-50/50 dark:bg-zinc-900/50">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/60 flex items-center justify-center font-bold">
              <Database className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                {isArabic ? 'ربط قاعدة بيانات Supabase (Cloud)' : 'Supabase Cloud Integration'}
              </h3>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                {isConnected
                  ? (isArabic ? '🟢 متصل بسيرفر Supabase' : '🟢 Connected to Supabase')
                  : (isArabic ? '⚪ وضع التخزين المحلي (Local)' : '⚪ Local Storage Mode')}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-md text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
          {/* Status Alert if any */}
          {statusMessage && (
            <div
              className={`p-3 rounded-lg text-xs leading-relaxed flex items-center gap-2 ${
                statusMessage.ok
                  ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60'
                  : 'bg-rose-50 dark:bg-rose-950/30 text-rose-800 dark:text-rose-300 border border-rose-200 dark:border-rose-800/60'
              }`}
            >
              {statusMessage.ok ? (
                <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 flex-shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 flex-shrink-0" />
              )}
              <span>{statusMessage.text}</span>
            </div>
          )}

          {/* Configuration Inputs */}
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1 text-start">
                {isArabic ? 'رابط مشروع Supabase (Project URL)' : 'Project URL'}
              </label>
              <input
                type="text"
                dir="ltr"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://xyzcompany.supabase.co"
                className="w-full px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 text-xs font-mono focus:outline-none focus:ring-1 focus:ring-zinc-900 dark:focus:ring-zinc-100 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1 text-start">
                {isArabic ? 'مفتاح الوصول العام (Anon Public Key)' : 'Anon Public Key'}
              </label>
              <input
                type="password"
                dir="ltr"
                value={anonKey}
                onChange={(e) => setAnonKey(e.target.value)}
                placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6..."
                className="w-full px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 text-xs font-mono focus:outline-none focus:ring-1 focus:ring-zinc-900 dark:focus:ring-zinc-100 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100"
              />
            </div>
          </div>

          {/* Quick Action Buttons */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleTestAndSave}
                disabled={isTesting}
                className="btn-tactile-primary px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
              >
                {isTesting ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                <span>{isArabic ? 'حفظ واختبار الاتصال' : 'Save & Test'}</span>
              </button>

              {isConnected && (
                <button
                  type="button"
                  onClick={handleDisconnect}
                  className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 cursor-pointer"
                >
                  {isArabic ? 'فصل الاتصال' : 'Disconnect'}
                </button>
              )}
            </div>

            {isConnected && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleSyncLocalToCloud}
                  disabled={isSyncing || isPulling}
                  className="btn-tactile-secondary px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-40 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800/80 bg-emerald-50/50 dark:bg-emerald-950/30"
                >
                  <RefreshCw className={`w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 ${isSyncing ? 'animate-spin' : ''}`} />
                  <span>{isArabic ? 'رفع البيانات للسحابة' : 'Upload to Cloud'}</span>
                </button>

                <button
                  type="button"
                  onClick={handlePullFromCloud}
                  disabled={isSyncing || isPulling}
                  className="btn-tactile-secondary px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-40 text-blue-800 dark:text-blue-300 border-blue-300 dark:border-blue-800/80 bg-blue-50/50 dark:bg-blue-950/30"
                >
                  <RefreshCw className={`w-3.5 h-3.5 text-blue-600 dark:text-blue-400 ${isPulling ? 'animate-spin' : ''}`} />
                  <span>{isArabic ? 'سحب البيانات من السحابة' : 'Pull from Cloud'}</span>
                </button>
              </div>
            )}
          </div>

          {/* Collapsible SQL Schema Viewer */}
          <div className="pt-2 border-t border-zinc-100 dark:border-zinc-800">
            <div className="flex items-center justify-between text-xs">
              <button
                type="button"
                onClick={() => setShowSql(!showSql)}
                className="text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 font-semibold cursor-pointer flex items-center gap-1"
              >
                <span>{showSql ? '▼' : '▶'}</span>
                <span>{isArabic ? 'كود إنشاء الجداول في Supabase (SQL Migration)' : 'View Database SQL Schema'}</span>
              </button>

              <button
                type="button"
                onClick={handleCopySql}
                className="btn-tactile-secondary px-2.5 py-1 rounded text-[11px] font-medium flex items-center gap-1 cursor-pointer"
              >
                {copiedSql ? <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" /> : <Copy className="w-3 h-3 text-zinc-500 dark:text-zinc-400" />}
                <span>{copiedSql ? (isArabic ? 'تم النسخ!' : 'Copied!') : (isArabic ? 'نسخ SQL' : 'Copy SQL')}</span>
              </button>
            </div>

            {showSql && (
              <div className="mt-2 relative">
                <pre
                  dir="ltr"
                  className="p-3 rounded-lg bg-zinc-950 text-zinc-200 font-mono text-[11px] leading-relaxed overflow-x-auto max-h-48 border border-zinc-800"
                >
                  {SQL_MIGRATION_SNIPPET}
                </pre>
                <p className="text-[10px] text-zinc-400 mt-1">
                  {isArabic
                    ? '💡 الصق هذا الكود في Supabase SQL Editor لإنشاء الجداول وسياسات RLS بضغطة زر واحدة.'
                    : 'Paste this in your Supabase SQL Editor to initialize tables and RLS.'}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-2.5 bg-zinc-50/50 dark:bg-zinc-900/50 border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-between text-xs">
          <a
            href="https://supabase.com/dashboard"
            target="_blank"
            rel="noreferrer"
            className="text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 inline-flex items-center gap-1 font-medium"
          >
            <span>Supabase Dashboard</span>
            <ExternalLink className="w-3 h-3" />
          </a>

          <button
            onClick={onClose}
            className="btn-tactile-secondary px-3 py-1.5 text-xs font-semibold rounded-lg cursor-pointer"
          >
            {isArabic ? 'إغلاق' : 'Close'}
          </button>
        </div>
      </div>
    </div>
  );
};
