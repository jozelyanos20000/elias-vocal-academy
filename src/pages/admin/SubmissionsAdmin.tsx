import { useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useAllVideoSubmissions, VideoSubmissionWithUser } from "@/hooks/useVideoSubmissions";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Play, Loader2, Video, Clock, HardDrive, Mail, RefreshCw, Upload, CheckCircle } from "lucide-react";

const MAX_REVIEW_SIZE_MB = 50;
const MAX_REVIEW_SIZE_BYTES = MAX_REVIEW_SIZE_MB * 1024 * 1024;
const MAX_REVIEW_DURATION_SECONDS = 180;

const SubmissionsAdmin = () => {
  const navigate = useNavigate();
  const { user, isAdmin, isLoading: authLoading } = useAuth();
  const { submissions, isLoading, refetch } = useAllVideoSubmissions();
  
  const [selectedSubmission, setSelectedSubmission] = useState<VideoSubmissionWithUser | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [reviewVideoUrl, setReviewVideoUrl] = useState<string | null>(null);
  const [isLoadingVideo, setIsLoadingVideo] = useState(false);
  const [feedbackNotes, setFeedbackNotes] = useState("");
  const [isUpdating, setIsUpdating] = useState(false);
  const [isUploadingReview, setIsUploadingReview] = useState(false);
  const [uploadingSubmissionId, setUploadingSubmissionId] = useState<string | null>(null);
  const reviewFileInputRef = useRef<HTMLInputElement>(null);

  if (authLoading || isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!user || !isAdmin) {
    toast({
      title: "غير مصرح",
      description: "ليس لديك صلاحية للوصول إلى هذه الصفحة",
      variant: "destructive",
    });
    navigate('/');
    return null;
  }

  const getFilePath = (videoUrl: string): string => {
    if (videoUrl.includes('supabase.co') || videoUrl.includes('storage/v1')) {
      const match = videoUrl.match(/video-submissions\/(.+)$/);
      return match ? match[1] : videoUrl;
    }
    return videoUrl;
  };

  const handleWatchVideo = async (submission: VideoSubmissionWithUser) => {
    setSelectedSubmission(submission);
    setFeedbackNotes(submission.feedback_notes || "");
    setIsLoadingVideo(true);
    setVideoUrl(null);
    setReviewVideoUrl(null);

    try {
      const filePath = getFilePath(submission.video_url);
      
      const { data, error } = await supabase.storage
        .from('video-submissions')
        .createSignedUrl(filePath, 3600);

      if (error) throw error;
      setVideoUrl(data.signedUrl);

      if (submission.review_video_url) {
        const reviewPath = getFilePath(submission.review_video_url);
        const { data: reviewData, error: reviewError } = await supabase.storage
          .from('video-submissions')
          .createSignedUrl(reviewPath, 3600);

        if (!reviewError && reviewData) {
          setReviewVideoUrl(reviewData.signedUrl);
        }
      }
    } catch (error: any) {
      console.error('Error getting signed URL:', error);
      toast({
        title: "خطأ",
        description: "فشل في تحميل الفيديو: " + error.message,
        variant: "destructive",
      });
    } finally {
      setIsLoadingVideo(false);
    }
  };

  const handleSaveFeedback = async () => {
    if (!selectedSubmission) return;

    setIsUpdating(true);
    try {
      const { error } = await supabase
        .from('video_submissions')
        .update({ 
          feedback_notes: feedbackNotes,
          status: 'feedback_sent'
        })
        .eq('id', selectedSubmission.id);

      if (error) throw error;

      toast({
        title: "تم الحفظ",
        description: "تم حفظ الملاحظات وتحديث الحالة",
      });
      refetch();
      setSelectedSubmission(null);
    } catch (error: any) {
      toast({
        title: "خطأ",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setIsUpdating(false);
    }
  };

  const validateReviewFile = (file: File): boolean => {
    if (file.size > MAX_REVIEW_SIZE_BYTES) {
      const sizeMB = (file.size / (1024 * 1024)).toFixed(1);
      toast({
        title: "الملف كبير جداً",
        description: `الحد الأقصى لحجم الملف هو ${MAX_REVIEW_SIZE_MB} ميغابايت. حجم ملفك: ${sizeMB} ميغابايت`,
        variant: "destructive",
      });
      return false;
    }
    return true;
  };

  const validateReviewDuration = (file: File): Promise<number | null> => {
    return new Promise((resolve) => {
      const video = document.createElement('video');
      video.preload = 'metadata';
      
      video.onloadedmetadata = () => {
        window.URL.revokeObjectURL(video.src);
        if (video.duration > MAX_REVIEW_DURATION_SECONDS) {
          toast({
            title: "الفيديو طويل جداً",
            description: `الحد الأقصى لمدة الفيديو هو ${MAX_REVIEW_DURATION_SECONDS / 60} دقائق`,
            variant: "destructive",
          });
          resolve(null);
        } else {
          resolve(Math.round(video.duration));
        }
      };
      
      video.onerror = () => {
        toast({
          title: "خطأ",
          description: "فشل في قراءة الفيديو. تأكد من أن الملف فيديو صالح.",
          variant: "destructive",
        });
        resolve(null);
      };
      
      video.src = URL.createObjectURL(file);
    });
  };

  const handleUploadReview = async (submissionId: string, file: File) => {
    if (!file.type.startsWith('video/')) {
      toast({
        title: "نوع ملف غير صالح",
        description: "يرجى اختيار ملف فيديو",
        variant: "destructive",
      });
      return;
    }

    if (!validateReviewFile(file)) return;

    const duration = await validateReviewDuration(file);
    if (duration === null) return;

    setIsUploadingReview(true);
    setUploadingSubmissionId(submissionId);

    try {
      const timestamp = Date.now();
      const fileExt = file.name.split('.').pop();
      const filePath = `reviews/${submissionId}/${timestamp}.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from('video-submissions')
        .upload(filePath, file, {
          cacheControl: '3600',
          upsert: false,
        });

      if (uploadError) throw uploadError;

      const { error: updateError } = await supabase
        .from('video_submissions')
        .update({ 
          review_video_url: filePath,
          status: 'feedback_sent'
        })
        .eq('id', submissionId);

      if (updateError) throw updateError;

      toast({
        title: "تم رفع المراجعة بنجاح!",
        description: "تم إرسال فيديو المراجعة للمتدرب",
      });

      refetch();
      
      if (selectedSubmission?.id === submissionId) {
        const { data } = await supabase.storage
          .from('video-submissions')
          .createSignedUrl(filePath, 3600);
        if (data) {
          setReviewVideoUrl(data.signedUrl);
        }
      }
    } catch (error: any) {
      console.error('Upload review error:', error);
      toast({
        title: "خطأ في الرفع",
        description: error.message || "فشل في رفع الفيديو. يرجى المحاولة مرة أخرى.",
        variant: "destructive",
      });
    } finally {
      setIsUploadingReview(false);
      setUploadingSubmissionId(null);
      if (reviewFileInputRef.current) {
        reviewFileInputRef.current.value = '';
      }
    }
  };

  const handleReviewFileSelect = (e: React.ChangeEvent<HTMLInputElement>, submissionId: string) => {
    const file = e.target.files?.[0];
    if (file) {
      handleUploadReview(submissionId, file);
    }
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString('ar', {
      month: 'short',
      day: 'numeric',
    });
  };

  const formatDuration = (seconds: number | null) => {
    if (!seconds) return '-';
    return `${seconds}ث`;
  };

  const formatFileSize = (bytes: number | null) => {
    if (!bytes) return '-';
    const mb = bytes / (1024 * 1024);
    return `${mb.toFixed(1)}MB`;
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending':
        return <span className="px-2 py-0.5 rounded-full text-xs bg-yellow-500/10 text-yellow-600">قيد المراجعة</span>;
      case 'reviewed':
        return <span className="px-2 py-0.5 rounded-full text-xs bg-blue-500/10 text-blue-600">تمت المراجعة</span>;
      case 'feedback_sent':
        return <span className="px-2 py-0.5 rounded-full text-xs bg-green-500/10 text-green-600">تم الإرسال</span>;
      default:
        return <span className="px-2 py-0.5 rounded-full text-xs bg-muted text-muted-foreground">{status}</span>;
    }
  };

  const pendingCount = submissions.filter(s => s.status === 'pending').length;
  const reviewedCount = submissions.filter(s => s.status === 'reviewed').length;
  const sentCount = submissions.filter(s => s.status === 'feedback_sent').length;

  return (
    <div className="min-h-screen flex flex-col bg-background" dir="rtl">
      <Header />
      
      <main className="flex-1 container mx-auto px-4 py-4">
        {/* Compact Header */}
        <div className="flex items-center justify-between mb-3">
          <h1 className="text-lg font-bold text-foreground">فيديوهات المتدربين</h1>
          <Button variant="ghost" size="sm" onClick={() => refetch()}>
            <RefreshCw className="w-4 h-4" />
          </Button>
        </div>

        {/* Compact Stats Row */}
        <div className="flex gap-4 mb-4 text-sm">
          <div className="flex items-center gap-1.5">
            <div className="w-2 h-2 rounded-full bg-yellow-500"></div>
            <span className="text-muted-foreground">انتظار</span>
            <span className="font-semibold">{pendingCount}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-2 h-2 rounded-full bg-blue-500"></div>
            <span className="text-muted-foreground">مراجعة</span>
            <span className="font-semibold">{reviewedCount}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-2 h-2 rounded-full bg-green-500"></div>
            <span className="text-muted-foreground">مُرسل</span>
            <span className="font-semibold">{sentCount}</span>
          </div>
        </div>

        {/* Submissions List */}
        {submissions.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center text-muted-foreground">
              <Video className="w-10 h-10 mx-auto mb-3 opacity-50" />
              <p>لا توجد فيديوهات مُرسلة</p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {submissions.map((submission) => (
              <Card key={submission.id} className="overflow-hidden">
                <CardContent className="p-4">
                  {/* User Email */}
                  <p className="font-medium text-foreground mb-1 truncate">
                    {submission.user_email}
                  </p>
                  
                  {/* Metadata Row */}
                  <div className="flex items-center gap-3 text-xs text-muted-foreground mb-3">
                    <span>{formatDate(submission.created_at)}</span>
                    <span>•</span>
                    <span>{formatDuration(submission.duration_seconds)}</span>
                    <span>•</span>
                    <span>{formatFileSize(submission.file_size_bytes)}</span>
                  </div>
                  
                  {/* Status + Actions Row */}
                  <div className="flex items-center justify-between gap-2">
                    {getStatusBadge(submission.status)}
                    
                    <div className="flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleWatchVideo(submission)}
                        className="h-8 px-3"
                      >
                        <Play className="w-3.5 h-3.5 ml-1" />
                        مشاهدة
                      </Button>
                      
                      {submission.review_video_url ? (
                        <span className="flex items-center gap-1 text-xs text-green-600">
                          <CheckCircle className="w-3.5 h-3.5" />
                        </span>
                      ) : (
                        <>
                          <input
                            type="file"
                            accept="video/*"
                            capture="user"
                            className="hidden"
                            id={`review-upload-${submission.id}`}
                            onChange={(e) => handleReviewFileSelect(e, submission.id)}
                            disabled={isUploadingReview}
                          />
                          <Button
                            variant="gold"
                            size="sm"
                            onClick={() => document.getElementById(`review-upload-${submission.id}`)?.click()}
                            disabled={isUploadingReview && uploadingSubmissionId === submission.id}
                            className="h-8 px-3"
                          >
                            {isUploadingReview && uploadingSubmissionId === submission.id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <>
                                <Upload className="w-3.5 h-3.5 ml-1" />
                                مراجعة
                              </>
                            )}
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </main>

      <Footer />

      {/* Video Dialog */}
      <Dialog open={!!selectedSubmission} onOpenChange={() => setSelectedSubmission(null)}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-right">
              فيديو من: {selectedSubmission?.user_email}
            </DialogTitle>
          </DialogHeader>
          
          <div className="space-y-6">
            {/* User's Submission Video */}
            <div>
              <h3 className="font-medium mb-2">فيديو المتدرب</h3>
              <div className="aspect-video bg-black rounded-lg overflow-hidden">
                {isLoadingVideo ? (
                  <div className="w-full h-full flex items-center justify-center">
                    <Loader2 className="w-8 h-8 animate-spin text-white" />
                  </div>
                ) : videoUrl ? (
                  <video
                    src={videoUrl}
                    controls
                    className="w-full h-full"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-white/50">
                    فشل في تحميل الفيديو
                  </div>
                )}
              </div>
            </div>

            {/* Review Video (if exists) */}
            {reviewVideoUrl && (
              <div>
                <h3 className="font-medium mb-2 text-green-600 flex items-center gap-2">
                  <CheckCircle className="w-4 h-4" />
                  فيديو المراجعة المُرسل
                </h3>
                <div className="aspect-video bg-black rounded-lg overflow-hidden">
                  <video
                    src={reviewVideoUrl}
                    controls
                    className="w-full h-full"
                  />
                </div>
              </div>
            )}

            {/* Upload Review in Dialog */}
            {selectedSubmission && !selectedSubmission.review_video_url && (
              <div className="border-2 border-dashed border-accent/30 rounded-lg p-6 text-center">
                <Upload className="w-8 h-8 mx-auto mb-2 text-accent" />
                <p className="text-sm text-muted-foreground mb-3">
                  أرسل فيديو مراجعة للمتدرب (الحد الأقصى: 3 دقائق، {MAX_REVIEW_SIZE_MB}MB)
                </p>
                <input
                  ref={reviewFileInputRef}
                  type="file"
                  accept="video/*"
                  capture="user"
                  className="hidden"
                  onChange={(e) => {
                    if (selectedSubmission) {
                      handleReviewFileSelect(e, selectedSubmission.id);
                    }
                  }}
                  disabled={isUploadingReview}
                />
                <Button
                  variant="gold"
                  onClick={() => reviewFileInputRef.current?.click()}
                  disabled={isUploadingReview}
                >
                  {isUploadingReview ? (
                    <>
                      <Loader2 className="w-4 h-4 ml-2 animate-spin" />
                      جاري الرفع...
                    </>
                  ) : (
                    <>
                      <Video className="w-4 h-4 ml-2" />
                      سجّل فيديو المراجعة
                    </>
                  )}
                </Button>
              </div>
            )}

            {/* Metadata */}
            {selectedSubmission && (
              <div className="flex gap-4 text-sm text-muted-foreground">
                <span className="flex items-center gap-1">
                  <Clock className="w-4 h-4" />
                  {formatDuration(selectedSubmission.duration_seconds)}
                </span>
                <span className="flex items-center gap-1">
                  <HardDrive className="w-4 h-4" />
                  {formatFileSize(selectedSubmission.file_size_bytes)}
                </span>
              </div>
            )}

            {/* Feedback Notes */}
            <div className="space-y-2">
              <label className="text-sm font-medium">ملاحظات التقييم (نصية)</label>
              <Textarea
                value={feedbackNotes}
                onChange={(e) => setFeedbackNotes(e.target.value)}
                placeholder="اكتب ملاحظاتك هنا..."
                className="min-h-[120px] text-right"
                dir="rtl"
              />
            </div>

            {/* Actions */}
            <div className="flex justify-end gap-2">
              <Button
                variant="outline"
                onClick={() => setSelectedSubmission(null)}
              >
                إغلاق
              </Button>
              <Button
                onClick={handleSaveFeedback}
                disabled={isUpdating}
              >
                {isUpdating ? (
                  <Loader2 className="w-4 h-4 ml-2 animate-spin" />
                ) : (
                  <Mail className="w-4 h-4 ml-2" />
                )}
                حفظ الملاحظات
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default SubmissionsAdmin;
