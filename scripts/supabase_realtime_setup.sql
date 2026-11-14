-- ==============================================================================
-- cequ AI - Enable Realtime Live Synchronization for all tables
-- Run this in Supabase SQL Editor: https://supabase.com/dashboard/project/jwnmdlwxmpnhbhwrkudh/sql/new
-- ==============================================================================

-- 1. Enable Full Replica Identity for accurate row tracking
ALTER TABLE public.courses REPLICA IDENTITY FULL;
ALTER TABLE public.lectures REPLICA IDENTITY FULL;
ALTER TABLE public.quiz_attempts REPLICA IDENTITY FULL;
ALTER TABLE public.study_tasks REPLICA IDENTITY FULL;

-- 2. Add tables to Supabase Realtime publication
ALTER PUBLICATION supabase_realtime ADD TABLE public.courses;
ALTER PUBLICATION supabase_realtime ADD TABLE public.lectures;
ALTER PUBLICATION supabase_realtime ADD TABLE public.quiz_attempts;
ALTER PUBLICATION supabase_realtime ADD TABLE public.study_tasks;
