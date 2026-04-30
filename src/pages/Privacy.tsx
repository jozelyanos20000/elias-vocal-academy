import Header from "@/components/Header";
import Footer from "@/components/Footer";

const Privacy = () => {
  return (
    <div className="min-h-screen bg-background" dir="rtl">
      <Header />
      <main className="container py-12 max-w-3xl">
        <h1 className="text-3xl font-bold text-foreground mb-8">سياسة الخصوصية</h1>

        <div className="prose prose-lg text-muted-foreground space-y-6">
          <section>
            <h2 className="text-xl font-semibold text-foreground">1. المعلومات التي نجمعها</h2>
            <p>نجمع المعلومات التالية عند إنشاء حسابك واستخدام خدماتنا:</p>
            <ul className="list-disc pr-6 space-y-1">
              <li>الاسم الكامل والبريد الإلكتروني</li>
              <li>معلومات الدفع (تتم معالجتها بشكل آمن عبر مزود الدفع)</li>
              <li>معلومات الجهاز لأغراض الأمان (بصمة الجهاز)</li>
              <li>تقدمك في الدروس</li>
              <li>مقاطع الفيديو المرسلة للمراجعة (للمشتركين المميزين)</li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-foreground">2. كيف نستخدم معلوماتك</h2>
            <p>نستخدم معلوماتك للأغراض التالية:</p>
            <ul className="list-disc pr-6 space-y-1">
              <li>إدارة حسابك وتقديم الخدمات التعليمية</li>
              <li>معالجة المدفوعات وتأكيد الاشتراكات</li>
              <li>حماية حسابك من الاستخدام غير المصرح به</li>
              <li>تحسين خدماتنا وتجربة المستخدم</li>
              <li>التواصل معك بخصوص حسابك أو تحديثات الخدمة</li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-foreground">3. حماية البيانات</h2>
            <p>نتخذ إجراءات أمنية مناسبة لحماية معلوماتك الشخصية من الوصول غير المصرح به أو التعديل أو الإفصاح أو الإتلاف. تشمل هذه الإجراءات التشفير وسياسات الوصول المقيدة.</p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-foreground">4. مشاركة المعلومات</h2>
            <p>لا نبيع أو نؤجر معلوماتك الشخصية لأطراف ثالثة. قد نشارك معلوماتك فقط مع:</p>
            <ul className="list-disc pr-6 space-y-1">
              <li>مزودي خدمات الدفع لمعالجة المعاملات</li>
              <li>مزودي الاستضافة والبنية التحتية التقنية</li>
              <li>الجهات القانونية عند الاقتضاء بموجب القانون</li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-foreground">5. حقوقك</h2>
            <p>يحق لك:</p>
            <ul className="list-disc pr-6 space-y-1">
              <li>الوصول إلى بياناتك الشخصية وطلب نسخة منها</li>
              <li>طلب تصحيح أو حذف بياناتك</li>
              <li>الاعتراض على معالجة بياناتك</li>
              <li>سحب موافقتك في أي وقت</li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-foreground">6. ملفات تعريف الارتباط</h2>
            <p>نستخدم ملفات تعريف الارتباط الأساسية لتشغيل الموقع وتسجيل الدخول. لا نستخدم ملفات تعريف ارتباط للتتبع الإعلاني.</p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-foreground">7. التواصل</h2>
            <p>لأي استفسارات حول سياسة الخصوصية، يمكنك التواصل معنا عبر البريد الإلكتروني: eliasvocalacademy@gmail.com</p>
          </section>

          <p className="text-sm text-muted-foreground/70 pt-4">آخر تحديث: فبراير 2026</p>
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default Privacy;
