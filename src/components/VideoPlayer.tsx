import { useState, useEffect, useCallback, useRef } from "react";
import { Loader2, AlertCircle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

interface VideoPlayerProps {
  lessonVideoId: string;
  fingerprint: string;
  deviceName?: string;
  title?: string;
  onProgress?: (progressSeconds: number, completed: boolean) => void;
  onDeviceBlocked?: (devices: DeviceInfo[]) => void;
}

interface DeviceInfo {
  id: string;
  device_name: string;
  last_used_at: string;
  is_current: boolean;
}

const VideoPlayer = ({ 
  lessonVideoId, 
  fingerprint, 
  deviceName,
  title, 
  onProgress,
  onDeviceBlocked 
}: VideoPlayerProps) => {
  const [otp, setOtp] = useState<string | null>(null);
  const [playbackInfo, setPlaybackInfo] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deviceBlocked, setDeviceBlocked] = useState(false);
  const progressIntervalRef = useRef<number | null>(null);
  const lastProgressRef = useRef<number>(0);

  const fetchOtp = async () => {
    setIsLoading(true);
    setError(null);
    setDeviceBlocked(false);

    try {
      const { data, error: invokeError } = await supabase.functions.invoke("get-video-otp", {
        body: { lessonVideoId, fingerprint, deviceName },
      });

      if (invokeError) {
        console.error("Error fetching video OTP:", invokeError);
        setError("فشل في تحميل الفيديو. يرجى المحاولة مرة أخرى.");
        return;
      }

      if (data.error) {
        if (data.deviceBlocked) {
          setDeviceBlocked(true);
          setError(data.message || "هذا الجهاز غير مسجل. يرجى تسجيل الدخول مرة أخرى.");
          if (onDeviceBlocked && data.devices) {
            onDeviceBlocked(data.devices);
          }
        } else {
          setError(data.error);
        }
        return;
      }

      setOtp(data.otp);
      setPlaybackInfo(data.playbackInfo);
    } catch (err) {
      console.error("Unexpected error fetching OTP:", err);
      setError("حدث خطأ غير متوقع. يرجى المحاولة مرة أخرى.");
    } finally {
      setIsLoading(false);
    }
  };

  // Save progress to server
  const saveProgress = useCallback(async (progressSeconds: number, completed: boolean = false) => {
    try {
      await supabase.functions.invoke("update-video-progress", {
        body: { 
          lessonVideoId, 
          progressSeconds,
          completed 
        },
      });
      
      if (onProgress) {
        onProgress(progressSeconds, completed);
      }
    } catch (err) {
      console.error("Failed to save progress:", err);
    }
  }, [lessonVideoId, onProgress]);

  // Listen for messages from VdoCipher iframe (for progress tracking)
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      // VdoCipher sends player events via postMessage
      if (event.data && typeof event.data === 'object') {
        const { event: eventType, data } = event.data;
        
        if (eventType === 'timeupdate' && data?.currentTime) {
          lastProgressRef.current = Math.floor(data.currentTime);
        }
        
        if (eventType === 'ended') {
          saveProgress(lastProgressRef.current, true);
        }
        
        if (eventType === 'pause') {
          saveProgress(lastProgressRef.current, false);
        }
      }
    };

    window.addEventListener('message', handleMessage);
    
    return () => {
      window.removeEventListener('message', handleMessage);
    };
  }, [saveProgress]);

  // Periodic progress save (every 30 seconds)
  useEffect(() => {
    if (otp && playbackInfo) {
      progressIntervalRef.current = window.setInterval(() => {
        if (lastProgressRef.current > 0) {
          saveProgress(lastProgressRef.current, false);
        }
      }, 30000);
    }

    return () => {
      if (progressIntervalRef.current) {
        clearInterval(progressIntervalRef.current);
      }
      // Save final progress on unmount
      if (lastProgressRef.current > 0) {
        saveProgress(lastProgressRef.current, false);
      }
    };
  }, [otp, playbackInfo, saveProgress]);

  useEffect(() => {
    if (lessonVideoId && fingerprint) {
      fetchOtp();
    }
  }, [lessonVideoId, fingerprint]);

  if (isLoading) {
    return (
      <div className="aspect-video bg-card rounded-xl flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="w-8 h-8 text-primary animate-spin" />
          <p className="text-muted-foreground text-sm">جاري تحميل الفيديو...</p>
        </div>
      </div>
    );
  }

  if (error || !otp || !playbackInfo) {
    return (
      <div className="aspect-video bg-card rounded-xl flex items-center justify-center">
        <div className="flex flex-col items-center gap-4 text-center p-6">
          <div className="w-16 h-16 rounded-full bg-destructive/10 flex items-center justify-center">
            <AlertCircle className="w-8 h-8 text-destructive" />
          </div>
          <div>
            <p className="text-foreground font-medium mb-1">
              {deviceBlocked ? "الجهاز غير مسجل" : "فشل تحميل الفيديو"}
            </p>
            <p className="text-muted-foreground text-sm">
              {error || "يرجى المحاولة مرة أخرى"}
            </p>
          </div>
          {!deviceBlocked && (
            <Button onClick={fetchOtp} variant="outline" size="sm">
              <RefreshCw className="w-4 h-4 ml-2" />
              إعادة المحاولة
            </Button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="aspect-video bg-card rounded-xl overflow-hidden">
      <iframe
        src={`https://player.vdocipher.com/v2/?otp=${otp}&playbackInfo=${playbackInfo}`}
        style={{ width: "100%", height: "100%", border: 0 }}
        allow="encrypted-media"
        allowFullScreen
        title={title || "Video Player"}
      />
    </div>
  );
};

export default VideoPlayer;
