-- ==============================================================================
-- cequ AI Study Platform - Multi-User & Multi-Device Isolation Migration
-- Run this in Supabase SQL Editor: https://supabase.com/dashboard/project/jwnmdlwxmpnhbhwrkudh/sql/new
-- ==============================================================================

-- 1. ADD user_id COLUMN TO ALL TABLES (References auth.users)
ALTER TABLE public.courses 
  ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE DEFAULT auth.uid();

ALTER TABLE public.lectures 
  ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE DEFAULT auth.uid();

ALTER TABLE public.quiz_attempts 
  ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE DEFAULT auth.uid();

ALTER TABLE public.study_tasks 
  ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE DEFAULT auth.uid();

-- 2. CREATE PERFORMANCE INDEXES FOR MULTI-TENANT FILTERING
CREATE INDEX IF NOT EXISTS idx_courses_user_id ON public.courses(user_id);
CREATE INDEX IF NOT EXISTS idx_lectures_user_id ON public.lectures(user_id);
CREATE INDEX IF NOT EXISTS idx_quiz_attempts_user_id ON public.quiz_attempts(user_id);
CREATE INDEX IF NOT EXISTS idx_study_tasks_user_id ON public.study_tasks(user_id);

-- 3. ENABLE ROW LEVEL SECURITY (RLS)
ALTER TABLE public.courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lectures ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quiz_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_tasks ENABLE ROW LEVEL SECURITY;

-- 4. GRANT PERMISSIONS TO ROLES
GRANT ALL ON public.courses TO anon, authenticated;
GRANT ALL ON public.lectures TO anon, authenticated;
GRANT ALL ON public.quiz_attempts TO anon, authenticated;
GRANT ALL ON public.study_tasks TO anon, authenticated;

-- 5. SECURE RLS POLICIES FOR USER ISOLATION
-- Users can only read, insert, update, and delete their own data, while public starter items (user_id IS NULL) are readable by all.

-- Courses Policies
DROP POLICY IF EXISTS "Allow public all access on courses" ON public.courses;
DROP POLICY IF EXISTS "Users can manage own courses" ON public.courses;
CREATE POLICY "Users can manage own courses" ON public.courses
  FOR ALL TO anon, authenticated
  USING (user_id IS NULL OR user_id = (SELECT auth.uid()))
  WITH CHECK (user_id IS NULL OR user_id = (SELECT auth.uid()));

-- Lectures Policies
DROP POLICY IF EXISTS "Allow public all access on lectures" ON public.lectures;
DROP POLICY IF EXISTS "Users can manage own lectures" ON public.lectures;
CREATE POLICY "Users can manage own lectures" ON public.lectures
  FOR ALL TO anon, authenticated
  USING (user_id IS NULL OR user_id = (SELECT auth.uid()))
  WITH CHECK (user_id IS NULL OR user_id = (SELECT auth.uid()));

-- Quiz Attempts Policies
DROP POLICY IF EXISTS "Allow public all access on quiz_attempts" ON public.quiz_attempts;
DROP POLICY IF EXISTS "Users can manage own quiz_attempts" ON public.quiz_attempts;
CREATE POLICY "Users can manage own quiz_attempts" ON public.quiz_attempts
  FOR ALL TO anon, authenticated
  USING (user_id IS NULL OR user_id = (SELECT auth.uid()))
  WITH CHECK (user_id IS NULL OR user_id = (SELECT auth.uid()));

-- Study Tasks Policies
DROP POLICY IF EXISTS "Allow public all access on study_tasks" ON public.study_tasks;
DROP POLICY IF EXISTS "Users can manage own study_tasks" ON public.study_tasks;
CREATE POLICY "Users can manage own study_tasks" ON public.study_tasks
  FOR ALL TO anon, authenticated
  USING (user_id IS NULL OR user_id = (SELECT auth.uid()))
  WITH CHECK (user_id IS NULL OR user_id = (SELECT auth.uid()));
