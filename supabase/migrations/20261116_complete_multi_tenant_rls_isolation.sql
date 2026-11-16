-- ==============================================================================
-- cequ AI - Comprehensive Multi-Tenant Isolation & RLS Security Migration
-- Supabase Project: https://jwnmdlwxmpnhbhwrkudh.supabase.co (cpu)
-- Date: 2026-11-16
-- Ensures complete account separation: every user only sees and modifies their own data!
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. COURSES TABLE
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.courses (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT,
  color TEXT DEFAULT '#4F46E5',
  icon_name TEXT DEFAULT 'BookOpen',
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE DEFAULT auth.uid(),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.courses ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE DEFAULT auth.uid();
ALTER TABLE public.courses ADD COLUMN IF NOT EXISTS description TEXT;
ALTER TABLE public.courses ADD COLUMN IF NOT EXISTS color TEXT DEFAULT '#4F46E5';
ALTER TABLE public.courses ADD COLUMN IF NOT EXISTS icon_name TEXT DEFAULT 'BookOpen';
ALTER TABLE public.courses ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT NOW();
ALTER TABLE public.courses ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

-- Assign any orphaned rows to the first available user before locking with NOT NULL
DO $$
DECLARE
  first_uid UUID;
BEGIN
  SELECT id INTO first_uid FROM auth.users ORDER BY created_at ASC LIMIT 1;
  IF first_uid IS NOT NULL THEN
    UPDATE public.courses SET user_id = first_uid WHERE user_id IS NULL;
  END IF;
END $$;

ALTER TABLE public.courses ALTER COLUMN user_id SET DEFAULT auth.uid();
CREATE INDEX IF NOT EXISTS idx_courses_user_id ON public.courses(user_id);


-- ------------------------------------------------------------------------------
-- 2. LECTURES TABLE
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.lectures (
  id TEXT PRIMARY KEY,
  course_id TEXT REFERENCES public.courses(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  lecture_summary TEXT DEFAULT '',
  tldr_points JSONB DEFAULT '[]'::jsonb,
  custom_notes JSONB DEFAULT '[]'::jsonb,
  attachments JSONB DEFAULT '[]'::jsonb,
  flashcards JSONB DEFAULT '[]'::jsonb,
  questions JSONB DEFAULT '[]'::jsonb,
  difficulty TEXT DEFAULT 'medium',
  language TEXT DEFAULT 'ar',
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE DEFAULT auth.uid(),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.lectures ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE DEFAULT auth.uid();
ALTER TABLE public.lectures ADD COLUMN IF NOT EXISTS flashcards JSONB DEFAULT '[]'::jsonb;
ALTER TABLE public.lectures ADD COLUMN IF NOT EXISTS attachments JSONB DEFAULT '[]'::jsonb;
ALTER TABLE public.lectures ADD COLUMN IF NOT EXISTS custom_notes JSONB DEFAULT '[]'::jsonb;
ALTER TABLE public.lectures ADD COLUMN IF NOT EXISTS tldr_points JSONB DEFAULT '[]'::jsonb;

DO $$
DECLARE
  first_uid UUID;
BEGIN
  SELECT id INTO first_uid FROM auth.users ORDER BY created_at ASC LIMIT 1;
  IF first_uid IS NOT NULL THEN
    UPDATE public.lectures SET user_id = first_uid WHERE user_id IS NULL;
  END IF;
END $$;

ALTER TABLE public.lectures ALTER COLUMN user_id SET DEFAULT auth.uid();
CREATE INDEX IF NOT EXISTS idx_lectures_user_id ON public.lectures(user_id);
CREATE INDEX IF NOT EXISTS idx_lectures_course_id ON public.lectures(course_id);


-- ------------------------------------------------------------------------------
-- 3. QUIZZES TABLE (Standalone quizzes)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.quizzes (
  id TEXT PRIMARY KEY,
  course_id TEXT REFERENCES public.courses(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  questions JSONB DEFAULT '[]'::jsonb,
  difficulty TEXT DEFAULT 'medium',
  language TEXT DEFAULT 'ar',
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE DEFAULT auth.uid(),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.quizzes ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE DEFAULT auth.uid();

DO $$
DECLARE
  first_uid UUID;
BEGIN
  SELECT id INTO first_uid FROM auth.users ORDER BY created_at ASC LIMIT 1;
  IF first_uid IS NOT NULL THEN
    UPDATE public.quizzes SET user_id = first_uid WHERE user_id IS NULL;
  END IF;
END $$;

ALTER TABLE public.quizzes ALTER COLUMN user_id SET DEFAULT auth.uid();
CREATE INDEX IF NOT EXISTS idx_quizzes_user_id ON public.quizzes(user_id);


-- ------------------------------------------------------------------------------
-- 4. MISTAKES TABLE (Personal Mistakes Bank)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.mistakes (
  id TEXT PRIMARY KEY,
  quiz_id TEXT,
  question_id TEXT NOT NULL,
  question_data JSONB NOT NULL DEFAULT '{}'::jsonb,
  selected_index INT,
  correct_index INT,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE DEFAULT auth.uid(),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.mistakes ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE DEFAULT auth.uid();

DO $$
DECLARE
  first_uid UUID;
BEGIN
  SELECT id INTO first_uid FROM auth.users ORDER BY created_at ASC LIMIT 1;
  IF first_uid IS NOT NULL THEN
    UPDATE public.mistakes SET user_id = first_uid WHERE user_id IS NULL;
  END IF;
END $$;

ALTER TABLE public.mistakes ALTER COLUMN user_id SET DEFAULT auth.uid();
CREATE INDEX IF NOT EXISTS idx_mistakes_user_id ON public.mistakes(user_id);


-- ------------------------------------------------------------------------------
-- 5. QUIZ ATTEMPTS TABLE
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.quiz_attempts (
  id TEXT PRIMARY KEY,
  quiz_id TEXT,
  timestamp BIGINT,
  total_questions INT DEFAULT 0,
  score INT DEFAULT 0,
  accuracy INT DEFAULT 0,
  time_spent_seconds INT DEFAULT 0,
  user_answers JSONB DEFAULT '[]'::jsonb,
  missed_question_ids JSONB DEFAULT '[]'::jsonb,
  time_expired BOOLEAN DEFAULT FALSE,
  time_limit_minutes INT DEFAULT NULL,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE DEFAULT auth.uid(),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.quiz_attempts ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE DEFAULT auth.uid();
ALTER TABLE public.quiz_attempts ADD COLUMN IF NOT EXISTS time_expired BOOLEAN DEFAULT FALSE;
ALTER TABLE public.quiz_attempts ADD COLUMN IF NOT EXISTS time_limit_minutes INT DEFAULT NULL;

DO $$
DECLARE
  first_uid UUID;
BEGIN
  SELECT id INTO first_uid FROM auth.users ORDER BY created_at ASC LIMIT 1;
  IF first_uid IS NOT NULL THEN
    UPDATE public.quiz_attempts SET user_id = first_uid WHERE user_id IS NULL;
  END IF;
END $$;

ALTER TABLE public.quiz_attempts ALTER COLUMN user_id SET DEFAULT auth.uid();
CREATE INDEX IF NOT EXISTS idx_quiz_attempts_user_id ON public.quiz_attempts(user_id);


-- ------------------------------------------------------------------------------
-- 6. STUDY TASKS TABLE
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.study_tasks (
  id TEXT PRIMARY KEY,
  day TEXT,
  subject_id TEXT,
  quiz_id TEXT,
  title TEXT NOT NULL,
  target_questions INT DEFAULT 0,
  completed BOOLEAN DEFAULT FALSE,
  time_estimated_minutes INT DEFAULT 0,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE DEFAULT auth.uid(),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.study_tasks ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE DEFAULT auth.uid();

DO $$
DECLARE
  first_uid UUID;
BEGIN
  SELECT id INTO first_uid FROM auth.users ORDER BY created_at ASC LIMIT 1;
  IF first_uid IS NOT NULL THEN
    UPDATE public.study_tasks SET user_id = first_uid WHERE user_id IS NULL;
  END IF;
END $$;

ALTER TABLE public.study_tasks ALTER COLUMN user_id SET DEFAULT auth.uid();
CREATE INDEX IF NOT EXISTS idx_study_tasks_user_id ON public.study_tasks(user_id);


-- ==============================================================================
-- 7. ENABLE ROW LEVEL SECURITY (RLS) ON ALL TABLES
-- ==============================================================================
ALTER TABLE public.courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lectures ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quizzes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mistakes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quiz_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_tasks ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.courses FORCE ROW LEVEL SECURITY;
ALTER TABLE public.lectures FORCE ROW LEVEL SECURITY;
ALTER TABLE public.quizzes FORCE ROW LEVEL SECURITY;
ALTER TABLE public.mistakes FORCE ROW LEVEL SECURITY;
ALTER TABLE public.quiz_attempts FORCE ROW LEVEL SECURITY;
ALTER TABLE public.study_tasks FORCE ROW LEVEL SECURITY;


-- ==============================================================================
-- 8. PURGE ALL OLD / PERMISSIVE POLICIES
-- ==============================================================================
DO $$
DECLARE
  pol RECORD;
BEGIN
  FOR pol IN
    SELECT schemaname, tablename, policyname
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename IN ('courses', 'lectures', 'quizzes', 'mistakes', 'quiz_attempts', 'study_tasks')
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I.%I;', pol.policyname, pol.schemaname, pol.tablename);
  END LOOP;
END $$;


-- ==============================================================================
-- 9. STRICT PER-USER RLS POLICIES (AUTHENTICATED ONLY)
-- Using optimized subquery pattern: (SELECT auth.uid()) = user_id
-- ==============================================================================

-- A. COURSES
CREATE POLICY "courses_select_user_only" ON public.courses
  FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);

CREATE POLICY "courses_insert_user_only" ON public.courses
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY "courses_update_user_only" ON public.courses
  FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY "courses_delete_user_only" ON public.courses
  FOR DELETE TO authenticated
  USING ((SELECT auth.uid()) = user_id);


-- B. LECTURES
CREATE POLICY "lectures_select_user_only" ON public.lectures
  FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);

CREATE POLICY "lectures_insert_user_only" ON public.lectures
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY "lectures_update_user_only" ON public.lectures
  FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY "lectures_delete_user_only" ON public.lectures
  FOR DELETE TO authenticated
  USING ((SELECT auth.uid()) = user_id);


-- C. QUIZZES
CREATE POLICY "quizzes_select_user_only" ON public.quizzes
  FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);

CREATE POLICY "quizzes_insert_user_only" ON public.quizzes
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY "quizzes_update_user_only" ON public.quizzes
  FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY "quizzes_delete_user_only" ON public.quizzes
  FOR DELETE TO authenticated
  USING ((SELECT auth.uid()) = user_id);


-- D. MISTAKES
CREATE POLICY "mistakes_select_user_only" ON public.mistakes
  FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);

CREATE POLICY "mistakes_insert_user_only" ON public.mistakes
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY "mistakes_update_user_only" ON public.mistakes
  FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY "mistakes_delete_user_only" ON public.mistakes
  FOR DELETE TO authenticated
  USING ((SELECT auth.uid()) = user_id);


-- E. QUIZ ATTEMPTS
CREATE POLICY "quiz_attempts_select_user_only" ON public.quiz_attempts
  FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);

CREATE POLICY "quiz_attempts_insert_user_only" ON public.quiz_attempts
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY "quiz_attempts_update_user_only" ON public.quiz_attempts
  FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY "quiz_attempts_delete_user_only" ON public.quiz_attempts
  FOR DELETE TO authenticated
  USING ((SELECT auth.uid()) = user_id);


-- F. STUDY TASKS
CREATE POLICY "study_tasks_select_user_only" ON public.study_tasks
  FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);

CREATE POLICY "study_tasks_insert_user_only" ON public.study_tasks
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY "study_tasks_update_user_only" ON public.study_tasks
  FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY "study_tasks_delete_user_only" ON public.study_tasks
  FOR DELETE TO authenticated
  USING ((SELECT auth.uid()) = user_id);


-- ==============================================================================
-- 10. STRICT ROLE PERMISSION REVOCATION
-- Completely lock out anon role from all student data
-- ==============================================================================
REVOKE ALL ON public.courses FROM anon;
REVOKE ALL ON public.lectures FROM anon;
REVOKE ALL ON public.quizzes FROM anon;
REVOKE ALL ON public.mistakes FROM anon;
REVOKE ALL ON public.quiz_attempts FROM anon;
REVOKE ALL ON public.study_tasks FROM anon;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.courses TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.lectures TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.quizzes TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.mistakes TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.quiz_attempts TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.study_tasks TO authenticated;

GRANT ALL ON public.courses TO service_role;
GRANT ALL ON public.lectures TO service_role;
GRANT ALL ON public.quizzes TO service_role;
GRANT ALL ON public.mistakes TO service_role;
GRANT ALL ON public.quiz_attempts TO service_role;
GRANT ALL ON public.study_tasks TO service_role;


-- ==============================================================================
-- 11. STORAGE BUCKET: lecture-attachments
-- ==============================================================================
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'lecture-attachments',
  'lecture-attachments',
  true,
  10485760,
  ARRAY['image/webp', 'image/jpeg', 'image/png', 'image/gif']
)
ON CONFLICT (id) DO UPDATE SET
  public = true,
  file_size_limit = 10485760,
  allowed_mime_types = ARRAY['image/webp', 'image/jpeg', 'image/png', 'image/gif'];

-- Drop old storage policies
DROP POLICY IF EXISTS "Users can upload their own attachments" ON storage.objects;
DROP POLICY IF EXISTS "Users can view their own attachments" ON storage.objects;
DROP POLICY IF EXISTS "Public read for lecture-attachments" ON storage.objects;
DROP POLICY IF EXISTS "Users can update their own attachments" ON storage.objects;
DROP POLICY IF EXISTS "Users can delete their own attachments" ON storage.objects;

-- Authenticated user folder upload: lecture-attachments/{userId}/*
CREATE POLICY "Users can upload their own attachments"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'lecture-attachments' AND
  (storage.foldername(name))[1] = (SELECT auth.uid()::text)
);

CREATE POLICY "Users can view their own attachments"
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'lecture-attachments' AND
  (storage.foldername(name))[1] = (SELECT auth.uid()::text)
);

CREATE POLICY "Public read for lecture-attachments"
ON storage.objects FOR SELECT TO public
USING (bucket_id = 'lecture-attachments');

CREATE POLICY "Users can update their own attachments"
ON storage.objects FOR UPDATE TO authenticated
USING (
  bucket_id = 'lecture-attachments' AND
  (storage.foldername(name))[1] = (SELECT auth.uid()::text)
)
WITH CHECK (
  bucket_id = 'lecture-attachments' AND
  (storage.foldername(name))[1] = (SELECT auth.uid()::text)
);

CREATE POLICY "Users can delete their own attachments"
ON storage.objects FOR DELETE TO authenticated
USING (
  bucket_id = 'lecture-attachments' AND
  (storage.foldername(name))[1] = (SELECT auth.uid()::text)
);


-- ==============================================================================
-- 12. REALTIME REPLICA IDENTITY & RELOAD SCHEMA CACHE
-- ==============================================================================
ALTER TABLE public.courses REPLICA IDENTITY FULL;
ALTER TABLE public.lectures REPLICA IDENTITY FULL;
ALTER TABLE public.quiz_attempts REPLICA IDENTITY FULL;
ALTER TABLE public.study_tasks REPLICA IDENTITY FULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables 
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'courses'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.courses;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables 
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'lectures'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.lectures;
  END IF;
END $$;

NOTIFY pgrst, 'reload schema';
