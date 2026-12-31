-- ==============================================================================
-- cequ AI - Shared Subjects & Guest Name-Only Exam Migration
-- Adds optional columns to shared_lectures and a guest attempts table.
-- Note: The app also works seamlessly with the existing shared_lectures schema
-- via metadata encoding if this migration hasn't been applied yet.
-- ==============================================================================

ALTER TABLE public.shared_lectures
  ADD COLUMN IF NOT EXISTS share_type TEXT DEFAULT 'lecture',
  ADD COLUMN IF NOT EXISTS require_auth BOOLEAN DEFAULT true,
  ADD COLUMN IF NOT EXISTS lectures_payload JSONB DEFAULT '[]'::jsonb;

CREATE TABLE IF NOT EXISTS public.shared_guest_attempts (
  id TEXT PRIMARY KEY,
  share_code TEXT NOT NULL,
  guest_name TEXT NOT NULL,
  total_questions INT NOT NULL DEFAULT 0,
  score INT NOT NULL DEFAULT 0,
  accuracy INT NOT NULL DEFAULT 0,
  time_spent_seconds INT NOT NULL DEFAULT 0,
  user_answers JSONB DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_shared_guest_attempts_code
  ON public.shared_guest_attempts(share_code);

ALTER TABLE public.shared_guest_attempts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "public_insert_guest_attempts" ON public.shared_guest_attempts;
CREATE POLICY "public_insert_guest_attempts" ON public.shared_guest_attempts
  FOR INSERT TO public
  WITH CHECK (true);

DROP POLICY IF EXISTS "public_read_guest_attempts" ON public.shared_guest_attempts;
CREATE POLICY "public_read_guest_attempts" ON public.shared_guest_attempts
  FOR SELECT TO public
  USING (true);

GRANT INSERT, SELECT ON public.shared_guest_attempts TO anon, authenticated;
GRANT ALL ON public.shared_guest_attempts TO service_role;

NOTIFY pgrst, 'reload schema';
