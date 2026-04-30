-- Add duration and file size columns to video_submissions
ALTER TABLE public.video_submissions
ADD COLUMN duration_seconds integer,
ADD COLUMN file_size_bytes bigint;

-- Add comments for clarity
COMMENT ON COLUMN public.video_submissions.duration_seconds IS 'Video duration in seconds (max 60)';
COMMENT ON COLUMN public.video_submissions.file_size_bytes IS 'File size in bytes';

-- Allow admin to view all submissions
CREATE POLICY "Admin can view all submissions"
  ON public.video_submissions
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.email = 'eliasalzughayyer@gmail.com'
    )
  );

-- Allow admin to update submission status and feedback
CREATE POLICY "Admin can update submissions"
  ON public.video_submissions
  FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.email = 'eliasalzughayyer@gmail.com'
    )
  );