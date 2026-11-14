-- ==============================================================================
-- cequ AI Study Platform - Strict Multi-User Isolation & RLS Security Migration
-- Supabase Project: https://jwnmdlwxmpnhbhwrkudh.supabase.co (cpu)
-- ==============================================================================

-- 1. COURSES TABLE
ALTER TABLE public.courses 
  ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE DEFAULT auth.uid();

-- If any legacy row had NULL user_id, set it to the first active user before NOT NULL
DO $$
DECLARE
  first_user_id UUID;
BEGIN
  SELECT id INTO first_user_id FROM auth.users ORDER BY created_at ASC LIMIT 1;
  IF first_user_id IS NOT NULL THEN
    UPDATE public.courses SET user_id = first_user_id WHERE user_id IS NULL;
  END IF;
END $$;

ALTER TABLE public.courses ALTER COLUMN user_id SET NOT NULL;
ALTER TABLE public.courses ALTER COLUMN user_id SET DEFAULT auth.uid();
CREATE INDEX IF NOT EXISTS idx_courses_user_id ON public.courses(user_id);


-- 2. LECTURES TABLE
ALTER TABLE public.lectures 
  ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE DEFAULT auth.uid();

DO $$
DECLARE
  first_user_id UUID;
BEGIN
  SELECT id INTO first_user_id FROM auth.users ORDER BY created_at ASC LIMIT 1;
  IF first_user_id IS NOT NULL THEN
    UPDATE public.lectures SET user_id = first_user_id WHERE user_id IS NULL;
  END IF;
END $$;

ALTER TABLE public.lectures ALTER COLUMN user_id SET NOT NULL;
ALTER TABLE public.lectures ALTER COLUMN user_id SET DEFAULT auth.uid();
CREATE INDEX IF NOT EXISTS idx_lectures_user_id ON public.lectures(user_id);


-- 3. QUIZZES TABLE (Stand-alone or direct quiz definitions)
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

DO $$
DECLARE
  first_user_id UUID;
BEGIN
  SELECT id INTO first_user_id FROM auth.users ORDER BY created_at ASC LIMIT 1;
  IF first_user_id IS NOT NULL THEN
    UPDATE public.quizzes SET user_id = first_user_id WHERE user_id IS NULL;
  END IF;
END $$;

ALTER TABLE public.quizzes ALTER COLUMN user_id SET NOT NULL;
ALTER TABLE public.quizzes ALTER COLUMN user_id SET DEFAULT auth.uid();
CREATE INDEX IF NOT EXISTS idx_quizzes_user_id ON public.quizzes(user_id);


-- 4. MISTAKES TABLE (Targeted mistakes bank for re-testing)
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

DO $$
DECLARE
  first_user_id UUID;
BEGIN
  SELECT id INTO first_user_id FROM auth.users ORDER BY created_at ASC LIMIT 1;
  IF first_user_id IS NOT NULL THEN
    UPDATE public.mistakes SET user_id = first_user_id WHERE user_id IS NULL;
  END IF;
END $$;

ALTER TABLE public.mistakes ALTER COLUMN user_id SET NOT NULL;
ALTER TABLE public.mistakes ALTER COLUMN user_id SET DEFAULT auth.uid();
CREATE INDEX IF NOT EXISTS idx_mistakes_user_id ON public.mistakes(user_id);


-- 5. QUIZ ATTEMPTS TABLE
ALTER TABLE public.quiz_attempts 
  ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE DEFAULT auth.uid();

DO $$
DECLARE
  first_user_id UUID;
BEGIN
  SELECT id INTO first_user_id FROM auth.users ORDER BY created_at ASC LIMIT 1;
  IF first_user_id IS NOT NULL THEN
    UPDATE public.quiz_attempts SET user_id = first_user_id WHERE user_id IS NULL;
  END IF;
END $$;

ALTER TABLE public.quiz_attempts ALTER COLUMN user_id SET NOT NULL;
ALTER TABLE public.quiz_attempts ALTER COLUMN user_id SET DEFAULT auth.uid();
CREATE INDEX IF NOT EXISTS idx_quiz_attempts_user_id ON public.quiz_attempts(user_id);


