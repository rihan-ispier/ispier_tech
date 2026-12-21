import React, { useEffect, useRef } from 'react';
import { gsap } from '../lib/gsap';

const CHALLENGES = [
  'Low brand visibility.',
  'Limited search authority.',
  'Weak community presence.',
  'Inconsistent organic traffic.',
];

const SOLUTIONS = [
  'Strategic Reddit visibility.',
  'Quora authority building.',
  'Wikipedia strategy where eligibility permits.',
  'Technical and on-page SEO.',
  'Organic content strategy.',
];

export const ProblemSolutionSection: React.FC = () => {
  const sectionRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const ctx = gsap.context(() => {
      const mm = gsap.matchMedia();

      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.from('.ps-col', {
          y: 20,
          opacity: 0,
          duration: 0.55,
          stagger: 0.1,
          ease: 'power2.out',
          scrollTrigger: {
            trigger: '.ps-grid',
            start: 'top 80%',
            once: true,
          },
        });
      });
    }, sectionRef);

    return () => ctx.revert();
  }, []);

  const scrollToServices = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    document.querySelector('#services')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <section
      ref={sectionRef}
      id="problem-solution"
      className="bg-transparent border-b border-light-outline py-section-md"
    >
      <div className="max-w-7xl mx-auto px-gutter-md lg:px-page-margin">
        <div className="ps-grid grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-stretch">
          {/* Left: Editorial Intro (4 cols) */}
          <div className="ps-col lg:col-span-4 flex flex-col justify-between space-y-gutter-md lg:pr-gutter-md border-l-2 border-cobalt-blue/30 pl-gutter-md">
            <div className="space-y-gutter-sm">
              <div className="flex items-center gap-gutter-sm">
                <span className="font-label text-label-sm uppercase text-muted-ink">
                  THE OPPORTUNITY
                </span>
                <span className="h-px w-8 bg-light-outline-strong" aria-hidden="true" />
              </div>
              <h2 className="font-headline text-headline-md text-midnight-navy text-balance">
                Your Audience Is Searching. Is Your Brand Part of the Conversation?
              </h2>
              <p className="font-body text-body-sm text-charcoal text-pretty">
                Be where your audience is — with strategic Reddit, Quora, Wikipedia and SEO.
              </p>
            </div>
            <div>
              <a
                href="#services"
                onClick={scrollToServices}
                className="inline-flex items-center gap-1 font-label text-label-md text-cobalt-blue hover:text-midnight-navy transition-colors"
              >
                <span>Discover How</span>
                <span className="material-symbols-outlined text-title-sm" aria-hidden="true">
                  arrow_forward
                </span>
              </a>
            </div>
          </div>

          {/* Center: Challenges Card (4 cols) */}
          <div className="ps-col lg:col-span-4 relative bg-pure-white/80 border border-light-outline rounded-md p-gutter-lg flex flex-col justify-center">
            <div className="font-label text-label-sm uppercase text-cobalt-blue mb-gutter-md">
              THE CHALLENGES MODERN BUSINESSES FACE
            </div>
            <ul className="space-y-gutter-sm">
              {CHALLENGES.map((item) => (
                <li key={item} className="flex items-start gap-gutter-sm">
                  <span
                    className="material-symbols-outlined text-muted-ink text-title-md mt-0.5 shrink-0"
                    aria-hidden="true"
                  >
                    remove_circle_outline
                  </span>
                  <span className="font-body text-body-sm text-charcoal">{item}</span>
                </li>
              ))}
            </ul>

            {/* Cobalt arrow connector on right edge */}
            <div
              className="hidden lg:flex absolute -right-4 top-1/2 -translate-y-1/2 z-10 w-8 h-8 rounded-full bg-cobalt-blue text-pure-white items-center justify-center shadow-md"
              aria-hidden="true"
            >
              <span className="material-symbols-outlined text-title-sm">arrow_forward</span>
            </div>
          </div>

          {/* Right: How Ispier Helps Card (4 cols) */}
          <div className="ps-col lg:col-span-4 bg-pure-white border border-light-outline rounded-md p-gutter-lg flex flex-col justify-center">
            <div className="font-label text-label-sm uppercase text-cobalt-blue mb-gutter-md">
              HOW ISPIER HELPS
            </div>
            <ul className="space-y-gutter-sm">
              {SOLUTIONS.map((item) => (
                <li key={item} className="flex items-start gap-gutter-sm">
                  <span
                    className="material-symbols-outlined text-cobalt-blue text-title-md mt-0.5 shrink-0"
                    aria-hidden="true"
                  >
                    check_circle
                  </span>
                  <span className="font-body text-body-sm text-midnight-navy">{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
};
