import React, { useEffect, useRef } from 'react';
import { gsap } from '../lib/gsap';
import { DESIGN_IMAGES } from '../data/ispierData';
import { ResilientImage } from './ResilientImage';

export const WhoWeAreSection: React.FC = () => {
  const sectionRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const ctx = gsap.context(() => {
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.from('.who-col', {
          y: 22,
          opacity: 0,
          duration: 0.65,
          stagger: 0.12,
          ease: 'power2.out',
          scrollTrigger: {
            trigger: sectionRef.current,
            start: 'top 80%',
            once: true,
          },
        });
      });
    }, sectionRef);

    return () => ctx.revert();
  }, []);

  const scrollToOpportunity = () => {
    document.querySelector('#problem-solution')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <section
      ref={sectionRef}
      id="who-we-are"
      className="bg-transparent border-b border-light-outline py-section-md"
    >
      <div className="max-w-7xl mx-auto px-gutter-md lg:px-page-margin grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-stretch">
        {/* Left: Editorial Copy */}
        <div className="who-col lg:col-span-5 flex flex-col justify-between space-y-gutter-md">
          <div className="space-y-gutter-sm">
            <span className="font-label text-label-sm uppercase text-muted-ink block">
              WHO WE ARE
            </span>
            <h2 className="font-display text-headline-lg-mobile lg:text-headline-lg text-midnight-navy text-balance">
              Visibility Is Good.{' '}
              <span className="italic text-cobalt-blue">Authority</span> Changes Everything.
            </h2>
            <p className="font-body text-body-md text-charcoal max-w-md">
              Ispier helps ambitious brands build meaningful digital visibility through strategic
              community marketing and search optimization.
            </p>
          </div>
          <div>
            <button
              type="button"
              onClick={scrollToOpportunity}
              className="inline-flex items-center gap-gutter-xs rounded-full bg-cobalt-blue text-pure-white px-gutter-lg py-2.5 font-label text-label-md hover:bg-midnight-navy transition-colors cursor-pointer"
            >
              <span>Learn More</span>
              <span className="material-symbols-outlined text-title-sm" aria-hidden="true">
                arrow_forward
              </span>
            </button>
          </div>
        </div>

        {/* Center: 10+ Years Of Excellence Card */}
        <div className="who-col lg:col-span-3 bg-pure-white border border-light-outline rounded-md p-gutter-lg flex flex-col justify-center">
          <div className="font-display text-[44px] leading-none font-bold text-cobalt-blue tabular-nums">
            10+
          </div>
          <div className="font-title text-title-md text-midnight-navy mt-2">
            Years Of Excellence
          </div>
          <p className="font-body text-body-sm text-muted-ink mt-1">
            A decade of expertise in digital growth.
          </p>
        </div>

        {/* Right: Skyscraper Photo with Play Button */}
        <div className="who-col lg:col-span-4 relative rounded-md overflow-hidden border border-light-outline min-h-[200px] group">
          <ResilientImage
            src={DESIGN_IMAGES.buildingCtaDark}
            alt="Modern corporate skyscrapers representing Ispier global authority"
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
            fallbackTitle="Ispier Authority"
            fallbackIcon="domain"
          />
          <div className="absolute inset-0 bg-midnight-navy/20 flex items-center justify-center">
            <button
              type="button"
              onClick={scrollToOpportunity}
              aria-label="Learn more about Ispier"
              className="w-12 h-12 rounded-full bg-pure-white/95 text-cobalt-blue shadow-lg flex items-center justify-center hover:scale-110 transition-transform cursor-pointer"
            >
              <span className="material-symbols-outlined text-headline-sm" aria-hidden="true">
                play_arrow
              </span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
