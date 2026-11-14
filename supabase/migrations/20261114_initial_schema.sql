-- =========================================================
-- cequ AI Study & Quiz Platform — Supabase Database Schema
-- =========================================================

-- 1. Courses / Subjects Table
CREATE TABLE IF NOT EXISTS public.courses (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    description TEXT DEFAULT '',
    color TEXT DEFAULT '#4F46E5',
    icon_name TEXT DEFAULT 'BookOpen',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Lectures / Quizzes Table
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

-- Index for fast lookup by course
CREATE INDEX IF NOT EXISTS idx_lectures_course_id ON public.lectures(course_id);

-- 3. Quiz Attempts & Mistakes Bank Table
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

-- Index for attempts lookup
CREATE INDEX IF NOT EXISTS idx_quiz_attempts_quiz_id ON public.quiz_attempts(quiz_id);

-- 4. Enable Row Level Security (RLS) with Public Anon Access
ALTER TABLE public.courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lectures ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quiz_attempts ENABLE ROW LEVEL SECURITY;

-- Permissive policies for client-side direct access
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies WHERE tablename = 'courses' AND policyname = 'Allow public full access on courses'
    ) THEN
        CREATE POLICY "Allow public full access on courses" ON public.courses
            FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_policies WHERE tablename = 'lectures' AND policyname = 'Allow public full access on lectures'
    ) THEN
        CREATE POLICY "Allow public full access on lectures" ON public.lectures
            FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_policies WHERE tablename = 'quiz_attempts' AND policyname = 'Allow public full access on quiz_attempts'
    ) THEN
        CREATE POLICY "Allow public full access on quiz_attempts" ON public.quiz_attempts
            FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
    END IF;
END $$;
