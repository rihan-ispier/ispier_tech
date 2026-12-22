import React from 'react';
import { SERVICES, ServiceItem } from '../data/ispierData';

interface FooterProps {
  onSelectService: (service: ServiceItem) => void;
  onOpenLegal: (doc: 'privacy' | 'terms') => void;
}

export const Footer: React.FC<FooterProps> = ({ onSelectService, onOpenLegal }) => {
  const footerServices = SERVICES.slice(0, 4);

  const scrollToSection = (e: React.MouseEvent<HTMLAnchorElement>, hash: string) => {
    e.preventDefault();
    const el = document.querySelector(hash);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <footer className="relative bg-[#04122B] text-pure-white overflow-hidden">
      <div
        className="pointer-events-none absolute inset-0 z-0"
        style={{
          background:
            'radial-gradient(circle at 85% 25%, rgba(7, 33, 76, 0.85), transparent 60%)',
        }}
        aria-hidden="true"
      />
      <svg
        className="pointer-events-none absolute inset-0 w-full h-full z-0 opacity-50"
        viewBox="0 0 1440 400"
        preserveAspectRatio="none"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M 380 390 Q 980 350 1440 60"
          stroke="#3B82F6"
          strokeWidth="2.5"
          strokeOpacity="0.5"
        />
      </svg>
      <div className="relative z-10 max-w-7xl mx-auto px-gutter-md lg:px-page-margin py-section-sm">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-gutter-xl pb-gutter-xl border-b border-dark-outline">
          {/* Brand Description */}
          <div className="lg:col-span-4 space-y-gutter-md">
            <div className="flex items-center gap-gutter-sm">
              <svg width="24" height="24" viewBox="0 0 28 28" fill="none" aria-hidden="true">
                <rect x="3" y="15" width="4" height="9" rx="1" fill="#1554C8" />
                <rect x="10" y="10" width="4" height="14" rx="1" fill="#1554C8" />
                <rect x="17" y="5" width="4" height="19" rx="1" fill="#FFFFFF" />
              </svg>
              <span className="font-headline text-headline-sm text-pure-white">Ispier</span>
            </div>
            <p className="font-body text-body-sm text-dark-on-surface-muted max-w-xs">
              Ispier Tech Pvt Ltd helps ambitious brands scale through strategic Reddit marketing,
              Quora authority, Wikipedia strategy, and organic SEO.
            </p>
          </div>

          {/* Services Links */}
          <div className="lg:col-span-3 space-y-gutter-sm">
            <h3 className="font-label text-label-sm uppercase text-dark-on-surface-muted">
              SERVICES
            </h3>
            <ul className="space-y-2 font-body text-body-sm text-pure-white">
              {footerServices.map((service) => (
                <li key={service.id}>
                  <button
                    type="button"
                    onClick={() => onSelectService(service)}
                    className="hover:text-cobalt-tint transition-colors text-left cursor-pointer"
                  >
                    {service.title}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Company Links */}
          <div className="lg:col-span-2 space-y-gutter-sm">
            <h3 className="font-label text-label-sm uppercase text-dark-on-surface-muted">
              COMPANY
            </h3>
            <ul className="space-y-2 font-body text-body-sm text-pure-white">
              <li>
                <a
                  href="#impact"
                  onClick={(e) => scrollToSection(e, '#impact')}
                  className="hover:text-cobalt-tint transition-colors"
                >
                  About Us
                </a>
              </li>
              <li>
                <a
                  href="#pricing"
                  onClick={(e) => scrollToSection(e, '#pricing')}
                  className="hover:text-cobalt-tint transition-colors"
                >
                  Pricing
                </a>
              </li>
              <li>
                <a
                  href="#testimonials"
                  onClick={(e) => scrollToSection(e, '#testimonials')}
                  className="hover:text-cobalt-tint transition-colors"
                >
                  Testimonials
                </a>
              </li>
              <li>
                <a
                  href="#contact"
                  onClick={(e) => scrollToSection(e, '#contact')}
                  className="hover:text-cobalt-tint transition-colors"
                >
                  Contact
                </a>
              </li>
            </ul>
          </div>

          {/* Contact Information */}
          <div className="lg:col-span-3 space-y-gutter-sm">
            <h3 className="font-label text-label-sm uppercase text-dark-on-surface-muted">
              CONTACT
            </h3>
            <ul className="space-y-2 font-body text-body-sm text-dark-on-surface-muted">
              <li>
                <a href="mailto:hello@ispier.com" className="hover:text-pure-white transition-colors">
                  hello@ispier.com
                </a>
              </li>
              <li>
                <a href="tel:+918041238910" className="hover:text-pure-white transition-colors">
                  +91 80 4123 8910
                </a>
              </li>
              <li>Ispier Tech Pvt Ltd, Bengaluru, India</li>
            </ul>
          </div>
        </div>

        <div className="pt-gutter-lg flex flex-wrap items-center justify-between gap-gutter-md font-body text-body-sm text-dark-on-surface-muted">
          <span>© 2026 Ispier Tech Pvt Ltd. All rights reserved.</span>
          <div className="flex items-center gap-gutter-lg">
            <button
              type="button"
              onClick={() => onOpenLegal('privacy')}
              className="hover:text-pure-white transition-colors cursor-pointer"
            >
              Privacy Policy
            </button>
            <button
              type="button"
              onClick={() => onOpenLegal('terms')}
              className="hover:text-pure-white transition-colors cursor-pointer"
            >
              Terms of Service
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
};
