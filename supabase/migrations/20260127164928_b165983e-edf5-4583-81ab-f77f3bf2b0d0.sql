-- Fix 1: Add RLS policies to pending_purchases table
-- This table should only be accessible by edge functions using service role key
-- No direct client access should be allowed

-- Create policy: No direct access (edge functions use service role which bypasses RLS)
CREATE POLICY "No direct client access to pending_purchases"
  ON public.pending_purchases
  FOR ALL
  USING (false);

-- Fix 2: Update lesson_videos RLS to require has_purchased
-- First drop the existing policy
DROP POLICY IF EXISTS "Authenticated users can view lesson videos" ON public.lesson_videos;

-- Create new policy that checks has_purchased status
CREATE POLICY "Purchased users can view lesson videos"
  ON public.lesson_videos
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.lessons
      WHERE lessons.id = lesson_videos.lesson_id
      AND lessons.is_published = true
    )
    AND EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid()
      AND profiles.has_purchased = true
    )
  );

-- Also allow admins to view all lesson videos for management
CREATE POLICY "Admins can view all lesson videos"
  ON public.lesson_videos
  FOR SELECT
  USING (public.has_role(auth.uid(), 'admin'));