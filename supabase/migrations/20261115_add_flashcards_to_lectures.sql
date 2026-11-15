-- ==============================================================================
-- cequ AI - Migration: Add flashcards JSONB column to public.lectures
-- Target Project: https://jwnmdlwxmpnhbhwrkudh.supabase.co (cpu)
-- ==============================================================================

-- 1. Add flashcards JSONB column if not present
ALTER TABLE public.lectures
ADD COLUMN IF NOT EXISTS flashcards JSONB DEFAULT '[]'::jsonb;

-- 2. Add documentation comment
COMMENT ON COLUMN public.lectures.flashcards IS 'Interactive flashcards with SM-2 spaced repetition state (easeFactor, interval, repetitions, nextReviewDate)';

-- 3. Notify PostgREST to reload schema cache
NOTIFY pgrst, 'reload schema';
