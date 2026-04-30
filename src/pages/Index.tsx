import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Play, CheckCircle, Music, Mic, Ear, Wind, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import heroBg from "@/assets/hero-bg.jpg";

type TierType = 'regular' | 'premium';

// Regex to validate English-only names (letters, spaces, hyphens, apostrophes)
const ENGLISH_NAME_REGEX = /^[A-Za-z\s\-']+$/;

const Index = () => {
  const { toast } = useToast();
  const navigate = useNavigate();
  const [paymentDialogOpen, setPaymentDialogOpen] = useState(false);
  const [selectedTier, setSelectedTier] = useState<TierType>('regular');
  const [email, setEmail] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [pricing, setPricing] = useState<{ regular: number; premium: number; isEarlyBird: boolean; discountEndsAt: string } | null>(null);
  const [countdown, setCountdown] = useState<{ days: number; hours: number; minutes: number; seconds: number } | null>(null);

  useEffect(() => {
    if (!pricing?.discountEndsAt || !pricing?.isEarlyBird) return;
    const target = new Date(pricing.discountEndsAt).getTime();
    const tick = () => {
      const diff = Math.max(0, target - Date.now());
      if (diff === 0) { setCountdown(null); return; }
      setCountdown({
        days: Math.floor(diff / 86400000),
        hours: Math.floor((diff % 86400000) / 3600000),
        minutes: Math.floor((diff % 3600000) / 60000),
        seconds: Math.floor((diff % 60000) / 1000),
      });
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [pricing?.discountEndsAt, pricing?.isEarlyBird]);

  useEffect(() => {
    supabase.functions.invoke('get-pricing').then(({ data }) => {
      if (data) setPricing(data);
    });
  }, []);

  const handleSubscribeClick = (tier: TierType) => {
    setSelectedTier(tier);
    setPaymentDialogOpen(true);
  };

  const validateEnglishName = (name: string): boolean => {
    return ENGLISH_NAME_REGEX.test(name.trim());
  };

  const handlePaymentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!firstName.trim() || !validateEnglishName(firstName)) {
      toast({
        title: "خطأ",
        description: "يرجى إدخال الاسم الأول بالإنجليزية فقط",
        variant: "destructive"
      });
      return;
    }

    if (!lastName.trim() || !validateEnglishName(lastName)) {
      toast({
        title: "خطأ",
        description: "يرجى إدخال اسم العائلة بالإنجليزية فقط",
        variant: "destructive"
      });
      return;
    }
    
    if (!email || !email.includes('@')) {
      toast({
        title: "خطأ",
        description: "يرجى إدخال بريد إلكتروني صحيح",
        variant: "destructive"
      });
      return;
    }

    if (!password || password.length < 6) {
      toast({
        title: "خطأ",
        description: "كلمة المرور يجب أن تكون 6 أحرف على الأقل",
        variant: "destructive"
      });
      return;
    }

    if (password !== confirmPassword) {
      toast({
        title: "خطأ",
        description: "كلمتا المرور غير متطابقتين",
        variant: "destructive"
      });
      return;
    }

    setIsProcessing(true);

    try {
      const { data, error } = await supabase.functions.invoke('create-payment-session', {
        body: { email, tier: selectedTier, firstName: firstName.trim(), lastName: lastName.trim(), password, phone }
      });

      // The edge function returns structured errors in `data` even on non-2xx,
      // but supabase-js puts the raw Response object on error.context for
      // non-2xx responses, NOT the parsed JSON body. We need to read it.
      let payload: any = data;
      const ctx = (error as any)?.context;
      if (!payload && ctx) {
        if (typeof ctx.json === 'function') {
          try { payload = await ctx.clone().json(); } catch { /* ignore */ }
        } else if (typeof ctx === 'object') {
          payload = ctx; // already-parsed (older supabase-js)
        }
      }

      // Handle existing user (duplicate purchase prevention)
      if (payload?.existingUser || payload?.stage === 'duplicate_purchase' || payload?.stage === 'duplicate_auth_user') {
        toast({
          title: "تم شراء الدورة مسبقاً",
          description: "هذا البريد الإلكتروني اشترك بالفعل في الدورة. يرجى تسجيل الدخول للوصول إلى دروسك.",
          variant: "default"
        });
        setPaymentDialogOpen(false);
        setIsProcessing(false);
        navigate('/login');
        return;
      }

      // Structured failure from edge function
      if (payload?.ok === false) {
        const stageMessages: Record<string, string> = {
          parse_request: "بيانات غير صحيحة. يرجى المراجعة والمحاولة مرة أخرى.",
          env_check: "خطأ في إعدادات الدفع. يرجى التواصل مع الدعم.",
          profile_lookup: "تعذّر التحقق من الحساب. يرجى المحاولة مرة أخرى.",
          user_create: "تعذّر إنشاء الحساب. يرجى المحاولة مرة أخرى.",
          pending_purchase_insert: "تعذّر تسجيل الطلب. يرجى المحاولة مرة أخرى.",
          hyp_sign: "تعذّر الاتصال بمزود الدفع. يرجى المحاولة بعد قليل.",
        };
        const friendly = stageMessages[payload.stage as string] || payload.error || "حدث خطأ غير متوقع";
        console.error('Payment session failed:', payload);
        toast({
          title: "خطأ في الدفع",
          description: friendly,
          variant: "destructive"
        });
        setIsProcessing(false);
        return;
      }

      if (error) {
        throw new Error(error.message);
      }

      if (data?.paymentUrl) {
        window.location.href = data.paymentUrl;
      } else {
        throw new Error('لم يتم إنشاء رابط الدفع');
      }
    } catch (err) {
      console.error('Payment session error:', err);
      toast({
        title: "خطأ في الدفع",
        description: err instanceof Error ? err.message : "حدث خطأ غير متوقع",
        variant: "destructive"
      });
      setIsProcessing(false);
    }
  };
  const learningPoints = [{
    icon: Wind,
    text: "تقنيات التنفس الصحيحة للغناء"
  }, {
    icon: Mic,
    text: "الرنين والتحكم بالصوت"
  }, {
    icon: Music,
    text: "المرونة الصوتية وتوسيع المدى"
  }, {
    icon: Ear,
    text: "تدريب الأذن وتحسين النغمة"
  }];
  const previewClips = [{
    title: "من الدرس التحليلي",
    duration: "1:17",
    video: "/videos/Promo_3_-_Song_Breakdown.mp4"
  }, {
    title: "من تمرين التحالي",
    duration: "0:28",
    video: "/videos/Promo_1_-_Ta7ali_1.mp4"
  }, {
    title: "من درس الدقة بالنغمات",
    duration: "0:30",
    video: "/videos/Promo_2_-_Ear_Training.mp4"
  }];
  const faqs = [{
    question: "هل الدورة مناسبة للمبتدئين؟",
    answer: "نعم، تم تصميم الدورة لتناسب جميع المستويات من المبتدئين حتى المتقدمين. نبدأ من الأساسيات ونتدرج حتى التقنيات المتقدمة."
  }, {
    question: "كم مدة الوصول للدورة؟",
    answer: "بمجرد الاشتراك، ستحصل على وصول مدى الحياة لجميع الدروس والتحديثات المستقبلية."
  }, {
    question: "هل يمكنني مشاهدة الدروس على الهاتف؟",
    answer: "نعم، المنصة متوافقة تماماً مع جميع الأجهزة: الهواتف الذكية، الأجهزة اللوحية، والحواسيب."
  }];
  return <div className="min-h-screen bg-background">
      <Header />

      {/* Hero Section */}
      <section className="min-h-[80vh] flex items-center bg-background">
        <div className="container py-16">
          {/* Outer shared hero card */}
          <div className="grid grid-cols-1 lg:grid-cols-[2fr_3fr] rounded-3xl overflow-hidden shadow-2xl bg-background/70 border border-border/40">
            {/* LEFT (in RTL): text ~40% */}
            <div className="flex items-center">
              <div className="w-full px-8 py-10 lg:px-12 lg:py-12 bg-background/90 backdrop-blur-sm">
                <span className="inline-block px-4 py-2 rounded-full bg-accent/20 text-accent font-medium text-sm mb-6">
                  دورة أونلاين شاملة
                </span>
                <h1 className="text-4xl lg:text-6xl font-bold text-foreground leading-tight mb-6 md:text-9xl pb-[3px]">
                  أكاديمية الغناء
                  <span className="block text-gradient-gold mt-2">دورة شاملة لتطوير الصوت</span>
                </h1>
                <p className="text-lg md:text-xl text-muted-foreground leading-relaxed mb-8">طوّر موهبتك وتعلم الغناء بالطريقة الصحيحة خلال أسابيع مع الفنان الياس جوليانوس.</p>
                <div className="flex flex-col sm:flex-row gap-4 justify-start">
                  <Button variant="gold" size="lg" asChild>
                    <a href="#pricing">اشترك الآن</a>
                  </Button>
                  <Button variant="outline" size="lg" asChild>
                    <Link to="/login">تسجيل الدخول</Link>
                  </Button>
                </div>
              </div>
            </div>

            {/* RIGHT (in RTL): photo ~60% */}
            <div className="relative h-[260px] sm:h-[360px] lg:h-[520px]">
              <div className="absolute inset-0 bg-cover bg-center bg-no-repeat" style={{
              backgroundImage: `url(${heroBg})`
            }} />
              {/* Gradient to blend into text side */}
              <div className="absolute inset-y-0 left-0 w-32 bg-gradient-to-r from-background/70 via-background/20 to-transparent pointer-events-none" />
            </div>
          </div>
        </div>
      </section>

      {/* Preview Section */}
      <section className="py-20 bg-secondary/30">
        <div className="container">
          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-bold text-foreground mb-4">عينة من الدورة</h2>
            <p className="text-muted-foreground text-lg">شاهد بعض المقاطع لتتعرف على أسلوب التدريس</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {previewClips.map((clip, index) => <div key={index} className="group relative bg-card rounded-xl overflow-hidden shadow-card hover:shadow-lg transition-all duration-300">
                <div className="aspect-video bg-secondary">
                  <video src={`${clip.video}#t=0.5`} controls playsInline className="w-full h-full object-cover" preload="metadata" />
                </div>
                <div className="p-4">
                  <h3 className="font-semibold text-foreground mb-1">{clip.title}</h3>
                  <p className="text-sm text-muted-foreground">{clip.duration}</p>
                </div>
              </div>)}
          </div>
        </div>
      </section>

      {/* About Course Section */}
      <section className="py-20">
        <div className="container">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
            <div>
              <h2 className="text-3xl md:text-4xl font-bold text-foreground mb-6">عن الدورة</h2>
              <p className="text-lg text-muted-foreground leading-relaxed mb-6">أكاديمية الغناء هي دورة تعليمية شاملة مع الفنان الياس جوليانوس تهدف إلى تطوير قدراتك الصوتية من الألف إلى الياء. الدورة تشمل 9 دروس نظرية و أكتر من 30  تمرين للمواضيع المختلفة. تم تصميم المنهج بعناية ليناسب جميع المستويات، مع تركيز على التطبيق العملي والتمارين اليومية.</p>
              <p className="text-lg text-muted-foreground leading-relaxed">
                ستتعلم معنا أساسيات تطوير الصوت بطريقة صحية وعملية، وممارسة دروس هذه الدورة سوف تؤدي الى ارتفاع ملحوظ في
                مستوى ادائك خلال اسابيع معدودة.
              </p>
            </div>

            <div className="bg-card-gradient rounded-2xl p-8 shadow-card">
              <h3 className="text-2xl font-bold text-foreground mb-6">ماذا ستتعلم؟</h3>
              <div className="space-y-4">
                {learningPoints.map((point, index) => <div key={index} className="flex items-center gap-4 p-4 rounded-xl bg-background/50 hover:bg-background transition-colors">
                    <div className="w-12 h-12 rounded-full bg-accent/20 flex items-center justify-center flex-shrink-0">
                      <point.icon className="w-6 h-6 text-accent" />
                    </div>
                    <span className="text-foreground font-medium">{point.text}</span>
                  </div>)}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Pricing Section */}
      <section id="pricing" className="py-20 bg-hero-gradient">
        <div className="container">
          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-bold mb-4 text-primary-foreground">اشترك الآن</h2>
            <p className="text-lg text-accent font-semibold">استثمر في موهبتك وابدأ رحلتك نحو الاحتراف</p>
            {pricing?.isEarlyBird && (
              <div className="mt-6 inline-block bg-accent/20 border border-accent/40 rounded-2xl px-6 py-3">
                <p className="font-bold text-lg text-primary-foreground">🔥 سعر إطلاق لمدة أسبوعين فقط! 🔥</p>
                {countdown && (
                  <div className="flex justify-center gap-4 mt-3">
                    {[
                      { value: countdown.days, label: "يوم" },
                      { value: countdown.hours, label: "ساعة" },
                      { value: countdown.minutes, label: "دقيقة" },
                      { value: countdown.seconds, label: "ثانية" },
                    ].map((unit) => (
                      <div key={unit.label} className="flex flex-col items-center">
                        <span className="text-2xl font-bold text-accent tabular-nums">{String(unit.value).padStart(2, '0')}</span>
                        <span className="text-xs text-muted-foreground">{unit.label}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-4xl mx-auto">
            {/* Regular Tier */}
            <div className="bg-background rounded-2xl p-8 shadow-lg">
              <div className="mb-6 text-center">
                <span className="inline-block px-3 py-1 rounded-full bg-secondary text-foreground text-sm font-medium mb-3">المسار الاساسي</span>
                {pricing?.isEarlyBird && (
                  <Badge className="mb-2 text-sm border-muted-foreground bg-destructive text-primary-foreground">سعر إطلاق محدود</Badge>
                )}
                <div className="flex items-baseline justify-center gap-2">
                  {pricing ? (
                    <>
                      <span className="text-5xl font-bold text-foreground">{pricing.regular}</span>
                    </>
                  ) : (
                    <Skeleton className="h-12 w-24" />
                  )}
                  <span className="text-2xl text-muted-foreground">شيكل</span>
                </div>
              </div>

              <ul className="space-y-3 mb-8 text-right">
                {["وصول مدى الحياة", "9 دروس نظرية شاملة", "30+ تمرين تطبيقي موجّه", "ملائم لجميع المستويات"].map((feature, index) => <li key={index} className="flex items-center gap-3">
                    <CheckCircle className="w-5 h-5 text-accent flex-shrink-0" />
                    <span className="text-foreground">{feature}</span>
                  </li>)}
              </ul>

              <Button 
                variant="outline" 
                size="lg" 
                className="w-full"
                onClick={() => handleSubscribeClick('regular')}
              >
                اشترك الآن
              </Button>
            </div>

            {/* Premium Tier */}
            <div className="bg-background rounded-2xl p-8 shadow-lg border-2 border-accent relative">
              <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                <span className="px-4 py-1 rounded-full bg-accent text-accent-foreground text-sm font-bold">
                  Premium
                </span>
              </div>
              
              <div className="mb-6 text-center">
                <span className="inline-block px-3 py-1 rounded-full bg-accent/20 text-accent text-sm font-bold mb-3">المسار الاساسي + تقييم شخصي</span>
                {pricing?.isEarlyBird && (
                  <Badge className="mb-2 text-sm border-muted-foreground bg-destructive text-primary-foreground">سعر إطلاق محدود</Badge>
                )}
                <div className="flex items-baseline justify-center gap-2">
                  {pricing ? (
                    <span className="text-5xl font-bold text-foreground">{pricing.premium}</span>
                  ) : (
                    <Skeleton className="h-12 w-24" />
                  )}
                  <span className="text-2xl text-muted-foreground">شيكل</span>
                </div>
              </div>

              <ul className="space-y-3 mb-8 text-right">
                {["كل مميزات المسار الاساسي", "3 فيديوهات تقييم شخصي", "ملاحظات مفصّلة من الياس"].map((feature, index) => <li key={index} className="flex items-center gap-3">
                    <CheckCircle className="w-5 h-5 text-accent flex-shrink-0" />
                    <span className="text-foreground">{feature}</span>
                  </li>)}
              </ul>

              <div className="bg-accent/10 rounded-lg p-4 mb-6 text-right">
                <p className="text-sm text-muted-foreground">
                  أرسل حتى 3 فيديوهات غناء (دقيقة واحدة لكل فيديو). يُنصح بإرسال فيديو في البداية، واحد في المنتصف، وواحد في النهاية.
                </p>
              </div>

              <Button 
                variant="gold" 
                size="lg" 
                className="w-full"
                onClick={() => handleSubscribeClick('premium')}
              >
                اشترك الآن
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section className="py-20">
        <div className="container">
          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-bold text-foreground mb-4">أسئلة شائعة</h2>
            <p className="text-muted-foreground text-lg">إجابات على أكثر الأسئلة شيوعاً</p>
          </div>

          <div className="max-w-2xl mx-auto">
            <Accordion type="single" collapsible className="space-y-4">
              {faqs.map((faq, index) => <AccordionItem key={index} value={`item-${index}`} className="bg-card rounded-xl px-6 shadow-card border-none">
                  <AccordionTrigger className="text-foreground font-medium text-right hover:no-underline py-5">
                    {faq.question}
                  </AccordionTrigger>
                  <AccordionContent className="text-muted-foreground pb-5">{faq.answer}</AccordionContent>
                </AccordionItem>)}
            </Accordion>
          </div>

          <div className="text-center mt-12">
            <p className="text-muted-foreground mb-4">مشترك بالفعل؟</p>
            <Button variant="outline" asChild>
              <Link to="/login">تسجيل الدخول للوصول للدروس</Link>
            </Button>
          </div>
        </div>
      </section>

      <Footer />

      {/* Payment Email Dialog */}
      <Dialog open={paymentDialogOpen} onOpenChange={setPaymentDialogOpen}>
        <DialogContent className="sm:max-w-md" dir="rtl">
          <DialogHeader>
            <DialogTitle className="text-right">
              الاشتراك في {selectedTier === 'premium' ? 'المسار المميز' : 'المسار الاساسي'}
            </DialogTitle>
            <DialogDescription className="text-right">
              أدخل بريدك الإلكتروني للمتابعة إلى صفحة الدفع
            </DialogDescription>
          </DialogHeader>
          
          <form onSubmit={handlePaymentSubmit} className="space-y-4">
            {/* First Name */}
            <div className="space-y-2">
              <Label htmlFor="firstName" className="text-right block">الاسم الأول (بالإنجليزية)</Label>
              <Input
                id="firstName"
                type="text"
                placeholder="First Name"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                className="text-left"
                dir="ltr"
                required
              />
            </div>

            {/* Last Name */}
            <div className="space-y-2">
              <Label htmlFor="lastName" className="text-right block">اسم العائلة (بالإنجليزية)</Label>
              <Input
                id="lastName"
                type="text"
                placeholder="Last Name"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                className="text-left"
                dir="ltr"
                required
              />
              <p className="text-xs text-muted-foreground text-right">
                يرجى كتابة الاسم بالإنجليزية فقط لمعالجة الدفع
              </p>
            </div>

            {/* Phone */}
            <div className="space-y-2">
              <Label htmlFor="phone" className="text-right block">رقم الهاتف</Label>
              <Input
                id="phone"
                type="tel"
                placeholder="رقم الهاتف"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="text-left"
                dir="ltr"
              />
            </div>

            {/* Email */}
            <div className="space-y-2">
              <Label htmlFor="email" className="text-right block">البريد الإلكتروني</Label>
              <Input
                id="email"
                type="email"
                placeholder="example@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="text-left"
                dir="ltr"
                required
              />
            </div>

            {/* Password */}
            <div className="space-y-2">
              <Label htmlFor="password" className="text-right block">كلمة المرور</Label>
              <Input
                id="password"
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="text-left"
                dir="ltr"
                required
                minLength={6}
              />
              <p className="text-xs text-muted-foreground text-right">
                6 أحرف على الأقل - ستستخدم لتسجيل الدخول لاحقاً
              </p>
            </div>

            {/* Confirm Password */}
            <div className="space-y-2">
              <Label htmlFor="confirmPassword" className="text-right block">تأكيد كلمة المرور</Label>
              <Input
                id="confirmPassword"
                type="password"
                placeholder="••••••••"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="text-left"
                dir="ltr"
                required
              />
            </div>

            <div className="bg-muted/50 rounded-lg p-3 text-right">
              <p className="text-sm font-medium">
                المبلغ: {selectedTier === 'premium' ? (pricing?.premium ?? '...') : (pricing?.regular ?? '...')} شيكل
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                سيتم إنشاء حسابك ثم توجيهك للدفع
              </p>
            </div>

            <Button 
              type="submit" 
              className="w-full" 
              variant={selectedTier === 'premium' ? 'gold' : 'default'}
              disabled={isProcessing}
            >
              {isProcessing ? (
                <>
                  <Loader2 className="ml-2 h-4 w-4 animate-spin" />
                  جاري إنشاء الحساب...
                </>
              ) : (
                'إنشاء حساب والمتابعة للدفع'
              )}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>;
};
export default Index;
