import React, { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Menu, X, Car, LayoutDashboard, Sun, Moon } from 'lucide-react';
import Container from './Container';
import { useTheme } from '../context/ThemeContext';

const Navbar = () => {
  const [scrolled, setScrolled] = useState(false);
  const [activeSection, setActiveSection] = useState('home');
  const [isMobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [currentUser, setCurrentUser] = useState(null);
  const location = useLocation();
  const navigate = useNavigate();
  const { theme, toggleTheme } = useTheme();

  // Synchronize authenticated user
  useEffect(() => {
    const syncUser = () => {
      try {
        const u = localStorage.getItem('drivex_user');
        const token = localStorage.getItem('drivex_token');
        if (u && token) {
          setCurrentUser(JSON.parse(u));
        } else {
          setCurrentUser(null);
        }
      } catch (e) {
        setCurrentUser(null);
      }
    };
    syncUser();
    window.addEventListener('storage', syncUser);
    return () => window.removeEventListener('storage', syncUser);
  }, []);

  // Close mobile menu whenever path changes
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  // Track scrolled state on all routes & ScrollSpy on landing page
  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 40);

      if (location.pathname !== '/') return;

      const scrollPosition = window.scrollY + 140;

      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 70) {
        setActiveSection('contact');
        return;
      }

      const sections = [
        { id: 'home', target: 'home' },
        { id: 'fleet', target: 'fleet' },
        { id: 'about', target: 'about' },
        { id: 'how-to-work', target: 'how-to-work' },
        { id: 'contact', target: 'contact' }
      ];

      for (let i = sections.length - 1; i >= 0; i--) {
        const el = document.getElementById(sections[i].id);
        if (el) {
          const rect = el.getBoundingClientRect();
          const top = rect.top + window.scrollY;
          if (scrollPosition >= top) {
            setActiveSection(sections[i].target);
            return;
          }
        }
      }

      setActiveSection('home');
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();

    return () => window.removeEventListener('scroll', handleScroll);
  }, [location.pathname]);

  const handleNavClick = (e, path, target) => {
    e.preventDefault();
    if (location.pathname === '/') {
      const element = document.getElementById(target);
      if (element) {
        const offset = 80;
        const elementPosition = element.getBoundingClientRect().top;
        const offsetPosition = elementPosition + window.pageYOffset - offset;
        window.scrollTo({
          top: offsetPosition,
          behavior: 'smooth'
        });
        setActiveSection(target);
      }
    } else {
      navigate(path);
    }
    setMobileMenuOpen(false);
  };

  const navLinks = [
    { name: 'Home', path: '/#home', target: 'home' },
    { name: 'Fleet', path: '/#fleet', target: 'fleet' },
    { name: 'About', path: '/#about', target: 'about' },
    { name: 'How it Works', path: '/#how-to-work', target: 'how-to-work' },
    { name: 'Contact', path: '/#contact', target: 'contact' }
  ];

  // Landing page '/' always has a dark cinematic hero, while sub-pages follow Light/Dark theme
  const isHome = location.pathname === '/';
  const isLightSurface = !isHome && theme === 'light';

  return (
    <header 
      className={`fixed top-0 w-full z-50 transition-all duration-500 ${
        isLightSurface
          ? 'bg-[var(--sidebar)]/95 backdrop-blur-xl border-b border-[var(--border)] py-3.5 sm:py-4 shadow-sm'
          : scrolled || isMobileMenuOpen || !isHome
            ? 'bg-[#08090B]/95 backdrop-blur-xl border-b border-white/10 py-3.5 sm:py-4 shadow-2xl' 
            : 'bg-transparent py-4 sm:py-6'
      }`}
    >
      <Container>
        <div className="flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2 group z-50">
            <div className="w-8 h-8 bg-[var(--accent)] rounded-sm flex items-center justify-center transform group-hover:rotate-12 transition-transform duration-300 shadow-lg shadow-[var(--accent)]/20">
              <span className="text-[var(--text-inverse)] font-black italic text-lg leading-none">D</span>
            </div>
            <span className={`text-xl sm:text-2xl font-black tracking-widest uppercase italic drop-shadow-sm ${
              isLightSurface ? 'text-[var(--text)]' : 'text-white'
            }`}>
              DriveX
            </span>
          </Link>

          {/* Desktop Nav Links */}
          <nav className="hidden md:flex items-center gap-6 lg:gap-8">
            {navLinks.map((link) => {
              const isTargetActive = activeSection === link.target && isHome;
              const isFleetPage = link.target === 'fleet' && location.pathname.startsWith('/vehicles');
              const isActive = isTargetActive || isFleetPage;
              
              return (
                <a 
                  key={link.name}
                  href={link.path}
                  onClick={(e) => handleNavClick(e, link.path, link.target)}
                  className={`relative py-2 text-sm font-bold tracking-wider uppercase transition-colors duration-300 ${
                    isActive 
                      ? 'text-[var(--accent)]' 
                      : isLightSurface
                        ? 'text-[var(--text)] hover:text-[var(--accent)]'
                        : scrolled 
                          ? 'text-white hover:text-[#00E5FF]' 
                          : 'text-gray-100 drop-shadow-md hover:text-[#00E5FF]'
                  }`}
                >
                  {link.name}
                  {isActive && (
                    <motion.div
                      layoutId="nav-indicator"
                      className="absolute -bottom-1 left-0 right-0 h-0.5 bg-[var(--accent)] shadow-[0_0_8px_var(--accent)]"
                      initial={false}
                      transition={{ type: "spring", stiffness: 300, damping: 30 }}
                    />
                  )}
                </a>
              );
            })}
          </nav>

          {/* Desktop Auth & Theme Buttons */}
          <div className="hidden md:flex items-center gap-3">
            {!isHome && (
              <button
                onClick={toggleTheme}
                className={`p-2 rounded-full border transition-colors cursor-pointer ${
                  isLightSurface
                    ? 'bg-[var(--card)] border-[var(--border)] text-[var(--text)] hover:bg-[var(--card-hover)]'
                    : 'bg-white/5 border-white/10 text-gray-200 hover:bg-white/10'
                }`}
                title="Toggle Theme"
                aria-label="Toggle Theme"
              >
                {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
              </button>
            )}

            {currentUser && !isHome ? (
              <Link
                to={currentUser.role === 'admin' ? '/admin' : '/dashboard'}
                className="px-4 py-2 bg-[var(--accent)] text-[var(--text-inverse)] text-xs sm:text-sm font-black uppercase tracking-wider hover:bg-[var(--accent-hover)] transition-all rounded-sm shadow-lg shadow-[var(--accent)]/20 flex items-center gap-2"
              >
                <LayoutDashboard size={15} />
                <span>Dashboard</span>
                <span className="text-[10px] bg-black/20 px-1.5 py-0.5 rounded font-mono">
                  {currentUser.role === 'admin' ? 'ADMIN' : 'VIP'}
                </span>
              </Link>
            ) : (
              <>
                <Link 
                  to="/login"
                  className={`text-sm font-bold uppercase tracking-wider transition-colors px-2 ${
                    isLightSurface
                      ? 'text-[var(--text)] hover:text-[var(--accent)]'
                      : 'text-white hover:text-[#00E5FF]'
                  }`}
                >
                  Login
                </Link>
                <Link 
                  to="/register"
                  className="px-5 py-2.5 bg-[var(--accent)] text-[var(--text-inverse)] text-sm font-bold uppercase tracking-wider hover:bg-[var(--accent-hover)] transition-colors rounded-sm shadow-lg shadow-[var(--accent)]/20"
                >
                  Register
                </Link>
              </>
            )}
          </div>

          {/* Mobile Actions: Theme, Register & Hamburger Toggle */}
          <div className="flex items-center gap-2 md:hidden z-50">
            {!isHome && (
              <button
                onClick={toggleTheme}
                className={`p-2 rounded-sm border transition-colors ${
                  isLightSurface
                    ? 'bg-[var(--card)] border-[var(--border)] text-[var(--text)]'
                    : 'bg-white/5 border-white/10 text-white'
                }`}
                aria-label="Toggle Theme"
              >
                {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
              </button>
            )}
            {currentUser && !isHome ? (
              <Link 
                to={currentUser.role === 'admin' ? '/admin' : '/dashboard'}
                className="px-3.5 py-1.5 bg-[var(--accent)] text-[var(--text-inverse)] text-xs font-black uppercase tracking-wider hover:bg-[var(--accent-hover)] transition-colors rounded-sm shadow-md"
              >
                Dashboard
              </Link>
            ) : (
              <Link 
                to="/register"
                className="px-3.5 py-1.5 bg-[var(--accent)] text-[var(--text-inverse)] text-xs font-bold uppercase tracking-wider hover:bg-[var(--accent-hover)] transition-colors rounded-sm shadow-md"
              >
                Register
              </Link>
            )}
            <button 
              onClick={() => setMobileMenuOpen(!isMobileMenuOpen)}
              className={`p-2 border rounded-sm focus:outline-none ${
                isLightSurface
                  ? 'text-[var(--text)] bg-[var(--card)] border-[var(--border)]'
                  : 'text-white/80 hover:text-white bg-white/5 border-white/10'
              }`}
              aria-label="Toggle mobile menu"
            >
              {isMobileMenuOpen ? <X size={22} className="text-[var(--accent)]" /> : <Menu size={22} />}
            </button>
          </div>
        </div>
      </Container>

      {/* Mobile Drawer Navigation Menu */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.3, ease: 'easeInOut' }}
            className={`md:hidden overflow-hidden border-b backdrop-blur-2xl shadow-2xl ${
              isLightSurface
                ? 'bg-[var(--sidebar)]/98 border-[var(--border)] text-[var(--text)]'
                : 'bg-[#08090B]/98 border-white/10 text-white'
            }`}
          >
            <div className="px-6 py-6 space-y-4">
              <nav className="flex flex-col space-y-3">
                {navLinks.map((link) => (
                  <a
                    key={link.name}
                    href={link.path}
                    onClick={(e) => handleNavClick(e, link.path, link.target)}
                    className={`py-2.5 text-base font-bold uppercase tracking-wider transition-colors flex items-center justify-between border-b ${
                      isLightSurface
                        ? 'text-[var(--text)] hover:text-[var(--accent)] border-[var(--border)]'
                        : 'text-white/90 hover:text-[#00E5FF] border-white/5'
                    }`}
                  >
                    <span>{link.name}</span>
                    <span className="text-xs text-[var(--accent)]">→</span>
                  </a>
                ))}
              </nav>

              <div className="pt-4 flex flex-col gap-3">
                {currentUser && !isHome ? (
                  <Link
                    to={currentUser.role === 'admin' ? '/admin' : '/dashboard'}
                    onClick={() => setMobileMenuOpen(false)}
                    className="w-full py-3 text-center bg-[var(--accent)] text-[var(--text-inverse)] font-black uppercase tracking-wider text-sm rounded-sm hover:bg-[var(--accent-hover)] transition-colors flex items-center justify-center gap-2 shadow-lg"
                  >
                    <LayoutDashboard size={16} /> Open Dashboard ({currentUser.name?.split(' ')[0] || 'User'})
                  </Link>
                ) : (
                  <>
                    <Link
                      to="/login"
                      onClick={() => setMobileMenuOpen(false)}
                      className={`w-full py-3 text-center border font-bold uppercase tracking-wider text-sm rounded-sm transition-colors ${
                        isLightSurface
                          ? 'border-[var(--border)] text-[var(--text)] hover:bg-[var(--card-hover)]'
                          : 'border-white/20 text-white hover:bg-white/5'
                      }`}
                    >
                      Sign In
                    </Link>
                    <Link
                      to="/register"
                      onClick={() => setMobileMenuOpen(false)}
                      className="w-full py-3 text-center bg-[var(--accent)] text-[var(--text-inverse)] font-black uppercase tracking-wider text-sm rounded-sm hover:bg-[var(--accent-hover)] transition-colors flex items-center justify-center gap-2 shadow-lg"
                    >
                      Register Now
                    </Link>
                  </>
                )}
                <Link
                  to="/vehicles"
                  onClick={() => setMobileMenuOpen(false)}
                  className={`w-full py-2.5 text-center border font-bold uppercase tracking-wider text-xs rounded-sm transition-colors flex items-center justify-center gap-2 ${
                    isLightSurface
                      ? 'bg-[var(--card)] border-[var(--border)] text-[var(--text)] hover:bg-[var(--card-hover)]'
                      : 'bg-white/5 border-white/10 text-white hover:bg-white/10'
                  }`}
                >
                  <Car size={15} /> Explore Full Fleet
                </Link>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
};

export default Navbar;
