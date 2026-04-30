ALTER TABLE public.lessons DROP COLUMN IF EXISTS description;
ALTER TABLE public.lessons DROP COLUMN IF EXISTS thumbnail_url;
ALTER TABLE public.lesson_videos DROP COLUMN IF EXISTS thumbnail_url;