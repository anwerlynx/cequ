-- ==============================================================================
-- cequ AI Study Platform - Complete Supabase Database Migration
-- Target Project: https://jwnmdlwxmpnhbhwrkudh.supabase.co
-- ==============================================================================

-- 1. COURSES TABLE
CREATE TABLE IF NOT EXISTS public.courses (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    description TEXT DEFAULT '',
    color TEXT DEFAULT '#4F46E5',
    icon_name TEXT DEFAULT 'BookOpen',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. LECTURES TABLE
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
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. QUIZ ATTEMPTS TABLE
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
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. STUDY TASKS TABLE
CREATE TABLE IF NOT EXISTS public.study_tasks (
    id TEXT PRIMARY KEY,
    day TEXT NOT NULL,
    subject_id TEXT REFERENCES public.courses(id) ON DELETE SET NULL,
    quiz_id TEXT REFERENCES public.lectures(id) ON DELETE SET NULL,
    title TEXT NOT NULL,
    target_questions INT DEFAULT 0,
    completed BOOLEAN DEFAULT false,
    time_estimated_minutes INT DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. ENABLE ROW LEVEL SECURITY (RLS)
ALTER TABLE public.courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lectures ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quiz_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_tasks ENABLE ROW LEVEL SECURITY;

-- 6. GRANT FULL DATA API ACCESS TO ANON & AUTHENTICATED ROLES
GRANT ALL ON public.courses TO anon, authenticated;
GRANT ALL ON public.lectures TO anon, authenticated;
GRANT ALL ON public.quiz_attempts TO anon, authenticated;
GRANT ALL ON public.study_tasks TO anon, authenticated;

-- 7. RLS POLICIES FOR SECURE CLIENT-SIDE READ/WRITE
DROP POLICY IF EXISTS "Allow public all access on courses" ON public.courses;
CREATE POLICY "Allow public all access on courses" ON public.courses FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow public all access on lectures" ON public.lectures;
CREATE POLICY "Allow public all access on lectures" ON public.lectures FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow public all access on quiz_attempts" ON public.quiz_attempts;
CREATE POLICY "Allow public all access on quiz_attempts" ON public.quiz_attempts FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow public all access on study_tasks" ON public.study_tasks;
CREATE POLICY "Allow public all access on study_tasks" ON public.study_tasks FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