-- 6. STUDY TASKS TABLE
ALTER TABLE public.study_tasks 
  ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE DEFAULT auth.uid();

DO $$
DECLARE
  first_user_id UUID;
BEGIN
  SELECT id INTO first_user_id FROM auth.users ORDER BY created_at ASC LIMIT 1;
  IF first_user_id IS NOT NULL THEN
    UPDATE public.study_tasks SET user_id = first_user_id WHERE user_id IS NULL;
  END IF;
END $$;

ALTER TABLE public.study_tasks ALTER COLUMN user_id SET NOT NULL;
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


-- ==============================================================================
-- 8. CLEAN UP OLD PERMISSIVE / INSECURE POLICIES
-- ==============================================================================
DROP POLICY IF EXISTS "Allow public full access on courses" ON public.courses;
DROP POLICY IF EXISTS "Allow public all access on courses" ON public.courses;
DROP POLICY IF EXISTS "Users can manage own courses" ON public.courses;
DROP POLICY IF EXISTS "courses_select_policy" ON public.courses;
DROP POLICY IF EXISTS "courses_insert_policy" ON public.courses;
DROP POLICY IF EXISTS "courses_update_policy" ON public.courses;
DROP POLICY IF EXISTS "courses_delete_policy" ON public.courses;

DROP POLICY IF EXISTS "Allow public full access on lectures" ON public.lectures;
DROP POLICY IF EXISTS "Allow public all access on lectures" ON public.lectures;
DROP POLICY IF EXISTS "Users can manage own lectures" ON public.lectures;
DROP POLICY IF EXISTS "lectures_select_policy" ON public.lectures;
DROP POLICY IF EXISTS "lectures_insert_policy" ON public.lectures;
DROP POLICY IF EXISTS "lectures_update_policy" ON public.lectures;
DROP POLICY IF EXISTS "lectures_delete_policy" ON public.lectures;

DROP POLICY IF EXISTS "quizzes_select_policy" ON public.quizzes;
DROP POLICY IF EXISTS "quizzes_insert_policy" ON public.quizzes;
DROP POLICY IF EXISTS "quizzes_update_policy" ON public.quizzes;
DROP POLICY IF EXISTS "quizzes_delete_policy" ON public.quizzes;

DROP POLICY IF EXISTS "mistakes_select_policy" ON public.mistakes;
DROP POLICY IF EXISTS "mistakes_insert_policy" ON public.mistakes;
DROP POLICY IF EXISTS "mistakes_update_policy" ON public.mistakes;
DROP POLICY IF EXISTS "mistakes_delete_policy" ON public.mistakes;

DROP POLICY IF EXISTS "Allow public full access on quiz_attempts" ON public.quiz_attempts;
DROP POLICY IF EXISTS "Allow public all access on quiz_attempts" ON public.quiz_attempts;
DROP POLICY IF EXISTS "Users can manage own quiz_attempts" ON public.quiz_attempts;
DROP POLICY IF EXISTS "quiz_attempts_select_policy" ON public.quiz_attempts;
DROP POLICY IF EXISTS "quiz_attempts_insert_policy" ON public.quiz_attempts;
DROP POLICY IF EXISTS "quiz_attempts_update_policy" ON public.quiz_attempts;
DROP POLICY IF EXISTS "quiz_attempts_delete_policy" ON public.quiz_attempts;

DROP POLICY IF EXISTS "Allow public all access on study_tasks" ON public.study_tasks;
DROP POLICY IF EXISTS "Users can manage own study_tasks" ON public.study_tasks;
DROP POLICY IF EXISTS "study_tasks_select_policy" ON public.study_tasks;
DROP POLICY IF EXISTS "study_tasks_insert_policy" ON public.study_tasks;
DROP POLICY IF EXISTS "study_tasks_update_policy" ON public.study_tasks;
DROP POLICY IF EXISTS "study_tasks_delete_policy" ON public.study_tasks;


