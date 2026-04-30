import { useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { useAuth } from "@/contexts/AuthContext";
import { useDeviceFingerprint } from "@/hooks/useDeviceFingerprint";
import { useLessons, LessonVideo, LessonWithProgress } from "@/hooks/useLessons";
import { useVideoSubmissions } from "@/hooks/useVideoSubmissions";
import VideoPlayer from "@/components/VideoPlayer";
import PremiumVideoSubmission from "@/components/PremiumVideoSubmission";
import { Checkbox } from "@/components/ui/checkbox";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";
import { 
  Lock, 
  Play, 
  CheckCircle, 
  Clock, 
  BookOpen, 
  Loader2,
  Settings,
  ChevronDown,
  ChevronUp,
  Video,
  Target,
  Pause
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";

const Lessons = () => {
  const { 
    isAuthenticated, 
    isLoading: authLoading, 
    profile,
    user,
  } = useAuth();
  
  const { fingerprint, deviceName, isLoading: fingerprintLoading } = useDeviceFingerprint();
  const { 
    lessons, 
    isLoading: lessonsLoading, 
    overallProgress, 
    completedVideos, 
    totalVideos,
    getVideoProgress,
    refetch 
  } = useLessons(user?.id);
  
  const { 
    submissions, 
    isLoading: submissionsLoading, 
    refetch: refetchSubmissions 
  } = useVideoSubmissions(user?.id);
  
  const [selectedVideo, setSelectedVideo] = useState<LessonVideo | null>(null);
  const [expandedLessons, setExpandedLessons] = useState<Set<string>>(new Set());

  const isLoading = authLoading || fingerprintLoading || lessonsLoading;

  // Toggle lesson expansion
  const toggleLesson = (lessonId: string) => {
    setExpandedLessons(prev => {
      const newSet = new Set(prev);
      if (newSet.has(lessonId)) {
        newSet.delete(lessonId);
      } else {
        newSet.add(lessonId);
      }
      return newSet;
    });
  };

  // Format progress time
  const formatTime = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  // Handle video progress update
  const handleProgressUpdate = () => {
    // Refetch progress when video ends or is paused
    refetch();
  };

  // Toggle video completion manually
  const toggleVideoCompletion = async (videoId: string, currentlyCompleted: boolean) => {
    if (!user?.id) return;
    
    try {
      const { error } = await supabase
        .from('user_lesson_progress')
        .upsert({
          user_id: user.id,
          lesson_video_id: videoId,
          completed: !currentlyCompleted,
          last_watched_at: new Date().toISOString(),
        }, {
          onConflict: 'user_id,lesson_video_id'
        });

      if (error) throw error;
      refetch();
    } catch (error: any) {
      console.error('Error toggling completion:', error);
      toast({
        title: "خطأ",
        description: "فشل في تحديث حالة الإكمال",
        variant: "destructive",
      });
    }
  };

  // Loading state
  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="w-10 h-10 text-primary animate-spin" />
          <p className="text-muted-foreground">جاري التحميل...</p>
        </div>
      </div>
    );
  }

  // Not authenticated OR hasn't purchased - show unified blocked message
  if (!isAuthenticated || !profile?.has_purchased) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        
        <main className="container py-20">
          <div className="max-w-md mx-auto text-center">
            <div className="w-24 h-24 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-8">
              <Lock className="w-12 h-12 text-primary" />
            </div>
            
            <h1 className="text-3xl font-bold text-foreground mb-4">
              يجب شراء الدورة لعرض الدروس
            </h1>
            
            <div className="flex flex-col gap-4 items-center">
              <Button variant="gold" size="lg" asChild>
                <Link to="/#pricing">احصل على الدورة</Link>
              </Button>
              
              {!isAuthenticated && (
                <p className="text-muted-foreground">
                  اشتريت الدورة؟{" "}
                  <Link to="/login" className="text-primary font-medium hover:underline">
                    سجّل دخولك
                  </Link>
                </p>
              )}
            </div>
          </div>
        </main>
        
        <Footer />
      </div>
    );
  }


  // Get selected video's parent lesson for title
  const getVideoLesson = (video: LessonVideo): LessonWithProgress | undefined => {
    return lessons.find(l => l.id === video.lesson_id);
  };

  // Logged in and has purchased - show lessons
  return (
    <div className="min-h-screen bg-background">
      <Header />
      
      <main className="container py-12">
        <div className="mb-12 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-3xl md:text-4xl font-bold text-foreground mb-4">
              دروس أكاديمية الغناء
            </h1>
            <p className="text-lg text-muted-foreground">
              مرحباً {profile?.full_name || "بك"}! تابع رحلتك التعليمية خطوة بخطوة
            </p>
        </div>
        </div>

        {/* Progress Overview */}
        <div className="bg-card rounded-2xl p-6 shadow-card mb-8">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-full bg-accent/20 flex items-center justify-center">
                <BookOpen className="w-7 h-7 text-accent" />
              </div>
              <div>
                <h2 className="font-bold text-foreground text-lg">تقدمك في الدورة</h2>
                <p className="text-muted-foreground">
                  {completedVideos} من {totalVideos} فيديو مكتمل
                </p>
              </div>
            </div>
            <div className="w-full sm:w-48">
              <div className="flex justify-between text-sm mb-1">
                <span className="text-muted-foreground">التقدم</span>
                <span className="text-foreground font-medium">{overallProgress}%</span>
              </div>
              <div className="bg-secondary rounded-full h-3">
                <div 
                  className="bg-accent h-3 rounded-full transition-all duration-300" 
                  style={{ width: `${overallProgress}%` }} 
                />
              </div>
            </div>
          </div>
        </div>

        {/* Lessons Grid */}
        {lessons.length === 0 ? (
          <div className="text-center py-16">
            <div className="w-20 h-20 rounded-full bg-muted flex items-center justify-center mx-auto mb-4">
              <Video className="w-10 h-10 text-muted-foreground" />
            </div>
            <h3 className="text-xl font-semibold text-foreground mb-2">لا توجد دروس حالياً</h3>
            <p className="text-muted-foreground">سيتم إضافة الدروس قريباً</p>
          </div>
        ) : (
          <div className="space-y-4">
            {lessons.map((lesson) => (
              <Collapsible
                key={lesson.id}
                open={expandedLessons.has(lesson.id)}
                onOpenChange={() => toggleLesson(lesson.id)}
              >
                {/* Lesson Header */}
                <CollapsibleTrigger asChild>
                  <div className="group bg-card rounded-xl p-6 shadow-card hover:shadow-lg transition-all duration-300 cursor-pointer">
                    <div className="flex items-center gap-4">
                      <div className="relative">
                        <div className={`w-14 h-14 rounded-full flex items-center justify-center ${
                          lesson.completionPercentage === 100 
                            ? "bg-accent text-accent-foreground" 
                            : "bg-primary/10 text-primary group-hover:bg-primary group-hover:text-primary-foreground"
                        } transition-colors`}>
                          {lesson.completionPercentage === 100 ? (
                            <CheckCircle className="w-7 h-7" />
                          ) : (
                            <BookOpen className="w-7 h-7" />
                          )}
                        </div>
                        <span className="absolute -top-1 -right-1 w-6 h-6 rounded-full bg-accent text-accent-foreground text-xs font-bold flex items-center justify-center">
                          {lesson.lesson_number}
                        </span>
                      </div>
                      
                      <div className="flex-1">
                        <h3 className="font-semibold text-foreground text-lg mb-1 group-hover:text-primary transition-colors">
                          {lesson.title}
                        </h3>
                        <div className="flex items-center gap-4 text-muted-foreground text-sm">
                          <span className="flex items-center gap-1">
                            <Video className="w-4 h-4" />
                            {lesson.totalVideos} فيديو
                          </span>
                          {lesson.duration_minutes && (
                            <span className="flex items-center gap-1">
                              <Clock className="w-4 h-4" />
                              {lesson.duration_minutes} دقيقة
                            </span>
                          )}
                          <span className={`${
                            lesson.completionPercentage === 100 ? 'text-accent' : 'text-muted-foreground'
                          }`}>
                            {lesson.completionPercentage}% مكتمل
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        {/* Progress ring */}
                        <div className="hidden sm:block w-10 h-10 relative">
                          <svg className="w-10 h-10 transform -rotate-90">
                            <circle
                              cx="20"
                              cy="20"
                              r="16"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="4"
                              className="text-secondary"
                            />
                            <circle
                              cx="20"
                              cy="20"
                              r="16"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="4"
                              strokeDasharray={`${lesson.completionPercentage} 100`}
                              strokeLinecap="round"
                              className="text-accent"
                            />
                          </svg>
                        </div>
                        
                        {expandedLessons.has(lesson.id) ? (
                          <ChevronUp className="w-5 h-5 text-muted-foreground" />
                        ) : (
                          <ChevronDown className="w-5 h-5 text-muted-foreground" />
                        )}
                      </div>
                    </div>
                  </div>
                </CollapsibleTrigger>

                {/* Lesson Videos */}
                <CollapsibleContent>
                  <div className="mt-2 mr-8 space-y-2">
                    {lesson.lesson_videos.map((video, index) => {
                      const progress = getVideoProgress(video.id);
                      const isCompleted = progress?.completed === true;
                      const hasProgress = progress && progress.progress_seconds > 0 && !isCompleted;

                        return (
                        <div
                          key={video.id}
                          className="group flex items-center gap-4 bg-card/50 hover:bg-card rounded-lg p-4 transition-colors"
                        >
                          {/* Checkbox for manual completion */}
                          <Checkbox
                            checked={isCompleted}
                            onCheckedChange={() => toggleVideoCompletion(video.id, isCompleted)}
                            className="h-5 w-5 shrink-0"
                          />
                          
                          <div 
                            className={`w-10 h-10 rounded-full flex items-center justify-center cursor-pointer ${
                              isCompleted 
                                ? "bg-accent text-accent-foreground"
                                : hasProgress
                                  ? "bg-yellow-500/20 text-yellow-600"
                                  : "bg-primary/10 text-primary group-hover:bg-primary group-hover:text-primary-foreground"
                            } transition-colors`}
                            onClick={() => setSelectedVideo(video)}
                          >
                            {isCompleted ? (
                              <CheckCircle className="w-5 h-5" />
                            ) : hasProgress ? (
                              <Pause className="w-5 h-5" />
                            ) : video.video_type === 'theory' ? (
                              <Video className="w-5 h-5" />
                            ) : (
                              <Target className="w-5 h-5" />
                            )}
                          </div>
                          
                          <div className="flex-1 cursor-pointer" onClick={() => setSelectedVideo(video)}>
                            <div className="flex items-center gap-2">
                              <span className={`text-xs px-2 py-0.5 rounded ${
                                video.video_type === 'theory' 
                                  ? 'bg-blue-500/10 text-blue-600' 
                                  : 'bg-green-500/10 text-green-600'
                              }`}>
                                {video.video_type === 'theory' ? 'نظري' : 'تطبيقي'}
                              </span>
                              <h4 className="font-medium text-foreground group-hover:text-primary transition-colors">
                                {video.title}
                              </h4>
                            </div>
                            <div className="flex items-center gap-3 text-muted-foreground text-sm mt-1">
                              {video.duration_minutes && (
                                <span className="flex items-center gap-1">
                                  <Clock className="w-3 h-3" />
                                  {video.duration_minutes} د
                                </span>
                              )}
                              {hasProgress && (
                                <span className="text-yellow-600">
                                  متوقف عند {formatTime(progress.progress_seconds)}
                                </span>
                              )}
                            </div>
                          </div>

                          <Button 
                            variant={isCompleted ? "outline" : "default"} 
                            size="sm"
                            className="hidden sm:flex"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedVideo(video);
                            }}
                          >
                            {isCompleted ? (
                              <>مشاهدة مجدداً</>
                            ) : hasProgress ? (
                              <>متابعة</>
                            ) : (
                              <>
                                <Play className="w-4 h-4 ml-1" />
                                ابدأ
                              </>
                            )}
                          </Button>
                        </div>
                      );
                    })}
                  </div>
                </CollapsibleContent>
              </Collapsible>
            ))}
          </div>
        )}

        {/* Premium Video Submission Section */}
        {profile?.tier === 'premium' && (
          <div className="mt-12">
            <PremiumVideoSubmission 
              submissions={submissions}
              onSubmissionComplete={refetchSubmissions}
            />
          </div>
        )}
      </main>
      
      <Footer />

      {/* Video Player Dialog */}
      <Dialog open={selectedVideo !== null} onOpenChange={() => setSelectedVideo(null)}>
        <DialogContent className="max-w-4xl p-0 overflow-hidden">
          <DialogHeader className="p-6 pb-0">
            <div className="flex flex-col gap-1">
              {selectedVideo && (
                <span className="text-sm text-muted-foreground">
                  {getVideoLesson(selectedVideo)?.title}
                </span>
              )}
              <DialogTitle className="text-xl">
                {selectedVideo?.title}
              </DialogTitle>
            </div>
          </DialogHeader>
          <div className="p-6 pt-4">
            {selectedVideo && fingerprint && (
              <VideoPlayer 
                lessonVideoId={selectedVideo.id}
                fingerprint={fingerprint}
                deviceName={deviceName}
                title={selectedVideo.title}
                onProgress={handleProgressUpdate}
                onDeviceBlocked={() => {
                  setSelectedVideo(null);
                }}
              />
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Lessons;
