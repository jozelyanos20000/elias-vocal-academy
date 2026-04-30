-- Create tier enum
CREATE TYPE public.user_tier AS ENUM ('regular', 'premium');

-- Add tier column to profiles with default 'regular'
ALTER TABLE public.profiles 
ADD COLUMN tier public.user_tier NOT NULL DEFAULT 'regular';

-- Create video_submissions table for premium users
CREATE TABLE public.video_submissions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  video_url TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending', -- pending, reviewed, feedback_sent
  feedback_notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS on video_submissions
ALTER TABLE public.video_submissions ENABLE ROW LEVEL SECURITY;

-- Users can view their own submissions
CREATE POLICY "Users can view own submissions"
ON public.video_submissions
FOR SELECT
USING (auth.uid() = user_id);

-- Users can insert their own submissions
CREATE POLICY "Users can insert own submissions"
ON public.video_submissions
FOR INSERT
WITH CHECK (auth.uid() = user_id);

-- Create trigger for updated_at on video_submissions
CREATE TRIGGER update_video_submissions_updated_at
BEFORE UPDATE ON public.video_submissions
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Create storage bucket for video submissions
INSERT INTO storage.buckets (id, name, public) 
VALUES ('video-submissions', 'video-submissions', false);

-- Storage policy: Users can upload to their own folder
CREATE POLICY "Users can upload video submissions"
ON storage.objects
FOR INSERT
WITH CHECK (
  bucket_id = 'video-submissions' 
  AND auth.uid()::text = (storage.foldername(name))[1]
);

-- Storage policy: Users can view their own videos
CREATE POLICY "Users can view own video submissions"
ON storage.objects
FOR SELECT
USING (
  bucket_id = 'video-submissions' 
  AND auth.uid()::text = (storage.foldername(name))[1]
);