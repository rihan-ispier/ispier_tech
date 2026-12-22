import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { SERVICES, ServiceItem } from '../data/ispierData';

interface HeaderProps {
  onOpenBooking: (preselectedService?: string, preselectedPlan?: string) => void;
  onSelectService: (service: ServiceItem) => void;
  onOpenBlog: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  onOpenBooking,
  onSelectService,
  onOpenBlog,
}) => {
  const [servicesMenuOpen, setServicesMenuOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [activeNav, setActiveNav] = useState<'home' | 'services' | 'about' | 'pricing' | 'blog' | 'contact'>('home');
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 24);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setServicesMenuOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setServicesMenuOpen(false);
        setMobileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  const handleNavJump = (
    key: 'home' | 'services' | 'about' | 'pricing' | 'blog' | 'contact',
    hash: string
  ) => {
    setActiveNav(key);
    setServicesMenuOpen(false);
    setMobileMenuOpen(false);
    const el = document.querySelector(hash);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <header
      className={`sticky top-0 z-30 transition-all duration-300 border-b ${
        scrolled
          ? 'bg-[#F7F3EA]/95 backdrop-blur-md border-light-outline shadow-xs'
          : 'bg-transparent border-transparent'
      }`}
    >
      <div className="max-w-7xl mx-auto px-gutter-md lg:px-page-margin h-20 flex items-center justify-between gap-gutter-lg">
        {/* Zone 1: Brand */}
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            handleNavJump('home', '#top');
          }}
          className="flex items-center gap-gutter-sm shrink-0 whitespace-nowrap focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cobalt-blue rounded-sm"
        >
          <svg width="26" height="26" viewBox="0 0 28 28" fill="none" aria-hidden="true">
            <rect x="3" y="15" width="4" height="9" rx="1" fill="#1554C8" />
            <rect x="10" y="10" width="4" height="14" rx="1" fill="#1554C8" />
            <rect x="17" y="5" width="4" height="19" rx="1" fill="#07142F" />
            <path
              d="M4 11L12 5L19 8L25 3"
              stroke="#1554C8"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M21 3H25V7"
              stroke="#1554C8"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <span className="font-headline text-headline-sm text-midnight-navy">Ispier</span>
        </a>

        {/* Zone 2: Centered Navigation */}
        <nav aria-label="Primary Navigation" className="hidden lg:flex items-center gap-gutter-xl">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              handleNavJump('home', '#top');
            }}
            className={`font-label text-label-lg whitespace-nowrap shrink-0 transition-colors duration-state-change ${
              activeNav === 'home'
                ? 'text-midnight-navy border-b-2 border-midnight-navy pb-1'
                : 'text-charcoal hover:text-cobalt-blue pb-1 border-b-2 border-transparent'
            }`}
          >
            Home
          </a>

          {/* Services Dropdown */}
          <div className="relative" ref={dropdownRef}>
            <button
              type="button"
              aria-expanded={servicesMenuOpen}
              aria-haspopup="true"
              onClick={() => setServicesMenuOpen((prev) => !prev)}
              className={`inline-flex items-center gap-1 font-label text-label-lg whitespace-nowrap shrink-0 transition-colors duration-state-change pb-1 border-b-2 ${
                activeNav === 'services' || servicesMenuOpen
                  ? 'text-cobalt-blue border-cobalt-blue'
                  : 'text-charcoal hover:text-cobalt-blue border-transparent'
              }`}
            >
              <span>Services</span>
              <span
                className={`material-symbols-outlined text-title-sm transition-transform duration-state-change ${
                  servicesMenuOpen ? 'rotate-180' : ''
                }`}
                aria-hidden="true"
              >
                expand_more
              </span>
            </button>

            <AnimatePresence>
              {servicesMenuOpen && (
                <motion.div
                  role="menu"
                  aria-label="Ispier Services"
                  initial={{ opacity: 0, y: 8, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 6, scale: 0.98 }}
                  transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                  className="absolute left-1/2 -translate-x-1/2 top-full mt-3 w-[540px] bg-pure-white border border-light-outline rounded-md shadow-xl p-gutter-md z-40"
                >
                <div className="flex items-center justify-between border-b border-light-outline pb-2.5 mb-3 px-1">
                  <span className="font-label text-label-sm uppercase text-muted-ink">
                    Growth Capabilities
                  </span>
                  <button
                    type="button"
                    onClick={() => handleNavJump('services', '#services')}
                    className="font-label text-label-md text-cobalt-blue hover:text-midnight-navy transition-colors whitespace-nowrap"
                  >
                    View all on page →
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {SERVICES.map((service) => (
                    <button
                      key={service.id}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setServicesMenuOpen(false);
                        setActiveNav('services');
                        onSelectService(service);
                      }}
                      className="flex items-start gap-2.5 p-2.5 rounded hover:bg-light-surface text-left transition-colors duration-state-change group"
                    >
                      <span
                        className="material-symbols-outlined text-cobalt-blue text-title-md mt-0.5 shrink-0"
                        aria-hidden="true"
                      >
                        {service.icon}
                      </span>
                      <div className="min-w-0">
                        <div className="font-title text-title-sm text-midnight-navy group-hover:text-cobalt-blue transition-colors truncate">
                          {service.title}
                        </div>
                        <div className="font-body text-body-sm text-muted-ink line-clamp-1">
                          {service.shortDescription}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </motion.div>
              )}
            </AnimatePresence>
          </div>

          <a
            href="#impact"
            onClick={(e) => {
              e.preventDefault();
              handleNavJump('about', '#impact');
            }}
            className={`font-label text-label-lg whitespace-nowrap shrink-0 transition-colors duration-state-change pb-1 border-b-2 ${
              activeNav === 'about'
                ? 'text-midnight-navy border-midnight-navy'
                : 'text-charcoal hover:text-cobalt-blue border-transparent'
            }`}
          >
            About Us
          </a>

          <a
            href="#pricing"
            onClick={(e) => {
              e.preventDefault();
              handleNavJump('pricing', '#pricing');
            }}
            className={`font-label text-label-lg whitespace-nowrap shrink-0 transition-colors duration-state-change pb-1 border-b-2 ${
              activeNav === 'pricing'
                ? 'text-midnight-navy border-midnight-navy'
                : 'text-charcoal hover:text-cobalt-blue border-transparent'
            }`}
          >
            Pricing
          </a>

          <button
            type="button"
            onClick={() => {
              setActiveNav('blog');
              setServicesMenuOpen(false);
              onOpenBlog();
            }}
            className={`font-label text-label-lg whitespace-nowrap shrink-0 transition-colors duration-state-change pb-1 border-b-2 ${
              activeNav === 'blog'
                ? 'text-midnight-navy border-midnight-navy'
                : 'text-charcoal hover:text-cobalt-blue border-transparent'
            }`}
          >
            Blog
          </button>

          <a
            href="#contact"
            onClick={(e) => {
              e.preventDefault();
              handleNavJump('contact', '#contact');
            }}
            className={`font-label text-label-lg whitespace-nowrap shrink-0 transition-colors duration-state-change pb-1 border-b-2 ${
              activeNav === 'contact'
                ? 'text-midnight-navy border-midnight-navy'
                : 'text-charcoal hover:text-cobalt-blue border-transparent'
            }`}
          >
            Contact
          </a>
        </nav>

        {/* Zone 3: Primary Action + Mobile Menu Trigger */}
        <div className="flex items-center gap-gutter-sm shrink-0">
          <button
            type="button"
            onClick={() => onOpenBooking()}
            className="hidden sm:inline-flex items-center justify-center gap-gutter-sm rounded-full bg-cobalt-blue text-pure-white px-gutter-lg py-2.5 font-label text-label-lg transition-colors duration-state-change ease-state-change hover:bg-midnight-navy focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cobalt-blue shrink-0 whitespace-nowrap cursor-pointer"
          >
            <span>Book a Free Strategy Call</span>
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              arrow_forward
            </span>
          </button>

          <button
            type="button"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="lg:hidden inline-flex items-center justify-center w-11 h-11 rounded border border-light-outline bg-pure-white text-midnight-navy hover:border-midnight-navy transition-colors"
          >
            <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
              {mobileMenuOpen ? 'close' : 'menu'}
            </span>
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden bg-pure-white border-t border-light-outline px-gutter-md py-gutter-md space-y-2 shadow-lg">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => handleNavJump('home', '#top')}
              className="text-left px-3 py-2.5 rounded font-label text-label-lg text-midnight-navy hover:bg-light-surface"
            >
              Home
            </button>
            <button
              type="button"
              onClick={() => handleNavJump('services', '#services')}
              className="text-left px-3 py-2.5 rounded font-label text-label-lg text-midnight-navy hover:bg-light-surface"
            >
              Services
            </button>
            <button
              type="button"
              onClick={() => handleNavJump('about', '#impact')}
              className="text-left px-3 py-2.5 rounded font-label text-label-lg text-midnight-navy hover:bg-light-surface"
            >
              About Us
            </button>
            <button
              type="button"
              onClick={() => handleNavJump('pricing', '#pricing')}
              className="text-left px-3 py-2.5 rounded font-label text-label-lg text-midnight-navy hover:bg-light-surface"
            >
              Pricing
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenBlog();
              }}
              className="text-left px-3 py-2.5 rounded font-label text-label-lg text-midnight-navy hover:bg-light-surface"
            >
              Blog & Playbooks
            </button>
            <button
              type="button"
              onClick={() => handleNavJump('contact', '#contact')}
              className="text-left px-3 py-2.5 rounded font-label text-label-lg text-midnight-navy hover:bg-light-surface"
            >
              Contact
            </button>
          </div>
          <div className="pt-2 border-t border-light-outline sm:hidden">
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenBooking();
              }}
              className="w-full inline-flex items-center justify-center gap-gutter-sm rounded-full bg-cobalt-blue text-pure-white px-gutter-lg py-3 font-label text-label-lg hover:bg-midnight-navy transition-colors"
            >
              <span>Book a Free Strategy Call</span>
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                arrow_forward
              </span>
            </button>
          </div>
        </div>
      )}
    </header>
  );
};
