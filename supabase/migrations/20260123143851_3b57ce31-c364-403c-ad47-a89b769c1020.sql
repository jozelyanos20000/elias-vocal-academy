-- Drop old admin policies that use hardcoded email
DROP POLICY IF EXISTS "Admin can view all submissions" ON public.video_submissions;
DROP POLICY IF EXISTS "Admin can update submissions" ON public.video_submissions;

-- Create new admin policies using has_role function
CREATE POLICY "Admin can view all submissions"
ON public.video_submissions FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admin can update submissions"
ON public.video_submissions FOR UPDATE
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));