import { Link, useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Music, Menu, X, Settings } from "lucide-react";
import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";

const Header = () => {
  const location = useLocation();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const { isAdmin, isAuthenticated, signOut, profile } = useAuth();
  const hasPurchased = profile?.has_purchased;

  const navLinks = [
    { path: "/", label: "الرئيسية" },
    { path: "/lessons", label: "الدروس" },
    { path: "/about", label: "من نحن" },
  ];

  const isActive = (path: string) => location.pathname === path;

  return (
    <header className="sticky top-0 z-50 w-full border-b border-border/50 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80">
      <div className="container flex h-16 items-center justify-between">
        <Link to="/" className="flex items-center gap-2 group">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-hero-gradient shadow-soft group-hover:scale-110 transition-transform">
            <Music className="h-5 w-5 text-primary-foreground" />
          </div>
          <span className="text-xl font-bold text-foreground">أكاديمية الغناء</span>
        </Link>

        {/* Desktop Navigation */}
        <nav className="hidden md:flex items-center gap-8">
          {navLinks.map((link) => (
            <Link
              key={link.path}
              to={link.path}
              className={`text-base font-medium transition-colors hover:text-primary ${
                isActive(link.path)
                  ? "text-primary border-b-2 border-primary pb-1"
                  : "text-muted-foreground"
              }`}
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="hidden md:flex items-center gap-3">
          {isAdmin && (
            <Button variant="ghost" size="sm" asChild>
              <Link to="/admin/submissions" className="flex items-center gap-2">
                <Settings className="h-4 w-4" />
                لوحة التحكم
              </Link>
            </Button>
          )}
          {isAuthenticated ? (
            <Button variant="outline" size="sm" onClick={() => signOut()}>
              تسجيل الخروج
            </Button>
          ) : (
            <Button variant="outline" size="sm" asChild>
              <Link to="/login">تسجيل الدخول</Link>
            </Button>
          )}
          {hasPurchased ? (
            <Button variant="gold" size="sm" asChild>
              <Link to="/lessons">الدروس</Link>
            </Button>
          ) : (
            <Button variant="gold" size="sm" asChild>
              <Link to="/#pricing">اشترك الآن</Link>
            </Button>
          )}
        </div>

        {/* Mobile Menu Button */}
        <button
          className="md:hidden p-2"
          onClick={() => setIsMenuOpen(!isMenuOpen)}
        >
          {isMenuOpen ? (
            <X className="h-6 w-6 text-foreground" />
          ) : (
            <Menu className="h-6 w-6 text-foreground" />
          )}
        </button>
      </div>

      {/* Mobile Navigation */}
      {isMenuOpen && (
        <div className="md:hidden border-t border-border bg-background animate-fade-in">
          <nav className="container py-4 flex flex-col gap-4">
            {navLinks.map((link) => (
              <Link
                key={link.path}
                to={link.path}
                onClick={() => setIsMenuOpen(false)}
                className={`text-base font-medium py-2 ${
                  isActive(link.path) ? "text-primary" : "text-muted-foreground"
                }`}
              >
                {link.label}
              </Link>
            ))}
            <div className="flex flex-col gap-3 pt-4 border-t border-border">
              {isAdmin && (
                <Link
                  to="/admin/submissions"
                  onClick={() => setIsMenuOpen(false)}
                  className="text-base font-medium py-2 text-primary flex items-center gap-2"
                >
                  <Settings className="h-4 w-4" />
                  لوحة التحكم
                </Link>
              )}
              {isAuthenticated ? (
                <Button variant="outline" onClick={() => { signOut(); setIsMenuOpen(false); }}>
                  تسجيل الخروج
                </Button>
              ) : (
                <Button variant="outline" asChild>
                  <Link to="/login" onClick={() => setIsMenuOpen(false)}>
                    تسجيل الدخول
                  </Link>
                </Button>
              )}
              {hasPurchased ? (
                <Button variant="gold" asChild>
                  <Link to="/lessons" onClick={() => setIsMenuOpen(false)}>
                    الدروس
                  </Link>
                </Button>
              ) : (
                <Button variant="gold" asChild>
                  <Link to="/#pricing" onClick={() => setIsMenuOpen(false)}>
                    اشترك الآن
                  </Link>
                </Button>
              )}
            </div>
          </nav>
        </div>
      )}
    </header>
  );
};

export default Header;
