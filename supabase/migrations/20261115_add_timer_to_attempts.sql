-- Migration: Add pressure simulation timer columns to quiz_attempts table
-- Created: 2026-11-15

ALTER TABLE IF EXISTS public.quiz_attempts
ADD COLUMN IF NOT EXISTS time_expired boolean DEFAULT false,
ADD COLUMN IF NOT EXISTS time_limit_minutes integer DEFAULT NULL;

COMMENT ON COLUMN public.quiz_attempts.time_expired IS 'Flag indicating if the quiz was auto-submitted due to timer expiration';
COMMENT ON COLUMN public.quiz_attempts.time_limit_minutes IS 'Configured countdown time limit in minutes (null or 0 if untimed)';
