import { useSearchParams, useNavigate } from "react-router-dom";
import { XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import Header from "@/components/Header";
import Footer from "@/components/Footer";

const PaymentFailed = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const email = searchParams.get("email") || "";
  const tier = searchParams.get("tier") || "regular";
  const errorCode = searchParams.get("CCode") || searchParams.get("Error") || "";

  const getErrorMessage = (code: string) => {
    // Common HYP error codes
    const errorMessages: Record<string, string> = {
      '1': 'بطاقة الائتمان مرفوضة',
      '2': 'بطاقة الائتمان محظورة',
      '3': 'اتصل بشركة بطاقة الائتمان',
      '4': 'العملية مرفوضة',
      '5': 'بطاقة مسروقة',
      '6': 'خطأ في الاتصال',
      '33': 'انتهت صلاحية البطاقة',
      '36': 'البطاقة غير صالحة',
      '57': 'العملية غير مسموح بها',
      '65': 'تم تجاوز حد العمليات',
    };
    return errorMessages[code] || 'فشلت عملية الدفع';
  };

  return (
    <div className="min-h-screen bg-background flex flex-col" dir="rtl">
      <Header />
      
      <main className="flex-1 flex items-center justify-center py-16 px-4">
        <div className="max-w-md w-full text-center">
          <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-destructive/10 mb-6">
            <XCircle className="h-12 w-12 text-destructive" />
          </div>
          
          <h1 className="text-3xl font-bold mb-4">فشلت عملية الدفع</h1>
          
          <p className="text-lg text-muted-foreground mb-2">
            {getErrorMessage(errorCode)}
          </p>
          
          {errorCode && (
            <p className="text-sm text-muted-foreground mb-8">
              رمز الخطأ: {errorCode}
            </p>
          )}
          
          <div className="space-y-4">
            <Button 
              size="lg"
              className="w-full"
              onClick={() => navigate('/#pricing')}
            >
              المحاولة مرة أخرى
            </Button>
            
            <Button 
              variant="outline" 
              className="w-full"
              onClick={() => navigate('/')}
            >
              العودة للصفحة الرئيسية
            </Button>
          </div>
          
          <p className="text-sm text-muted-foreground mt-8">
            إذا استمرت المشكلة، يرجى التواصل معنا للمساعدة
          </p>
        </div>
      </main>
      
      <Footer />
    </div>
  );
};

export default PaymentFailed;
