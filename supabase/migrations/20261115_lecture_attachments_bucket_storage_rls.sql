-- ==============================================================================
-- cequ AI - Supabase Storage: lecture-attachments Bucket & User-Scoped RLS Policies
-- ==============================================================================

-- 1. Ensure lecture-attachments bucket exists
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

-- 2. Storage RLS Policies for lecture-attachments
-- Objects are organized as: lecture-attachments/{userId}/{lectureId}/{filename}

-- Policy: Authenticated users can upload attachments to their own user folder
DROP POLICY IF EXISTS "Users can upload their own attachments" ON storage.objects;
CREATE POLICY "Users can upload their own attachments"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'lecture-attachments' AND
  (storage.foldername(name))[1] = (SELECT auth.uid()::text)
);

-- Policy: Authenticated users can view their own attachments
DROP POLICY IF EXISTS "Users can view their own attachments" ON storage.objects;
CREATE POLICY "Users can view their own attachments"
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'lecture-attachments' AND
  (storage.foldername(name))[1] = (SELECT auth.uid()::text)
);

-- Policy: Allow public read if bucket is public (for rendering in Markdown and lightbox)
DROP POLICY IF EXISTS "Public read for lecture-attachments" ON storage.objects;
CREATE POLICY "Public read for lecture-attachments"
ON storage.objects FOR SELECT TO public
USING (bucket_id = 'lecture-attachments');

-- Policy: Authenticated users can update/replace their own attachments
DROP POLICY IF EXISTS "Users can update their own attachments" ON storage.objects;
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

-- Policy: Authenticated users can delete their own attachments
DROP POLICY IF EXISTS "Users can delete their own attachments" ON storage.objects;
CREATE POLICY "Users can delete their own attachments"
ON storage.objects FOR DELETE TO authenticated
USING (
  bucket_id = 'lecture-attachments' AND
  (storage.foldername(name))[1] = (SELECT auth.uid()::text)
);
