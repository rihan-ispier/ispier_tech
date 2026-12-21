import React, { useEffect, useRef } from 'react';
import { Search, BrainCircuit, Settings, TrendingUp, Rocket } from 'lucide-react';
import { gsap } from '../lib/gsap';

const PROCESS_STAGES = [
  {
    step: '01',
    Icon: Search,
    title: 'Discovery',
    description: 'Understand the brand, audience and objectives.',
  },
  {
    step: '02',
    Icon: BrainCircuit,
    title: 'Strategy',
    description: 'Develop a focused digital roadmap.',
  },
  {
    step: '03',
    Icon: Settings,
    title: 'Execution',
    description: 'Implement marketing and SEO initiatives.',
  },
  {
    step: '04',
    Icon: TrendingUp,
    title: 'Optimization',
    description: 'Review performance and improve strategy.',
  },
  {
    step: '05',
    Icon: Rocket,
    title: 'Growth',
    description: 'Build long-term opportunities.',
  },
];

export const ProcessSection: React.FC = () => {
  const sectionRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const ctx = gsap.context(() => {
      const mm = gsap.matchMedia();

      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.from('.process-step-card', {
          y: 20,
          opacity: 0,
          duration: 0.5,
          stagger: 0.09,
          ease: 'power2.out',
          scrollTrigger: {
            trigger: '.process-track',
            start: 'top 80%',
            once: true,
          },
        });
      });
    }, sectionRef);

    return () => ctx.revert();
  }, []);

  const scrollToCases = () => {
    document.querySelector('#case-studies')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <section
      ref={sectionRef}
      id="process"
      className="relative bg-[#04122B] text-pure-white border-b border-dark-outline py-section-md overflow-hidden"
    >
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 85% 65%, rgba(12, 59, 140, 0.55), transparent 60%)',
        }}
        aria-hidden="true"
      />
      <svg
        className="pointer-events-none absolute inset-0 w-full h-full opacity-60"
        viewBox="0 0 1440 400"
        preserveAspectRatio="none"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M 420 390 Q 1040 360 1440 80"
          stroke="#3B82F6"
          strokeWidth="2.5"
          strokeOpacity="0.55"
        />
      </svg>
      <div className="max-w-7xl mx-auto px-gutter-md lg:px-page-margin grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-center">
        {/* Left Intro */}
        <div className="lg:col-span-4 space-y-gutter-md">
          <span className="font-label text-label-sm uppercase text-cobalt-tint block">
            OUR PROCESS
          </span>
          <h2 className="font-headline text-headline-md text-pure-white text-balance">
            From First Insight to Sustainable Growth.
          </h2>
          <p className="font-body text-body-sm text-dark-on-surface-muted">
            A structured, transparent five-stage methodology designed for compounding organic
            momentum.
          </p>
          <button
            type="button"
            onClick={scrollToCases}
            className="inline-flex items-center gap-gutter-xs rounded-full bg-cobalt-blue text-pure-white px-gutter-lg py-2 font-label text-label-md hover:bg-pure-white hover:text-midnight-navy transition-colors cursor-pointer"
          >
            <span>Learn More</span>
            <span className="material-symbols-outlined text-title-sm" aria-hidden="true">
              arrow_forward
            </span>
          </button>
        </div>

        {/* Right 5 Horizontal Steps */}
        <div className="lg:col-span-8 process-track relative">
          <div
            className="hidden lg:block absolute top-4 left-6 right-6 h-px bg-dark-outline"
            aria-hidden="true"
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-gutter-md relative z-10">
            {PROCESS_STAGES.map(({ step, Icon, title, description }) => (
              <div key={step} className="process-step-card space-y-2">
                <div className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-cobalt-blue text-pure-white font-mono text-mono-sm">
                  {step}
                </div>
                <div className="pt-1">
                  <Icon
                    className="w-5 h-5 text-[#93C5FD] shrink-0 mb-1.5"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  <h3 className="font-title text-title-md text-pure-white">{title}</h3>
                  <p className="font-body text-body-sm text-dark-on-surface-muted mt-1">
                    {description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
