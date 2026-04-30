import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface LessonVideo {
  id: string;
  lesson_id: string;
  title: string;
  vdocipher_video_id: string;
  duration_minutes: number | null;
  order_index: number;
  video_type: 'theory' | 'practice';
  created_at: string;
}

export interface Lesson {
  id: string;
  lesson_number: number;
  title: string;
  duration_minutes: number | null;
  is_published: boolean;
  created_at: string;
  updated_at: string;
  lesson_videos: LessonVideo[];
}

export interface VideoProgress {
  id: string;
  user_id: string;
  lesson_video_id: string;
  completed: boolean;
  progress_seconds: number;
  last_watched_at: string;
  created_at: string;
}

export interface LessonWithProgress extends Lesson {
  completedVideos: number;
  totalVideos: number;
  completionPercentage: number;
}

export const useLessons = (userId?: string) => {
  // Fetch lessons with nested videos
  const lessonsQuery = useQuery({
    queryKey: ['lessons'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('lessons')
        .select(`
          *,
          lesson_videos (
            *
          )
        `)
        .eq('is_published', true)
        .order('lesson_number');

      if (error) throw error;
      
      // Sort videos by order_index within each lesson
      return (data as Lesson[]).map(lesson => ({
        ...lesson,
        lesson_videos: lesson.lesson_videos?.sort((a, b) => a.order_index - b.order_index) || []
      }));
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  // Fetch user progress for all videos
  const progressQuery = useQuery({
    queryKey: ['lesson-progress', userId],
    queryFn: async () => {
      if (!userId) return [];
      
      const { data, error } = await supabase
        .from('user_lesson_progress')
        .select('*')
        .eq('user_id', userId);

      if (error) throw error;
      return data as VideoProgress[];
    },
    enabled: !!userId,
    staleTime: 1 * 60 * 1000, // 1 minute
  });

  // Combine lessons with progress data
  const lessonsWithProgress: LessonWithProgress[] = (lessonsQuery.data || []).map(lesson => {
    const totalVideos = lesson.lesson_videos.length;
    const completedVideos = lesson.lesson_videos.filter(video => {
      const progress = progressQuery.data?.find(p => p.lesson_video_id === video.id);
      return progress?.completed === true;
    }).length;

    return {
      ...lesson,
      totalVideos,
      completedVideos,
      completionPercentage: totalVideos > 0 ? Math.round((completedVideos / totalVideos) * 100) : 0
    };
  });

  // Get progress for a specific video
  const getVideoProgress = (videoId: string): VideoProgress | undefined => {
    return progressQuery.data?.find(p => p.lesson_video_id === videoId);
  };

  // Calculate overall course progress
  const totalVideos = lessonsWithProgress.reduce((sum, l) => sum + l.totalVideos, 0);
  const completedVideos = lessonsWithProgress.reduce((sum, l) => sum + l.completedVideos, 0);
  const overallProgress = totalVideos > 0 ? Math.round((completedVideos / totalVideos) * 100) : 0;

  return {
    lessons: lessonsWithProgress,
    isLoading: lessonsQuery.isLoading || (!!userId && progressQuery.isLoading),
    error: lessonsQuery.error || progressQuery.error,
    refetch: () => {
      lessonsQuery.refetch();
      progressQuery.refetch();
    },
    getVideoProgress,
    overallProgress,
    completedVideos,
    totalVideos,
  };
};
