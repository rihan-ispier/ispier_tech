import React, { useEffect, useRef } from 'react';
import { gsap } from '../lib/gsap';

const PANELS = [
  {
    number: '01',
    kicker: 'PANEL 01 — COMMUNITY',
    title: 'Community',
    description:
      'Build authentic conversations where your audience already spends time.',
    accent: 'Reddit & Quora Ecosystems',
  },
  {
    number: '02',
    kicker: 'PANEL 02 — AUTHORITY',
    title: 'Authority',
    description:
      'Strengthen credibility through useful, accurate and relevant information.',
    accent: 'Wikipedia & Editorial Trust',
  },
  {
    number: '03',
    kicker: 'PANEL 03 — DISCOVERABILITY',
    title: 'Discoverability',
    description:
      "Improve your website's technical foundation and organic search presence.",
    accent: 'Technical & On-Page SEO',
  },
  {
    number: '04',
    kicker: 'PANEL 04 — CONVERSION',
    title: 'Conversion',
    description:
      'Turn relevant visibility into meaningful business opportunities.',
    accent: 'Sustainable Pipeline Growth',
  },
];

export const HorizontalGrowthStory: React.FC = () => {
  const sectionRef = useRef<HTMLElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const ctx = gsap.context(() => {
      const mm = gsap.matchMedia();

      mm.add('(min-width: 1024px) and (prefers-reduced-motion: no-preference)', () => {
        const track = trackRef.current;
        if (!track) return;

        const scrollDistance = track.scrollWidth - window.innerWidth;

        gsap.to(track, {
          x: -scrollDistance,
          ease: 'none',
          scrollTrigger: {
            trigger: sectionRef.current,
            pin: true,
            scrub: 0.8,
            end: () => `+=${scrollDistance}`,
            invalidateOnRefresh: true,
          },
        });

        if (progressRef.current) {
          gsap.fromTo(
            progressRef.current,
            { scaleX: 0 },
            {
              scaleX: 1,
              ease: 'none',
              scrollTrigger: {
                trigger: sectionRef.current,
                scrub: 0.8,
                start: 'top top',
                end: () => `+=${scrollDistance}`,
                invalidateOnRefresh: true,
              },
            }
          );
        }
      });
    }, sectionRef);

    return () => ctx.revert();
  }, []);

  return (
    <section
      ref={sectionRef}
      id="growth-story"
      className="bg-midnight-navy text-pure-white border-b border-dark-outline overflow-hidden"
    >
      <div className="max-w-7xl mx-auto px-gutter-md lg:px-page-margin pt-section-md pb-gutter-lg flex flex-wrap items-end justify-between gap-gutter-md">
        <div className="space-y-gutter-xs">
          <div className="flex items-center gap-gutter-sm">
            <span className="font-label text-label-sm uppercase text-cobalt-tint">
              ORGANIC GROWTH STRATEGY
            </span>
            <span className="h-px w-8 bg-dark-outline" aria-hidden="true" />
          </div>
          <h2 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-pure-white text-balance">
            One Brand. Multiple Growth Opportunities.
          </h2>
        </div>

        {/* Subtle desktop progress indicator */}
        <div className="hidden lg:flex items-center gap-3 w-48" aria-hidden="true">
          <span className="font-mono text-mono-sm text-dark-on-surface-muted">01</span>
          <div className="flex-1 h-[2px] bg-dark-outline rounded-full overflow-hidden">
            <div
              ref={progressRef}
              className="h-full bg-cobalt-tint origin-left scale-x-0"
            />
          </div>
          <span className="font-mono text-mono-sm text-dark-on-surface-muted">04</span>
        </div>
      </div>

      {/* Horizontal Track on Desktop / Vertical Stack on Mobile */}
      <div
        ref={trackRef}
        className="flex flex-col lg:flex-row gap-gutter-md px-gutter-md lg:px-page-margin pb-section-md lg:w-max"
      >
        {PANELS.map((panel) => (
          <article
            key={panel.number}
            className="w-full lg:w-[70vw] xl:w-[56vw] shrink-0 bg-midnight-navy border border-dark-outline rounded-md p-gutter-xl lg:p-12 flex flex-col justify-between min-h-[260px] lg:min-h-[340px] relative overflow-hidden"
          >
            <span
              className="font-display text-[96px] lg:text-[132px] leading-none text-pure-white/5 font-bold absolute right-6 bottom-2 select-none pointer-events-none"
              aria-hidden="true"
            >
              {panel.number}
            </span>
            <div className="space-y-gutter-sm relative z-10">
              <span className="font-label text-label-sm uppercase text-cobalt-tint">
                {panel.kicker}
              </span>
              <h3 className="font-display text-headline-lg-mobile lg:text-display-lg text-pure-white">
                {panel.title}
              </h3>
            </div>
            <div className="space-y-gutter-md relative z-10 max-w-xl pt-gutter-lg">
              <p className="font-body text-body-lg text-dark-on-surface-muted">
                {panel.description}
              </p>
              <div className="inline-flex items-center gap-2 font-mono text-mono-sm text-cobalt-tint border border-dark-outline rounded-full px-3 py-1">
                <span className="w-1.5 h-1.5 rounded-full bg-cobalt-tint" aria-hidden="true" />
                <span>{panel.accent}</span>
              </div>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
};