-- ==============================================================================
-- 9. STRICT RLS POLICIES ENFORCING (SELECT auth.uid()) = user_id
-- (Optimized per Supabase Best Practices: subquery cached, zero row-level leak)
-- ==============================================================================

-- A. COURSES
CREATE POLICY "courses_select_policy" ON public.courses
  FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);

CREATE POLICY "courses_insert_policy" ON public.courses
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY "courses_update_policy" ON public.courses
  FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY "courses_delete_policy" ON public.courses
  FOR DELETE TO authenticated
  USING ((SELECT auth.uid()) = user_id);


-- B. LECTURES
CREATE POLICY "lectures_select_policy" ON public.lectures
  FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);

CREATE POLICY "lectures_insert_policy" ON public.lectures
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY "lectures_update_policy" ON public.lectures
  FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY "lectures_delete_policy" ON public.lectures
  FOR DELETE TO authenticated
  USING ((SELECT auth.uid()) = user_id);


-- C. QUIZZES
CREATE POLICY "quizzes_select_policy" ON public.quizzes
  FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);

CREATE POLICY "quizzes_insert_policy" ON public.quizzes
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY "quizzes_update_policy" ON public.quizzes
  FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY "quizzes_delete_policy" ON public.quizzes
  FOR DELETE TO authenticated
  USING ((SELECT auth.uid()) = user_id);


-- D. MISTAKES
CREATE POLICY "mistakes_select_policy" ON public.mistakes
  FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);

CREATE POLICY "mistakes_insert_policy" ON public.mistakes
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY "mistakes_update_policy" ON public.mistakes
  FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY "mistakes_delete_policy" ON public.mistakes
  FOR DELETE TO authenticated
  USING ((SELECT auth.uid()) = user_id);


-- E. QUIZ ATTEMPTS
CREATE POLICY "quiz_attempts_select_policy" ON public.quiz_attempts
  FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);

CREATE POLICY "quiz_attempts_insert_policy" ON public.quiz_attempts
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY "quiz_attempts_update_policy" ON public.quiz_attempts
  FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY "quiz_attempts_delete_policy" ON public.quiz_attempts
  FOR DELETE TO authenticated
  USING ((SELECT auth.uid()) = user_id);


-- F. STUDY TASKS
CREATE POLICY "study_tasks_select_policy" ON public.study_tasks
  FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);

CREATE POLICY "study_tasks_insert_policy" ON public.study_tasks
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY "study_tasks_update_policy" ON public.study_tasks
  FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY "study_tasks_delete_policy" ON public.study_tasks
  FOR DELETE TO authenticated
  USING ((SELECT auth.uid()) = user_id);


-- ==============================================================================
-- 10. ROLE PERMISSIONS
-- ==============================================================================
-- Block unauthenticated public access
REVOKE ALL ON public.courses FROM anon;
REVOKE ALL ON public.lectures FROM anon;
REVOKE ALL ON public.quizzes FROM anon;
REVOKE ALL ON public.mistakes FROM anon;
REVOKE ALL ON public.quiz_attempts FROM anon;
REVOKE ALL ON public.study_tasks FROM anon;

-- Grant authenticated users full CRUD subject to RLS
GRANT SELECT, INSERT, UPDATE, DELETE ON public.courses TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.lectures TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.quizzes TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.mistakes TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.quiz_attempts TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.study_tasks TO authenticated;

-- Service role has bypass for maintenance
GRANT ALL ON public.courses TO service_role;
GRANT ALL ON public.lectures TO service_role;
GRANT ALL ON public.quizzes TO service_role;
GRANT ALL ON public.mistakes TO service_role;
GRANT ALL ON public.quiz_attempts TO service_role;
GRANT ALL ON public.study_tasks TO service_role;


-- ==============================================================================
-- 11. REALTIME REPLICA IDENTITY (OPTIONAL BUT RECOMMENDED)
-- ==============================================================================
ALTER TABLE public.courses REPLICA IDENTITY FULL;
ALTER TABLE public.lectures REPLICA IDENTITY FULL;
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
