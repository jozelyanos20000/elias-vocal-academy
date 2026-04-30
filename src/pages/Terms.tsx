import Header from "@/components/Header";
import Footer from "@/components/Footer";

const Terms = () => {
  return (
    <div className="min-h-screen bg-background" dir="rtl">
      <Header />
      <main className="container py-12 max-w-3xl">
        <h1 className="text-3xl font-bold text-foreground mb-8">شروط الاستخدام</h1>

        <div className="prose prose-lg text-muted-foreground space-y-6">
          <section>
            <h2 className="text-xl font-semibold text-foreground">1. مقدمة</h2>
            <p>مرحباً بك في أكاديمية الغناء - Elias Vocal Academy. باستخدامك لهذا الموقع والخدمات المقدمة، فإنك توافق على الالتزام بهذه الشروط والأحكام.</p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-foreground">2. الخدمات المقدمة</h2>
            <p>نقدم دورات تعليمية في الغناء عبر الإنترنت تشمل دروس فيديو مسجلة ومراجعة أداء شخصية (للمشتركين المميزين). جميع المحتويات محمية بحقوق الملكية الفكرية.</p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-foreground">3. الحساب والتسجيل</h2>
            <p>أنت مسؤول عن الحفاظ على سرية معلومات حسابك وكلمة المرور. يُسمح باستخدام الحساب من جهازين كحد أقصى. أي استخدام غير مصرح به قد يؤدي إلى تعليق الحساب.</p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-foreground">4. الدفع والاشتراك</h2>
            <p>الأسعار المعروضة على الموقع هي الأسعار النهائية. بمجرد إتمام عملية الشراء، يتم منحك حق الوصول الفوري إلى المحتوى التعليمي.</p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-foreground">5. سياسة الاسترداد</h2>
            <p>نظراً لطبيعة المحتوى الرقمي، لا يمكن استرداد المبالغ المدفوعة بعد الوصول إلى المحتوى. إذا واجهت مشكلة تقنية تمنعك من الوصول، يرجى التواصل معنا وسنعمل على حلها.</p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-foreground">6. حقوق الملكية الفكرية</h2>
            <p>جميع المحتويات المقدمة (فيديوهات، نصوص، صور) هي ملكية حصرية لأكاديمية الغناء. يُمنع نسخ أو توزيع أو مشاركة أي محتوى دون إذن كتابي مسبق.</p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-foreground">7. تقييد المسؤولية</h2>
            <p>نبذل قصارى جهدنا لتقديم محتوى تعليمي عالي الجودة، لكننا لا نضمن نتائج محددة. النتائج تعتمد على التزام المتعلم وممارسته.</p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-foreground">8. التواصل</h2>
            <p>لأي استفسارات حول هذه الشروط، يمكنك التواصل معنا عبر البريد الإلكتروني: eliasvocalacademy@gmail.com</p>
          </section>

          <p className="text-sm text-muted-foreground/70 pt-4">آخر تحديث: فبراير 2026</p>
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default Terms;
