import { Link } from "react-router-dom";
import { Music, Mail, Phone, Instagram } from "lucide-react";

const Footer = () => {
  return (
    <footer className="bg-hero-gradient text-primary-foreground mt-20">
      <div className="container py-12">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          <div>
            <div className="flex items-center gap-2 mb-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary-foreground/20">
                <Music className="h-5 w-5 text-primary-foreground" />
              </div>
              <span className="text-xl font-bold">أكاديمية الغناء</span>
            </div>
            <p className="text-primary-foreground/80 text-sm leading-relaxed">
              نقدم لك تجربة تعليمية فريدة لتطوير موهبتك الصوتية من الصفر حتى الاحتراف.
            </p>
          </div>

          <div>
            <h4 className="font-bold text-lg mb-4">روابط سريعة</h4>
            <nav className="flex flex-col gap-2">
              <Link to="/" className="text-primary-foreground/80 hover:text-primary-foreground transition-colors">
                الرئيسية
              </Link>
              <Link
                to="/lessons"
                className="text-primary-foreground/80 hover:text-primary-foreground transition-colors"
              >
                الدروس
              </Link>
              <Link to="/about" className="text-primary-foreground/80 hover:text-primary-foreground transition-colors">
                من نحن
              </Link>
              <Link to="/terms" className="text-primary-foreground/80 hover:text-primary-foreground transition-colors">
                شروط الاستخدام
              </Link>
              <Link to="/privacy" className="text-primary-foreground/80 hover:text-primary-foreground transition-colors">
                سياسة الخصوصية
              </Link>
            </nav>
          </div>

          <div>
            <h4 className="font-bold text-lg mb-4">تواصل معنا</h4>
            <div className="flex flex-col gap-3">
              <a
                href="mailto:eliasvocalacademy@gmail.com"
                className="flex items-center gap-2 text-primary-foreground/80 hover:text-primary-foreground transition-colors"
              >
                <Mail className="h-4 w-4" />
                <span>eliasvocalacademy@gmail.com</span>
              </a>
              <a
                href="https://wa.me/972504054499"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 text-primary-foreground/80 hover:text-primary-foreground transition-colors"
              >
                <Phone className="h-4 w-4" />
                <span dir="ltr">+972 50 405 4499</span>
              </a>
              <a
                href="https://www.instagram.com/eliasvocalacademy?igsh=MWpjeG1xdjh2bTN2YQ=="
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 text-primary-foreground/80 hover:text-primary-foreground transition-colors"
              >
                <Instagram className="h-4 w-4" />
                <span>eliasvocalacademy</span>
              </a>
            </div>
          </div>
        </div>

        <div className="border-t border-primary-foreground/20 mt-8 pt-8 text-center">
          <p className="text-primary-foreground/60 text-sm">
            © {new Date().getFullYear()} أكاديمية الغناء. جميع الحقوق محفوظة.
          </p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
