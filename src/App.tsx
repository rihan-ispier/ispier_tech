/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from 'react';
import { MotionConfig } from 'motion/react';
import Lenis from 'lenis';
import { Header } from './components/Header';
import { HeroSection } from './components/HeroSection';
import { StatsStrip } from './components/StatsStrip';
import { WhoWeAreSection } from './components/WhoWeAreSection';
import { ProblemSolutionSection } from './components/ProblemSolutionSection';
import { ServicesSection } from './components/ServicesSection';
import { ProcessSection } from './components/ProcessSection';
import { CaseStudiesSection } from './components/CaseStudiesSection';
import { ImpactPricingSection } from './components/ImpactPricingSection';
import { FaqSection } from './components/FaqSection';
import { TestimonialsCtaSection } from './components/TestimonialsCtaSection';
import { Footer } from './components/Footer';
import { BackToTopButton, ScrollProgressBar } from './components/MotionPrimitives';
import {
  AboutModal,
  BlogModal,
  ComparePlansModal,
  LegalModal,
  ServiceDetailModal,
  StrategyCallModal,
} from './components/InteractiveModals';
import { PricingPlan, ServiceItem } from './data/ispierData';

export default function App() {
  const [bookingState, setBookingState] = useState<{
    open: boolean;
    service?: string;
    plan?: string;
  }>({ open: false });
  const [selectedService, setSelectedService] = useState<ServiceItem | null>(null);
  const [compareOpen, setCompareOpen] = useState(false);
  const [blogOpen, setBlogOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [legalDoc, setLegalDoc] = useState<'privacy' | 'terms' | null>(null);

  useEffect(() => {
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) return;

    const lenis = new Lenis({
      duration: 1.1,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
    });

    let rafId = 0;
    function raf(time: number) {
      lenis.raf(time);
      rafId = requestAnimationFrame(raf);
    }
    rafId = requestAnimationFrame(raf);

    return () => {
      cancelAnimationFrame(rafId);
      lenis.destroy();
    };
  }, []);

  const openBooking = (preselectedService?: string, preselectedPlan?: string) => {
    setBookingState({
      open: true,
      service: preselectedService,
      plan: preselectedPlan,
    });
  };

  const handleSelectPlan = (plan: PricingPlan) => {
    setCompareOpen(false);
    const planLabel = plan.period ? `${plan.name} (${plan.price}${plan.period})` : `${plan.name} (${plan.price})`;
    openBooking(undefined, planLabel);
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative min-h-screen flex flex-col bg-transparent text-light-on-surface">
        {/* Global Fixed Cream + Soft-Blue Curved Ribbons Background */}
        <div
          className="fixed inset-0 -z-10 pointer-events-none bg-[#F7F3EA] overflow-hidden"
          aria-hidden="true"
        >
          <svg
            className="w-full h-full"
            viewBox="0 0 1440 900"
            preserveAspectRatio="none"
            fill="none"
          >
            <path
              d="M-120 -60 C 140 260, 480 420, 960 360 C 1220 325, 1380 420, 1560 560"
              stroke="rgba(20, 86, 184, 0.07)"
              strokeWidth="140"
              strokeLinecap="round"
            />
            <path
              d="M-160 120 C 180 460, 560 620, 1080 540 C 1300 505, 1440 580, 1580 720"
              stroke="rgba(59, 130, 246, 0.09)"
              strokeWidth="90"
              strokeLinecap="round"
            />
            <path
              d="M1560 -80 C 1240 160, 960 120, 680 340 C 420 540, 180 720, -120 880"
              stroke="rgba(20, 86, 184, 0.05)"
              strokeWidth="120"
              strokeLinecap="round"
            />
          </svg>
        </div>
        <ScrollProgressBar />
        <Header
          onOpenBooking={openBooking}
          onSelectService={(service) => setSelectedService(service)}
          onOpenBlog={() => setBlogOpen(true)}
        />

        <main id="top" className="flex-1">
          <HeroSection onOpenBooking={() => openBooking()} />
          <StatsStrip />
          <WhoWeAreSection />
          <ProblemSolutionSection />
          <ServicesSection
            onSelectService={(service) => setSelectedService(service)}
            onOpenBooking={(serviceTitle) => openBooking(serviceTitle)}
          />
          <ProcessSection />
          <CaseStudiesSection onOpenBooking={() => openBooking()} />
          <TestimonialsCtaSection />
          <ImpactPricingSection
            onSelectPlan={handleSelectPlan}
            onComparePlans={() => setCompareOpen(true)}
            onOpenAbout={() => setAboutOpen(true)}
          />
          <FaqSection onOpenBooking={() => openBooking()} />
        </main>

      <Footer
        onSelectService={(service) => setSelectedService(service)}
        onOpenLegal={(doc) => setLegalDoc(doc)}
      />

      {bookingState.open && (
        <StrategyCallModal
          initialService={bookingState.service}
          initialPlan={bookingState.plan}
          onClose={() => setBookingState({ open: false })}
        />
      )}

      {selectedService && (
        <ServiceDetailModal
          service={selectedService}
          onClose={() => setSelectedService(null)}
          onBookService={(serviceTitle) => {
            setSelectedService(null);
            openBooking(serviceTitle);
          }}
        />
      )}

      {compareOpen && (
        <ComparePlansModal
          onClose={() => setCompareOpen(false)}
          onSelectPlan={handleSelectPlan}
        />
      )}

      {blogOpen && (
        <BlogModal
          onClose={() => setBlogOpen(false)}
          onBookCall={() => openBooking()}
        />
      )}

      {aboutOpen && (
        <AboutModal
          onClose={() => setAboutOpen(false)}
          onBookCall={() => openBooking()}
        />
      )}

      {legalDoc && <LegalModal doc={legalDoc} onClose={() => setLegalDoc(null)} />}
      <BackToTopButton />
    </div>
    </MotionConfig>
  );
}
