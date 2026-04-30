-- Add admin-only policies for lessons table
CREATE POLICY "Admins can insert lessons"
  ON public.lessons
  FOR INSERT
  TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can update lessons"
  ON public.lessons
  FOR UPDATE
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can delete lessons"
  ON public.lessons
  FOR DELETE
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

-- Add admin-only policies for lesson_videos table
CREATE POLICY "Admins can insert lesson videos"
  ON public.lesson_videos
  FOR INSERT
  TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can update lesson videos"
  ON public.lesson_videos
  FOR UPDATE
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can delete lesson videos"
  ON public.lesson_videos
  FOR DELETE
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));