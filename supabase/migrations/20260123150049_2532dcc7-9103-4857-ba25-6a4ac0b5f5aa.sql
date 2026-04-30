-- Add review_video_url column to video_submissions table
ALTER TABLE public.video_submissions 
ADD COLUMN review_video_url text;

-- Add storage policy for admins to upload review videos
CREATE POLICY "Admins can upload review videos"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'video-submissions' 
  AND has_role(auth.uid(), 'admin'::app_role)
);

-- Add storage policy for admins to update/replace review videos
CREATE POLICY "Admins can update review videos"
ON storage.objects
FOR UPDATE
TO authenticated
USING (
  bucket_id = 'video-submissions' 
  AND has_role(auth.uid(), 'admin'::app_role)
);

-- Add storage policy for admins to delete review videos
CREATE POLICY "Admins can delete review videos"
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'video-submissions' 
  AND has_role(auth.uid(), 'admin'::app_role)
);