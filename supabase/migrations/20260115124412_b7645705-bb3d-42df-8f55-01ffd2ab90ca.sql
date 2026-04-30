-- Create lessons table (9 main theoretical lessons)
CREATE TABLE public.lessons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lesson_number integer UNIQUE NOT NULL,
  title text NOT NULL,
  description text,
  thumbnail_url text,
  duration_minutes integer,
  is_published boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Enable RLS on lessons
ALTER TABLE public.lessons ENABLE ROW LEVEL SECURITY;

-- All authenticated users can view published lessons
CREATE POLICY "Authenticated users can view published lessons"
ON public.lessons FOR SELECT
TO authenticated
USING (is_published = true);

-- Create trigger for updated_at
CREATE TRIGGER update_lessons_updated_at
  BEFORE UPDATE ON public.lessons
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Create lesson_videos table (practice sessions + theory videos)
CREATE TABLE public.lesson_videos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lesson_id uuid REFERENCES public.lessons(id) ON DELETE CASCADE NOT NULL,
  title text NOT NULL,
  vdocipher_video_id text UNIQUE NOT NULL,
  duration_minutes integer,
  order_index integer NOT NULL,
  video_type text DEFAULT 'practice' CHECK (video_type IN ('theory', 'practice')),
  thumbnail_url text,
  created_at timestamptz DEFAULT now()
);

-- Enable RLS on lesson_videos
ALTER TABLE public.lesson_videos ENABLE ROW LEVEL SECURITY;

-- All authenticated users can view videos of published lessons
CREATE POLICY "Authenticated users can view lesson videos"
ON public.lesson_videos FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.lessons 
    WHERE lessons.id = lesson_videos.lesson_id 
    AND lessons.is_published = true
  )
);

-- Create user_lesson_progress table (per-video tracking)
CREATE TABLE public.user_lesson_progress (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  lesson_video_id uuid REFERENCES public.lesson_videos(id) ON DELETE CASCADE NOT NULL,
  completed boolean DEFAULT false,
  progress_seconds integer DEFAULT 0,
  last_watched_at timestamptz DEFAULT now(),
  created_at timestamptz DEFAULT now(),
  UNIQUE(user_id, lesson_video_id)
);

-- Enable RLS on user_lesson_progress
ALTER TABLE public.user_lesson_progress ENABLE ROW LEVEL SECURITY;

-- Users can view their own progress
CREATE POLICY "Users can view own progress"
ON public.user_lesson_progress FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

-- Users can insert their own progress
CREATE POLICY "Users can insert own progress"
ON public.user_lesson_progress FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

-- Users can update their own progress
CREATE POLICY "Users can update own progress"
ON public.user_lesson_progress FOR UPDATE
TO authenticated
USING (auth.uid() = user_id);

-- Create indexes for better query performance
CREATE INDEX idx_lesson_videos_lesson_id ON public.lesson_videos(lesson_id);
CREATE INDEX idx_lesson_videos_order ON public.lesson_videos(lesson_id, order_index);
CREATE INDEX idx_user_lesson_progress_user_id ON public.user_lesson_progress(user_id);
CREATE INDEX idx_user_lesson_progress_video_id ON public.user_lesson_progress(lesson_video_id);