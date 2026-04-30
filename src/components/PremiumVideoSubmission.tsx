import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";
import { Upload, Video, CheckCircle, Loader2, Crown, Clock, Mail, HardDrive, Play, X } from "lucide-react";
import { useIsMobile } from "@/hooks/use-mobile";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
const MAX_SUBMISSIONS = 3;
const MAX_VIDEO_DURATION_SECONDS = 60;
const MAX_FILE_SIZE_MB = 30;
const MAX_FILE_SIZE_BYTES = MAX_FILE_SIZE_MB * 1024 * 1024;
interface VideoSubmission {
  id: string;
  video_url: string;
  status: string;
  created_at: string;
  duration_seconds?: number | null;
  file_size_bytes?: number | null;
  review_video_url?: string | null;
}
interface PremiumVideoSubmissionProps {
  submissions: VideoSubmission[];
  onSubmissionComplete: () => void;
}
const PremiumVideoSubmission = ({
  submissions,
  onSubmissionComplete
}: PremiumVideoSubmissionProps) => {
  const {
    user
  } = useAuth();
  const isMobile = useIsMobile();
  const [isUploading, setIsUploading] = useState(false);
  const [reviewDialogOpen, setReviewDialogOpen] = useState(false);
  const [selectedSubmission, setSelectedSubmission] = useState<VideoSubmission | null>(null);
  const [reviewVideoUrl, setReviewVideoUrl] = useState<string | null>(null);
  const [isLoadingReview, setIsLoadingReview] = useState(false);
  const [submissionDialogOpen, setSubmissionDialogOpen] = useState(false);
  const [submissionVideoUrl, setSubmissionVideoUrl] = useState<string | null>(null);
  const [isLoadingSubmission, setIsLoadingSubmission] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const remainingSubmissions = MAX_SUBMISSIONS - submissions.length;
  const canSubmit = remainingSubmissions > 0;
  const validateFileSize = (file: File): boolean => {
    if (file.size > MAX_FILE_SIZE_BYTES) {
      const sizeMB = (file.size / (1024 * 1024)).toFixed(1);
      toast({
        title: "الملف كبير جداً",
        description: `الحد الأقصى لحجم الملف هو ${MAX_FILE_SIZE_MB} ميغابايت. حجم ملفك: ${sizeMB} ميغابايت. حاول تصوير بدقة 720p.`,
        variant: "destructive"
      });
      return false;
    }
    return true;
  };
  const validateVideoDuration = (file: File): Promise<number | null> => {
    return new Promise(resolve => {
      const video = document.createElement('video');
      video.preload = 'metadata';
      video.onloadedmetadata = () => {
        window.URL.revokeObjectURL(video.src);
        if (video.duration > MAX_VIDEO_DURATION_SECONDS) {
          toast({
            title: "الفيديو طويل جداً",
            description: `الحد الأقصى لمدة الفيديو هو ${MAX_VIDEO_DURATION_SECONDS} ثانية. مدة الفيديو: ${Math.round(video.duration)} ثانية`,
            variant: "destructive"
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
          variant: "destructive"
        });
        resolve(null);
      };
      video.src = URL.createObjectURL(file);
    });
  };
  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;

    // Check file type
    if (!file.type.startsWith('video/')) {
      toast({
        title: "نوع ملف غير صالح",
        description: "يرجى اختيار ملف فيديو",
        variant: "destructive"
      });
      return;
    }

    // Validate file size first (faster check)
    if (!validateFileSize(file)) return;

    // Validate duration
    const durationSeconds = await validateVideoDuration(file);
    if (durationSeconds === null) return;
    setIsUploading(true);
    try {
      // Generate unique filename
      const timestamp = Date.now();
      const fileExt = file.name.split('.').pop();
      const filePath = `${user.id}/${timestamp}.${fileExt}`;

      // Upload to storage
      const {
        error: uploadError
      } = await supabase.storage.from('video-submissions').upload(filePath, file, {
        cacheControl: '3600',
        upsert: false
      });
      if (uploadError) throw uploadError;

      // Create submission record - store file path, not URL
      const {
        error: insertError
      } = await supabase.from('video_submissions').insert({
        user_id: user.id,
        video_url: filePath,
        // Store path, not public URL
        status: 'pending',
        duration_seconds: durationSeconds,
        file_size_bytes: file.size
      });
      if (insertError) throw insertError;
      toast({
        title: "تم إرسال الفيديو بنجاح!",
        description: "سيقوم الياس بمراجعة الفيديو وإرسال الملاحظات إلى بريدك الإلكتروني."
      });
      onSubmissionComplete();
    } catch (error: any) {
      console.error('Upload error:', error);
      toast({
        title: "خطأ في الرفع",
        description: error.message || "فشل في رفع الفيديو. يرجى المحاولة مرة أخرى.",
        variant: "destructive"
      });
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };
  const handleWatchReview = async (submission: VideoSubmission) => {
    if (!submission.review_video_url) return;
    setSelectedSubmission(submission);
    setReviewDialogOpen(true);
    setIsLoadingReview(true);
    setReviewVideoUrl(null);
    try {
      // Get signed URL for review video
      const {
        data,
        error
      } = await supabase.storage.from('video-submissions').createSignedUrl(submission.review_video_url, 3600);
      if (error) throw error;
      setReviewVideoUrl(data.signedUrl);
    } catch (error: any) {
      console.error('Error getting review video:', error);
      toast({
        title: "خطأ",
        description: "فشل في تحميل فيديو المراجعة",
        variant: "destructive"
      });
    } finally {
      setIsLoadingReview(false);
    }
  };
  const handleWatchSubmission = async (submission: VideoSubmission) => {
    setSelectedSubmission(submission);
    setSubmissionDialogOpen(true);
    setIsLoadingSubmission(true);
    setSubmissionVideoUrl(null);
    try {
      // Get signed URL for user's submitted video
      const {
        data,
        error
      } = await supabase.storage.from('video-submissions').createSignedUrl(submission.video_url, 3600);
      if (error) throw error;
      setSubmissionVideoUrl(data.signedUrl);
    } catch (error: any) {
      console.error('Error getting submission video:', error);
      toast({
        title: "خطأ",
        description: "فشل في تحميل الفيديو",
        variant: "destructive"
      });
    } finally {
      setIsLoadingSubmission(false);
    }
  };
  const getStatusLabel = (status: string, hasReview: boolean) => {
    if (hasReview) {
      return {
        label: 'المراجعة جاهزة 🎬',
        className: 'bg-accent/20 text-accent'
      };
    }
    switch (status) {
      case 'pending':
        return {
          label: 'قيد المراجعة',
          className: 'bg-yellow-500/10 text-yellow-600'
        };
      case 'reviewed':
        return {
          label: 'تمت المراجعة',
          className: 'bg-blue-500/10 text-blue-600'
        };
      case 'feedback_sent':
        return {
          label: 'تم إرسال الملاحظات',
          className: 'bg-green-500/10 text-green-600'
        };
      default:
        return {
          label: status,
          className: 'bg-muted text-muted-foreground'
        };
    }
  };
  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString('ar', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };
  const formatDuration = (seconds: number | null | undefined) => {
    if (!seconds) return '';
    return `${seconds} ثانية`;
  };
  const formatFileSize = (bytes: number | null | undefined) => {
    if (!bytes) return '';
    const mb = bytes / (1024 * 1024);
    return `${mb.toFixed(1)} MB`;
  };
  return <>
      <div className="bg-card rounded-2xl p-6 shadow-card border-2 border-accent/30">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-12 h-12 rounded-full bg-accent/20 flex items-center justify-center">
            <Crown className="w-6 h-6 text-accent" />
          </div>
          <div>
            <h2 className="font-bold text-foreground text-lg">أرسل فيديو غنائك (Premium)</h2>
            <p className="text-muted-foreground text-sm">
              {remainingSubmissions} من {MAX_SUBMISSIONS} فيديوهات متبقية
            </p>
          </div>
        </div>

        {/* Explanation */}
        <div className="bg-accent/10 rounded-lg p-4 mb-6 text-right">
          <p className="text-sm text-foreground mb-2">
            كمشترك في الباقة المميزة، يمكنك إرسال حتى 3 فيديوهات غناء للتقييم الشخصي.
          </p>
          <ul className="text-sm text-muted-foreground space-y-1">
            <li className="flex items-center gap-2">
              <Video className="w-4 h-4 flex-shrink-0" />
              <span>يجب تسجيل الفيديو مباشرة عبر الكاميرا</span>
            </li>
            <li className="flex items-center gap-2">
              <Clock className="w-4 h-4 flex-shrink-0" />
              <span>الحد الأقصى لكل فيديو: دقيقة واحدة</span>
            </li>
            <li className="flex items-center gap-2">
              <HardDrive className="w-4 h-4 flex-shrink-0" />
              <span>الحد الأقصى للحجم: {MAX_FILE_SIZE_MB} ميغابايت</span>
            </li>
            <li className="flex items-center gap-2">
              <Mail className="w-4 h-4 flex-shrink-0" />
              <span>ستحصل على فيديو مراجعة شخصي من الياس</span>
            </li>
          </ul>
        </div>

        {/* Previous Submissions */}
        {submissions.length > 0 && <div className="mb-6">
            <h3 className="font-medium text-foreground mb-3">الفيديوهات المُرسلة</h3>
            <div className="space-y-3">
              {submissions.map((submission, index) => {
            const hasReview = !!submission.review_video_url;
            const status = getStatusLabel(submission.status, hasReview);

            // Mobile: Vertical stacked card
            if (isMobile) {
              return <div key={submission.id} className={`bg-background rounded-lg p-4 border ${hasReview ? 'border-accent/50' : 'border-border'}`}>
                      {/* Header row: icon + title */}
                      <div className="flex items-center gap-3 mb-2">
                        <div className={`w-8 h-8 rounded-full flex items-center justify-center ${hasReview ? 'bg-accent/20' : 'bg-primary/10'}`}>
                          <Video className={`w-4 h-4 ${hasReview ? 'text-accent' : 'text-primary'}`} />
                        </div>
                        <span className="font-medium text-foreground">فيديو #{index + 1}</span>
                      </div>
                      
                      {/* Metadata: date, duration, size on one line */}
                      <p className="text-xs text-muted-foreground mb-3">
                        {formatDate(submission.created_at)}
                        {submission.duration_seconds && ` • ${formatDuration(submission.duration_seconds)}`}
                        {submission.file_size_bytes && ` • ${formatFileSize(submission.file_size_bytes)}`}
                      </p>
                      
                      {/* Watch own submission button - always visible */}
                      <Button variant="outline" className="w-full mb-2" onClick={() => handleWatchSubmission(submission)}>
                        <Video className="w-4 h-4 ml-2" />
                        شاهد الفيديو
                      </Button>
                      
                      {/* Review button or pending text */}
                      {hasReview ? <Button variant="gold" className="w-full" onClick={() => handleWatchReview(submission)}>
                          <Play className="w-4 h-4 ml-2" />
                          شاهد المراجعة
                        </Button> : <p className="text-center text-xs text-muted-foreground py-2">
                          ⏳ في انتظار المراجعة
                        </p>}
                    </div>;
            }

            // Desktop: Horizontal layout
            return <div key={submission.id} className={`flex items-center gap-4 bg-background rounded-lg p-4 ${hasReview ? 'border-2 border-accent/50' : ''}`}>
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center ${hasReview ? 'bg-accent/20' : 'bg-primary/10'}`}>
                      <Video className={`w-5 h-5 ${hasReview ? 'text-accent' : 'text-primary'}`} />
                    </div>
                    <div className="flex-1">
                      <p className="font-medium text-foreground">فيديو #{index + 1}</p>
                      <p className="text-sm text-muted-foreground">
                        {formatDate(submission.created_at)}
                        {submission.duration_seconds && ` • ${formatDuration(submission.duration_seconds)}`}
                        {submission.file_size_bytes && ` • ${formatFileSize(submission.file_size_bytes)}`}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button variant="outline" size="sm" onClick={() => handleWatchSubmission(submission)}>
                        <Video className="w-4 h-4 ml-1" />
                        شاهد الفيديو
                      </Button>
                      {hasReview && <Button variant="gold" size="sm" onClick={() => handleWatchReview(submission)}>
                          <Play className="w-4 h-4 ml-1" />
                          شاهد المراجعة
                        </Button>}
                      <span className={`text-xs px-3 py-1 rounded-full ${status.className}`}>
                        {status.label}
                      </span>
                    </div>
                  </div>;
          })}
            </div>
          </div>}

        {/* Upload Section */}
        {canSubmit ? <div>
            <input ref={fileInputRef} type="file" accept="video/*" capture="user" onChange={handleFileSelect} className="hidden" disabled={isUploading} />
            
            <Button variant="gold" size="lg" className="w-full" onClick={() => fileInputRef.current?.click()} disabled={isUploading}>
              {isUploading ? <>
                  <Loader2 className="w-5 h-5 ml-2 animate-spin" />
                  جاري الرفع...
                </> : <>
                  <Video className="w-5 h-5 ml-2" />
                  سجّل فيديو غنائك
                </>}
            </Button>
          </div> : <div className="text-center py-4">
            <CheckCircle className="w-12 h-12 text-accent mx-auto mb-3" />
            <p className="text-foreground font-medium">لقد استخدمت جميع فرص الإرسال</p>
            <p className="text-sm text-muted-foreground">شكراً لمشاركتك!</p>
          </div>}
      </div>

      {/* Review Video Dialog */}
      <Dialog open={reviewDialogOpen} onOpenChange={setReviewDialogOpen}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle className="text-right flex items-center gap-2">
              <Crown className="w-5 h-5 text-accent" />
              فيديو المراجعة من المدرب
            </DialogTitle>
          </DialogHeader>
          
          <div className="space-y-4">
            <div className="aspect-video bg-black rounded-lg overflow-hidden">
              {isLoadingReview ? <div className="w-full h-full flex items-center justify-center">
                  <Loader2 className="w-8 h-8 animate-spin text-white" />
                </div> : reviewVideoUrl ? <video src={reviewVideoUrl} controls autoPlay className="w-full h-full" /> : <div className="w-full h-full flex items-center justify-center text-white/50">
                  فشل في تحميل الفيديو
                </div>}
            </div>

            {selectedSubmission && <p className="text-sm text-muted-foreground text-center">
                مراجعة لفيديوك المُرسل بتاريخ {formatDate(selectedSubmission.created_at)}
              </p>}

            <div className="flex justify-center">
              <Button variant="outline" onClick={() => setReviewDialogOpen(false)}>
                <X className="w-4 h-4 ml-2" />
                إغلاق
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Submission Video Dialog */}
      <Dialog open={submissionDialogOpen} onOpenChange={setSubmissionDialogOpen}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle className="text-right flex items-center gap-2">
              <Video className="w-5 h-5 text-primary" />
              الفيديو المُرسل
            </DialogTitle>
          </DialogHeader>
          
          <div className="space-y-4">
            <div className="aspect-video bg-black rounded-lg overflow-hidden">
              {isLoadingSubmission ? <div className="w-full h-full flex items-center justify-center">
                  <Loader2 className="w-8 h-8 animate-spin text-white" />
                </div> : submissionVideoUrl ? <video src={submissionVideoUrl} controls autoPlay className="w-full h-full" /> : <div className="w-full h-full flex items-center justify-center text-white/50">
                  فشل في تحميل الفيديو
                </div>}
            </div>

            {selectedSubmission && <p className="text-sm text-muted-foreground text-center">
                تم الإرسال بتاريخ {formatDate(selectedSubmission.created_at)}
                {selectedSubmission.duration_seconds && ` • ${formatDuration(selectedSubmission.duration_seconds)}`}
              </p>}

            <div className="flex justify-center">
              <Button variant="outline" onClick={() => setSubmissionDialogOpen(false)}>
                <X className="w-4 h-4 ml-2" />
                إغلاق
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>;
};
export default PremiumVideoSubmission;