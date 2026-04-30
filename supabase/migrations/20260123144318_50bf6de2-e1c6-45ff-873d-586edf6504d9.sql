-- Allow admins to view all profiles (to see user emails in submissions)
CREATE POLICY "Admins can view all profiles"
ON public.profiles FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

-- Allow admins to access all files in video-submissions bucket
CREATE POLICY "Admins can access all video submissions"
ON storage.objects FOR SELECT
TO authenticated
USING (
  bucket_id = 'video-submissions' 
  AND public.has_role(auth.uid(), 'admin')
);

-- Allow admins to create signed URLs for video submissions
CREATE POLICY "Admins can sign video submissions"
ON storage.objects FOR UPDATE
TO authenticated
USING (
  bucket_id = 'video-submissions' 
  AND public.has_role(auth.uid(), 'admin')
);