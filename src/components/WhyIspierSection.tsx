import React, { useEffect, useRef } from 'react';
import { gsap } from '../lib/gsap';

const PILLARS = [
  {
    icon: 'biotech',
    title: 'Research-led decisions.',
    description:
      'Every campaign begins with audience intent mapping, competitor sentiment analysis, and technical audits.',
  },
  {
    icon: 'forum',
    title: 'Authentic community engagement.',
    description:
      'Moderator-safe, value-first participation on Reddit and Quora that respects community norms.',
  },
  {
    icon: 'eco',
    title: 'Sustainable organic visibility.',
    description:
      'Compounding search and editorial authority built to endure algorithm shifts without ad dependency.',
  },
  {
    icon: 'monitoring',
    title: 'Transparent performance reporting.',
    description:
      'Clear attribution, deliverable tracking, and regular strategy reviews with zero vanity metrics.',
  },
];

export const WhyIspierSection: React.FC = () => {
  const sectionRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const ctx = gsap.context(() => {
      const mm = gsap.matchMedia();

      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.from('.why-pillar', {
          y: 20,
          opacity: 0,
          duration: 0.55,
          stagger: 0.09,
          ease: 'power2.out',
          scrollTrigger: {
            trigger: '.why-grid',
            start: 'top 80%',
            once: true,
          },
        });
      });
    }, sectionRef);

    return () => ctx.revert();
  }, []);

  return (
    <section
      ref={sectionRef}
      id="why-ispier"
      className="bg-light-surface border-b border-light-outline py-section-lg"
    >
      <div className="max-w-7xl mx-auto px-gutter-md lg:px-page-margin space-y-gutter-xl">
        <div className="max-w-2xl space-y-gutter-xs">
          <div className="flex items-center gap-gutter-sm">
            <span className="font-label text-label-sm uppercase text-muted-ink">
              WHY CHOOSE ISPIER
            </span>
            <span className="h-px w-8 bg-light-outline-strong" aria-hidden="true" />
          </div>
          <h2 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-midnight-navy text-balance">
            Growth Built on Strategy, Not Shortcuts.
          </h2>
        </div>

        <div className="why-grid grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-lg">
          {PILLARS.map((pillar) => (
            <div
              key={pillar.title}
              className="why-pillar border-t-2 border-cobalt-blue pt-gutter-md space-y-gutter-sm"
            >
              <span
                className="material-symbols-outlined text-cobalt-blue text-title-lg"
                aria-hidden="true"
              >
                {pillar.icon}
              </span>
              <h3 className="font-headline text-title-lg text-midnight-navy">
                {pillar.title}
              </h3>
              <p className="font-body text-body-sm text-charcoal">{pillar.description}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
