-- ==============================================================================
-- cequ AI - Shared Lectures & Exam Links Migration
-- Enables secure quiz sharing between user accounts via short links/codes
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.shared_lectures (
  id TEXT PRIMARY KEY,
  share_code TEXT UNIQUE NOT NULL,
  author_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  author_email TEXT,
  course_title TEXT NOT NULL,
  course_color TEXT DEFAULT '#4F46E5',
  course_icon TEXT DEFAULT 'BookOpen',
  course_description TEXT DEFAULT '',
  lecture_title TEXT NOT NULL,
  lecture_summary TEXT DEFAULT '',
  tldr_points JSONB DEFAULT '[]'::jsonb,
  custom_notes JSONB DEFAULT '[]'::jsonb,
  attachments JSONB DEFAULT '[]'::jsonb,
  flashcards JSONB DEFAULT '[]'::jsonb,
  questions JSONB DEFAULT '[]'::jsonb,
  difficulty TEXT DEFAULT 'medium',
  language TEXT DEFAULT 'ar',
  views_count INT DEFAULT 0,
  imports_count INT DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for lightning-fast lookup by share_code
CREATE INDEX IF NOT EXISTS idx_shared_lectures_code ON public.shared_lectures(share_code);
CREATE INDEX IF NOT EXISTS idx_shared_lectures_author ON public.shared_lectures(author_id);

-- Enable RLS
ALTER TABLE public.shared_lectures ENABLE ROW LEVEL SECURITY;

-- 1. Anyone (public & authenticated) can view shared lectures by link/code
DROP POLICY IF EXISTS "public_read_shared_lectures" ON public.shared_lectures;
CREATE POLICY "public_read_shared_lectures" ON public.shared_lectures
  FOR SELECT TO public
  USING (true);

-- 2. Authenticated users can insert their own shared lectures
DROP POLICY IF EXISTS "auth_insert_shared_lectures" ON public.shared_lectures;
CREATE POLICY "auth_insert_shared_lectures" ON public.shared_lectures
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = author_id);

-- 3. Authors can update or delete their shared lectures
DROP POLICY IF EXISTS "auth_update_shared_lectures" ON public.shared_lectures;
CREATE POLICY "auth_update_shared_lectures" ON public.shared_lectures
  FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = author_id)
  WITH CHECK ((SELECT auth.uid()) = author_id);

DROP POLICY IF EXISTS "auth_delete_shared_lectures" ON public.shared_lectures;
CREATE POLICY "auth_delete_shared_lectures" ON public.shared_lectures
  FOR DELETE TO authenticated
  USING ((SELECT auth.uid()) = author_id);

-- 4. Allow incrementing imports/views count safely
CREATE OR REPLACE FUNCTION public.increment_shared_lecture_counter(target_code TEXT, counter_type TEXT)
RETURNS VOID AS $$
BEGIN
  IF counter_type = 'import' THEN
    UPDATE public.shared_lectures 
    SET imports_count = COALESCE(imports_count, 0) + 1, updated_at = NOW() 
    WHERE share_code = target_code OR id = target_code;
  ELSIF counter_type = 'view' THEN
    UPDATE public.shared_lectures 
    SET views_count = COALESCE(views_count, 0) + 1, updated_at = NOW() 
    WHERE share_code = target_code OR id = target_code;
  END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION public.increment_shared_lecture_counter(TEXT, TEXT) TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.shared_lectures TO authenticated;
GRANT SELECT ON public.shared_lectures TO anon;
GRANT ALL ON public.shared_lectures TO service_role;

NOTIFY pgrst, 'reload schema';
