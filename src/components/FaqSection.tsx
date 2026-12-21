import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { DESIGN_IMAGES } from '../data/ispierData';
import { ResilientImage } from './ResilientImage';

interface FaqSectionProps {
  onOpenBooking: () => void;
}

const FAQS = [
  {
    q: 'What services does Ispier provide?',
    a: 'Ispier provides Reddit Marketing, Quora Marketing, Wikipedia Strategy, SEO Services, Social Media Marketing, Website Development, Brand Promotion, and comprehensive Digital Marketing.',
  },
  {
    q: 'Can Ispier help with SEO?',
    a: 'Yes. We handle technical SEO audits, on-page optimization, semantic content architecture, and internal linking to strengthen long-term organic discoverability.',
  },
  {
    q: 'How does Reddit marketing work?',
    a: 'We map high-intent subreddits where your audience already discusses problems, and participate authentically with moderator-safe, value-first contributions.',
  },
  {
    q: 'How long does organic growth take?',
    a: 'Community engagement can generate referral visibility within weeks, while compounding SEO and authority initiatives typically build measurable momentum over 3 to 6 months.',
  },
  {
    q: 'What is Quora marketing?',
    a: 'Quora marketing positions your brand and executives as credible subject-matter experts by answering high-visibility industry questions.',
  },
  {
    q: 'Do you offer custom packages?',
    a: 'Yes. Alongside our Starter and Growth plans, our Enterprise tier is tailored to your market, deliverables, and multi-channel objectives.',
  },
];

export const FaqSection: React.FC<FaqSectionProps> = ({ onOpenBooking }) => {
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  return (
    <section id="faq" className="bg-transparent">
      <div className="max-w-7xl mx-auto px-gutter-md lg:px-page-margin py-section-md grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-stretch">
        {/* Left: FAQ */}
        <div className="lg:col-span-7 space-y-gutter-lg flex flex-col justify-center">
          <div className="space-y-gutter-xs">
            <span className="font-label text-label-sm uppercase text-muted-ink block">
              FREQUENTLY ASKED QUESTIONS
            </span>
            <h2 className="font-headline text-headline-md text-midnight-navy">
              Got Questions? We Have Answers.
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
            {FAQS.map((item, idx) => {
              const isOpen = openIndex === idx;
              return (
                <div
                  key={item.q}
                  className="bg-pure-white border border-light-outline rounded px-gutter-md py-3"
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenIndex(isOpen ? null : idx)}
                    className="w-full flex items-center justify-between gap-2 text-left cursor-pointer group"
                  >
                    <span className="font-title text-title-sm text-midnight-navy group-hover:text-cobalt-blue transition-colors">
                      {item.q}
                    </span>
                    <span
                      className={`material-symbols-outlined text-cobalt-blue text-title-md transition-transform duration-200 shrink-0 ${
                        isOpen ? 'rotate-45' : ''
                      }`}
                      aria-hidden="true"
                    >
                      add
                    </span>
                  </button>
                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                        className="overflow-hidden"
                      >
                        <p className="font-body text-body-sm text-charcoal pt-2">
                          {item.a}
                        </p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Dark Navy Final CTA Card */}
        <div
          id="contact"
          className="lg:col-span-5 relative rounded-md bg-[#04122B] text-pure-white p-gutter-xl flex flex-col justify-center overflow-hidden min-h-[240px]"
        >
          <ResilientImage
            src={DESIGN_IMAGES.buildingCtaDark}
            alt="Modern architectural glass corporate building against midnight navy sky"
            className="absolute inset-0 w-full h-full object-cover opacity-50"
            darkSurface
            fallbackTitle="Ispier Global Strategy"
            fallbackIcon="domain"
          />
          <div
            className="absolute inset-0 bg-gradient-to-r from-midnight-navy via-midnight-navy/90 to-midnight-navy/40"
            aria-hidden="true"
          />
          <div className="relative z-10 space-y-gutter-sm">
            <span className="font-label text-label-sm uppercase text-dark-on-surface-muted block">
              READY TO TAKE THE NEXT STEP?
            </span>
            <h2 className="font-headline text-headline-md text-pure-white text-balance">
              Accelerate Your Growth with{' '}
              <span className="italic text-cobalt-tint">Ispier.</span>
            </h2>
            <p className="font-body text-body-sm text-dark-on-surface-muted">
              Turn organic authority into sustainable business growth.
            </p>
            <div className="pt-gutter-xs">
              <button
                type="button"
                onClick={onOpenBooking}
                className="inline-flex items-center gap-gutter-xs rounded-full bg-cobalt-blue text-pure-white px-gutter-lg py-2.5 font-label text-label-md hover:bg-pure-white hover:text-midnight-navy transition-colors whitespace-nowrap cursor-pointer"
              >
                <span>Book a Free Strategy Call</span>
                <span className="material-symbols-outlined text-title-sm" aria-hidden="true">
                  arrow_forward
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
