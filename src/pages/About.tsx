import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Award, Heart, Target, Users } from "lucide-react";
import instructorImage from "@/assets/instructor.jpg";
const About = () => {
  const values = [{
    icon: Heart,
    title: "شغف بالتعليم",
    description: "نؤمن بأن كل شخص يملك صوتاً جميلاً ينتظر الاكتشاف"
  }, {
    icon: Target,
    title: "منهج واضح",
    description: "نقدم محتوى منظم ومتدرج يناسب جميع المستويات"
  }, {
    icon: Users,
    title: "دعم مستمر",
    description: "نرافق طلابنا في كل خطوة من رحلتهم التعليمية"
  }, {
    icon: Award,
    title: "نتائج ملموسة",
    description: "نركز على التطبيق العملي لضمان تحقيق تقدم حقيقي"
  }];
  return <div className="min-h-screen bg-background">
      <Header />

      {/* Hero Section */}
      <section className="py-16 md:py-24">
        <div className="container">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
            <div className="order-2 lg:order-1">
              <span className="inline-block px-4 py-2 rounded-full bg-accent/20 text-accent font-medium text-sm mb-6">
                تعرف على مدربك
              </span>
              <h1 className="text-3xl md:text-4xl lg:text-5xl font-bold text-foreground leading-tight mb-6">من انا</h1>
              <p className="text-lg text-muted-foreground leading-relaxed mb-6">مرحباً بكم في أكاديمية الغناء! أنا الياس جوليانوس, الي 30 سنة بمجال الغناء وصاحب لقب تاني بموضوع الموسيقى. بملك خبرة تمتد فوق ال20 سنة في كل ما بخص تطوير الصوت. هدفي من الدورة هو مساعدة الآخرين على اكتشاف إمكانياتهم الصوتية والتعبير عن أنفسهم من خلال الغناء.</p>
              <p className="text-lg text-muted-foreground leading-relaxed mb-8">مؤخرا انهيت تصوير برنامج "المايك الك" كعضو من لجنة التحكيم, عملت مع عشرات المشتركين من مختلف الأعمار والمستويات وشاهدت تحولات رائعة في قدراتهم الصوتية. أؤمن أن الغناء ليس موهبة حصرية، بل مهارة يمكن تعلمها وتطويرها بالتدريب الصحيح والمثابرة.</p>
              <Button variant="gold" size="lg" asChild className="rounded-none">
                <Link to="/#pricing">ابدأ رحلتك معنا</Link>
              </Button>
            </div>

            <div className="order-1 lg:order-2 flex justify-center">
              <div className="relative">
                <div className="w-72 h-72 md:w-96 md:h-96 rounded-2xl overflow-hidden shadow-lg">
                  <img alt="مدرب الغناء" className="w-full h-full object-cover" src="/lovable-uploads/c54077bf-293b-46b8-9755-91cb3d6f03e3.jpg" />
                </div>
                <div className="absolute -bottom-6 -right-6 bg-accent text-accent-foreground px-6 py-4 rounded-xl shadow-gold">
                  <p className="font-bold text-lg">+20 سنة</p>
                  <p className="text-sm">خبرة في تطوير الصوت</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Why This Course Section */}
      <section className="py-16 bg-secondary/30">
        <div className="container">
          <div className="max-w-3xl mx-auto text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-bold text-foreground mb-6">
              لماذا أنشأت هذه الدورة؟
            </h2>
            <p className="text-lg text-muted-foreground leading-relaxed">
              بعد سنوات من التدريس الشخصي، لاحظت أن كثيراً من الأشخاص يرغبون في تعلم الغناء 
              لكنهم لا يجدون الوقت أو الفرصة للحضور إلى دروس مباشرة. أردت أن أوفر طريقة 
              مرنة وفعّالة للجميع لتعلم الغناء من منازلهم، وبسرعتهم الخاصة.
            </p>
          </div>
          
          <div className="max-w-3xl mx-auto">
            <p className="text-lg text-muted-foreground leading-relaxed text-center">صممت هذه الدورة لتكون شاملة وعملية، تجمع بين المعرفة النظرية والتطبيق العملي. كل درس يكمل الدرس اللي قبله، مما يضمن تقدماً تدريجياً ومستداماً. أضفت تمارين يومية يمكنك ممارستها لتحسين صوتك بشكل ملموس.</p>
          </div>
        </div>
      </section>

      {/* Values Section */}
      <section className="py-16">
        <div className="container">
          <h2 className="text-3xl md:text-4xl font-bold text-foreground text-center mb-12">
            قيمنا
          </h2>
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {values.map((value, index) => <div key={index} className="bg-card rounded-xl p-6 shadow-card hover:shadow-lg transition-all duration-300 text-center">
                <div className="w-16 h-16 rounded-full bg-accent/20 flex items-center justify-center mx-auto mb-4">
                  <value.icon className="w-8 h-8 text-accent" />
                </div>
                <h3 className="font-bold text-foreground text-lg mb-2">{value.title}</h3>
                <p className="text-muted-foreground text-sm">{value.description}</p>
              </div>)}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-16 bg-hero-gradient">
        <div className="container text-center">
          <h2 className="text-3xl md:text-4xl font-bold text-primary-foreground mb-4">
            مستعد لبدء رحلتك؟
          </h2>
          <p className="text-primary-foreground/80 text-lg mb-8 max-w-xl mx-auto">
            انضم إلى أكاديمية الغناء اليوم واكتشف الإمكانيات الكامنة في صوتك
          </p>
          <Button variant="gold" size="lg" className="bg-primary-foreground text-primary hover:bg-primary-foreground/90" asChild>
            <Link to="/#pricing">اشترك الآن</Link>
          </Button>
        </div>
      </section>

      <Footer />
    </div>;
};
export default About;