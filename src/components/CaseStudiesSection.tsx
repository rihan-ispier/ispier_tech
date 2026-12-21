import React, { useEffect, useRef } from 'react';
import { gsap } from '../lib/gsap';
import { DESIGN_IMAGES } from '../data/ispierData';
import { ResilientImage } from './ResilientImage';

interface CaseStudiesSectionProps {
  onOpenBooking: () => void;
}

const ILLUSTRATIVE_CASES = [
  {
    id: 'case-reddit',
    category: 'Illustrative Strategy Example · Community Acquisition',
    title: 'B2B SaaS Category Discovery on Reddit',
    challenge:
      'High paid-acquisition costs and low organic visibility in high-intent buyer discussions.',
    strategy:
      'Subreddit mapping, moderator-compliant participation, and value-first technical responses.',
    work: 'Identified 24 active industry subreddits and established consistent editorial contributions.',
    outcome: 'Illustrative benchmark: stronger referral discovery and qualified inbound demo conversations.',
    image: DESIGN_IMAGES.heroConferenceRoom,
    alt: 'Editorial strategy meeting room',
  },
  {
    id: 'case-seo',
    category: 'Illustrative Strategy Example · Technical & Content SEO',
    title: 'Multi-Market Search Authority Architecture',
    challenge:
      'Fragmented site structure limiting organic crawlability and non-branded search visibility.',
    strategy:
      'Technical SEO remediation, semantic topic clusters, and structured schema implementation.',
    work: 'Rebuilt internal linking, resolved indexation bottlenecks, and published research-led guides.',
    outcome: 'Illustrative benchmark: improved indexation health and compounding non-branded impressions.',
    image: DESIGN_IMAGES.impactLaptopAnalytics,
    alt: 'Organic growth analytics on laptop',
  },
  {
    id: 'case-authority',
    category: 'Illustrative Strategy Example · Quora & Wikipedia',
    title: 'Executive & Brand Credibility Alignment',
    challenge:
      'Prospective enterprise buyers finding outdated or incomplete third-party brand information.',
    strategy:
      'Quora expert positioning paired with Wikipedia notability & citation readiness assessment.',
    work: 'Structured verifiable third-party references and authored authoritative Q&A responses.',
    outcome: 'Illustrative benchmark: clearer brand narrative across organic search and research journeys.',
    image: DESIGN_IMAGES.buildingCtaDark,
    alt: 'Modern corporate architectural building',
  },
];

export const CaseStudiesSection: React.FC<CaseStudiesSectionProps> = ({
  onOpenBooking,
}) => {
  const sectionRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const ctx = gsap.context(() => {
      const mm = gsap.matchMedia();

      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.from('.case-card', {
          y: 28,
          opacity: 0,
          duration: 0.65,
          stagger: 0.12,
          ease: 'power2.out',
          scrollTrigger: {
            trigger: '.case-grid',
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
      id="case-studies"
      className="bg-transparent border-b border-light-outline py-section-lg"
    >
      <div className="max-w-7xl mx-auto px-gutter-md lg:px-page-margin space-y-gutter-xl">
        <div className="flex flex-wrap items-end justify-between gap-gutter-md">
          <div className="space-y-gutter-xs max-w-2xl">
            <div className="flex items-center gap-gutter-sm">
              <span className="font-label text-label-sm uppercase text-muted-ink">
                OUR WORK
              </span>
              <span className="h-px w-8 bg-light-outline-strong" aria-hidden="true" />
            </div>
            <h2 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-midnight-navy">
              Strategy in Action.
            </h2>
            <p className="font-body text-body-md text-charcoal">
              Illustrative strategy examples demonstrating how Ispier approaches community
              visibility, technical SEO, and brand authority.
            </p>
          </div>
        </div>

        <div className="case-grid grid grid-cols-1 lg:grid-cols-3 gap-gutter-lg items-stretch">
          {ILLUSTRATIVE_CASES.map((item) => (
            <article
              key={item.id}
              className="case-card group bg-pure-white border border-light-outline rounded-md overflow-hidden flex flex-col justify-between hover:border-cobalt-blue transition-colors duration-200"
            >
              <div>
                <div className="relative h-48 overflow-hidden bg-light-surface-subtle">
                  <ResilientImage
                    src={item.image}
                    alt={item.alt}
                    className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
                    fallbackTitle={item.title}
                    fallbackIcon="insights"
                  />
                </div>
                <div className="p-gutter-lg space-y-gutter-sm">
                  <span className="font-label text-label-sm uppercase text-cobalt-blue block">
                    {item.category}
                  </span>
                  <h3 className="font-headline text-headline-sm text-midnight-navy">
                    {item.title}
                  </h3>
                  <dl className="space-y-2 pt-2 text-body-sm font-body text-charcoal">
                    <div>
                      <dt className="font-title text-title-sm text-midnight-navy inline">
                        Challenge:{' '}
                      </dt>
                      <dd className="inline text-muted-ink">{item.challenge}</dd>
                    </div>
                    <div>
                      <dt className="font-title text-title-sm text-midnight-navy inline">
                        Strategy:{' '}
                      </dt>
                      <dd className="inline text-muted-ink">{item.strategy}</dd>
                    </div>
                    <div>
                      <dt className="font-title text-title-sm text-midnight-navy inline">
                        Work:{' '}
                      </dt>
                      <dd className="inline text-muted-ink">{item.work}</dd>
                    </div>
                    <div>
                      <dt className="font-title text-title-sm text-midnight-navy inline">
                        Outcome:{' '}
                      </dt>
                      <dd className="inline text-muted-ink">{item.outcome}</dd>
                    </div>
                  </dl>
                </div>
              </div>

              <div className="px-gutter-lg pb-gutter-lg pt-gutter-sm border-t border-light-outline">
                <button
                  type="button"
                  onClick={onOpenBooking}
                  className="inline-flex items-center gap-1.5 font-label text-label-md text-cobalt-blue hover:text-midnight-navy transition-colors cursor-pointer"
                >
                  <span>View Case Study</span>
                  <span
                    className="material-symbols-outlined text-title-sm transition-transform duration-200 group-hover:translate-x-1"
                    aria-hidden="true"
                  >
                    arrow_forward
                  </span>
                </button>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
};
