import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { CheckCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import Header from "@/components/Header";
import Footer from "@/components/Footer";

const RegistrationReceived = () => {
  const navigate = useNavigate();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <div className="min-h-screen bg-background flex flex-col" dir="rtl">
      <Header />

      <main className="flex-1 flex items-center justify-center py-16 px-4">
        <div className="max-w-md w-full">
          <div className="text-center">
            <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-accent/20 mb-6">
              <CheckCircle className="h-12 w-12 text-accent" />
            </div>
            <h1 className="text-2xl font-bold mb-4 text-accent">
              تم استلام طلبك بنجاح!
            </h1>
            <p className="text-muted-foreground mb-8 leading-relaxed">
              شكراً لاهتمامك بأكاديمية الياس للغناء. سنتواصل معك قريباً لإتمام عملية التسجيل.
            </p>
            <Button
              variant="default"
              className="w-full"
              onClick={() => navigate('/')}
            >
              العودة للرئيسية
            </Button>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default RegistrationReceived;
