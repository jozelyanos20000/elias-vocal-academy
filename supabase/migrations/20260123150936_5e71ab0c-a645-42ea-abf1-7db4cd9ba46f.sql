-- Allow users to view review videos for their own submissions
CREATE POLICY "Users can view review videos for their submissions"
ON storage.objects
FOR SELECT
TO authenticated
USING (
  bucket_id = 'video-submissions' 
  AND (storage.foldername(name))[1] = 'reviews'
  AND EXISTS (
    SELECT 1 FROM public.video_submissions vs
    WHERE vs.id::text = (storage.foldername(name))[2]
    AND vs.user_id = auth.uid()
  )
);