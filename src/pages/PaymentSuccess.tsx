import { useEffect, useState } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { Loader2, AlertCircle, CheckCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import Header from "@/components/Header";
import Footer from "@/components/Footer";

const PaymentSuccess = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { refreshProfile } = useAuth();
  
  const [verifying, setVerifying] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    const verifyPayment = async () => {
      const order = searchParams.get('Order') || 'no-order';
      const sessionKey = `verify-payment-started-${order}`;
      if (sessionStorage.getItem(sessionKey)) {
        console.log('PaymentSuccess: Verification already started for this order, skipping duplicate');
        return;
      }
      sessionStorage.setItem(sessionKey, 'started');

      // Log all received parameters for debugging
      const allParams = Object.fromEntries(searchParams.entries());
      console.log('PaymentSuccess: Starting verification', { allParams });

      // NOTE: We always call verify-payment regardless of CCode
      // Let the backend decide based on all parameters

      try {
        console.log('PaymentSuccess: Calling verify-payment edge function...');
        
        const { data, error: verifyError } = await supabase.functions.invoke('verify-payment', {
          body: { 
            hypParams: allParams
          }
        });

        console.log('PaymentSuccess: Response received', { data, error: verifyError });

        if (verifyError) {
          console.error('PaymentSuccess: Function invocation error:', verifyError);
          setError("فشل التحقق من الدفع: " + (verifyError.message || "خطأ في الاتصال"));
          setVerifying(false);
          return;
        }

        if (data?.success) {
          console.log('PaymentSuccess: Verification successful', data);
          setSuccess(true);
          
          // If already processed and they're logged in, just refresh and redirect
          if (data.alreadyProcessed && data.hasPurchased) {
            await refreshProfile();
            navigate('/lessons');
            return;
          }

          // Show success and redirect to login
          setVerifying(false);
          
          // Auto-redirect to login after 3 seconds
          setTimeout(() => {
            navigate('/login?registered=true');
          }, 3000);
        } else {
          console.error('PaymentSuccess: Verification failed', data);
          if (data?.retryable) {
            console.log('PaymentSuccess: HYP unreachable, auto-reloading in 3 seconds');
            setError("جاري التحقق من الدفع، يرجى الانتظار...");
            setVerifying(false);
            setTimeout(() => {
              window.location.reload();
            }, 3000);
            return;
          }
          setError(data?.error || data?.message || "فشل التحقق من الدفع");
          setVerifying(false);
        }
      } catch (err) {
        console.error('PaymentSuccess: Unexpected exception:', err);
        setError("حدث خطأ غير متوقع");
        setVerifying(false);
      }
    };

    verifyPayment();
  }, []);

  return (
    <div className="min-h-screen bg-background flex flex-col" dir="rtl">
      <Header />
      
      <main className="flex-1 flex items-center justify-center py-16 px-4">
        <div className="max-w-md w-full">
          {verifying ? (
            <div className="text-center">
              <Loader2 className="h-16 w-16 text-primary animate-spin mx-auto mb-6" />
              <h1 className="text-2xl font-bold mb-2">جاري التحقق من الدفع...</h1>
              <p className="text-muted-foreground">يرجى الانتظار</p>
            </div>
          ) : success ? (
            <div className="text-center">
              <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-accent/20 mb-6">
                <CheckCircle className="h-12 w-12 text-accent" />
              </div>
              <h1 className="text-2xl font-bold mb-4 text-accent">تم الدفع بنجاح!</h1>
              <p className="text-muted-foreground mb-6">
                تم إنشاء حسابك وتفعيله. سيتم تحويلك لتسجيل الدخول...
              </p>
              <Button 
                variant="default" 
                className="w-full"
                onClick={() => navigate('/login?registered=true')}
              >
                تسجيل الدخول الآن
              </Button>
            </div>
          ) : error ? (
            <div className="text-center">
              <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-destructive/10 mb-6">
                <AlertCircle className="h-12 w-12 text-destructive" />
              </div>
              <h1 className="text-2xl font-bold mb-4">فشل التحقق من الدفع</h1>
              <p className="text-muted-foreground mb-8">{error}</p>
              
              <div className="space-y-4">
                <Button 
                  variant="outline" 
                  className="w-full"
                  onClick={() => navigate('/#pricing')}
                >
                  العودة للأسعار
                </Button>
                <p className="text-sm text-muted-foreground">
                  إذا تم خصم المبلغ من حسابك، يرجى التواصل معنا
                </p>
              </div>
            </div>
          ) : null}
        </div>
      </main>
      
      <Footer />
    </div>
  );
};

export default PaymentSuccess;
