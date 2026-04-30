import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface VideoSubmission {
  id: string;
  user_id: string;
  video_url: string;
  status: string;
  created_at: string;
  duration_seconds: number | null;
  file_size_bytes: number | null;
  feedback_notes: string | null;
  review_video_url: string | null;
}

export interface VideoSubmissionWithUser extends VideoSubmission {
  user_email?: string;
}

export const useVideoSubmissions = (userId: string | undefined) => {
  const { data: submissions = [], isLoading, refetch } = useQuery({
    queryKey: ['video-submissions', userId],
    queryFn: async () => {
      if (!userId) return [];
      
      const { data, error } = await supabase
        .from('video_submissions')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: true });

      if (error) throw error;
      return (data || []) as VideoSubmission[];
    },
    enabled: !!userId,
  });

  return {
    submissions,
    isLoading,
    refetch,
  };
};

// Admin hook to fetch all submissions with user emails
export const useAllVideoSubmissions = () => {
  const { data: submissions = [], isLoading, refetch } = useQuery({
    queryKey: ['all-video-submissions'],
    queryFn: async () => {
      // Fetch submissions
      const { data: submissionsData, error: submissionsError } = await supabase
        .from('video_submissions')
        .select('*')
        .order('created_at', { ascending: false });

      if (submissionsError) throw submissionsError;

      // Fetch user emails from profiles
      const userIds = [...new Set((submissionsData || []).map(s => s.user_id))];
      
      if (userIds.length === 0) return [];

      const { data: profilesData, error: profilesError } = await supabase
        .from('profiles')
        .select('id, email')
        .in('id', userIds);

      if (profilesError) throw profilesError;

      // Map emails to submissions
      const emailMap = new Map(profilesData?.map(p => [p.id, p.email]) || []);
      
      return (submissionsData || []).map(submission => ({
        ...submission,
        user_email: emailMap.get(submission.user_id) || 'غير معروف',
      })) as VideoSubmissionWithUser[];
    },
  });

  return {
    submissions,
    isLoading,
    refetch,
  };
};
