import React, { useRef } from 'react';
import { motion, useScroll, useTransform, useReducedMotion } from 'motion/react';
import { DESIGN_IMAGES, HERO_STATS } from '../data/ispierData';
import { ResilientImage } from './ResilientImage';
import { AnimatedCounter } from './MotionPrimitives';

interface HeroSectionProps {
  onOpenBooking: () => void;
}

const HEADLINE_WORDS = ['Turn', 'Online', 'Conversations', 'Into', 'Measurable'];
const EMPHASIS_WORDS = ['Business', 'Growth.'];

export const HeroSection: React.FC<HeroSectionProps> = ({ onOpenBooking }) => {
  const sectionRef = useRef<HTMLElement>(null);
  const shouldReduceMotion = useReducedMotion();

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start start', 'end start'],
  });

  const imageY = useTransform(scrollYProgress, [0, 1], ['0%', '8%']);
  const panelY = useTransform(scrollYProgress, [0, 1], ['0%', '-10%']);

  const scrollToServices = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    const el = document.querySelector('#services');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <>
      <section
        ref={sectionRef}
        className="relative bg-transparent border-b border-light-outline overflow-hidden"
      >
        {/* Subtle background reveal */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 items-stretch">
          {/* Left Content */}
          <div className="lg:col-span-6 px-gutter-md lg:pl-page-margin lg:pr-gutter-xl pt-44 sm:pt-52 pb-gutter-lg lg:py-section-md flex flex-col justify-between gap-gutter-xl z-20 relative">
            <div className="space-y-gutter-lg">
              {/* 2. Small uppercase label fades in */}
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
                className="flex items-center gap-gutter-md"
              >
                <span className="font-label text-label-sm uppercase text-muted-ink">
                  NEXT GEN SAAS TOOLS
                </span>
                <motion.span
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: 1 }}
                  transition={{ duration: 0.5, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
                  className="h-px w-12 bg-light-outline-strong origin-left"
                  aria-hidden="true"
                />
              </motion.div>

              {/* 3 & 4. Headline words reveal smoothly from bottom to top + cobalt italic emphasis */}
              <h1 className="font-display text-display-lg-mobile lg:text-display-lg text-midnight-navy text-balance">
                {HEADLINE_WORDS.map((word, idx) => (
                  <span key={word} className="inline-block overflow-hidden align-bottom mr-[0.26em]">
                    <motion.span
                      className="inline-block"
                      initial={{ y: '105%', opacity: 0 }}
                      animate={{ y: '0%', opacity: 1 }}
                      transition={{
                        duration: 0.55,
                        delay: 0.22 + idx * 0.06,
                        ease: [0.22, 1, 0.36, 1],
                      }}
                    >
                      {word}
                    </motion.span>
                  </span>
                ))}
                {EMPHASIS_WORDS.map((word, idx) => (
                  <span
                    key={word}
                    className="inline-block overflow-hidden align-bottom mr-[0.26em] italic text-cobalt-blue"
                  >
                    <motion.span
                      className="inline-block"
                      initial={{ y: '105%', opacity: 0 }}
                      animate={{ y: '0%', opacity: 1 }}
                      transition={{
                        duration: 0.6,
                        delay: 0.52 + idx * 0.08,
                        ease: [0.22, 1, 0.36, 1],
                      }}
                    >
                      {word}
                    </motion.span>
                  </span>
                ))}
              </h1>

              {/* 5. Description fades in */}
              <motion.p
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.55, delay: 0.68, ease: [0.22, 1, 0.36, 1] }}
                className="font-body text-body-lg text-charcoal max-w-prose text-pretty"
              >
                We help ambitious brands scale through strategic Reddit marketing, Quora authority,
                Wikipedia strategy, SEO and organic digital growth.
              </motion.p>

              {/* 6. CTA buttons animate into position */}
              <motion.div
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.55, delay: 0.8, ease: [0.22, 1, 0.36, 1] }}
                className="flex flex-wrap items-center gap-gutter-md pt-gutter-xs"
              >
                <motion.button
                  type="button"
                  onClick={onOpenBooking}
                  whileHover={shouldReduceMotion ? undefined : { y: -2, scale: 1.01 }}
                  whileTap={shouldReduceMotion ? undefined : { scale: 0.98 }}
                  transition={{ duration: 0.18, ease: 'easeOut' }}
                  className="group inline-flex items-center justify-center gap-gutter-sm rounded-full bg-cobalt-blue text-pure-white px-gutter-lg py-3 font-label text-label-lg transition-colors duration-state-change ease-state-change hover:bg-midnight-navy focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cobalt-blue whitespace-nowrap shrink-0 cursor-pointer shadow-sm hover:shadow-md"
                >
                  <span>Book a Free Strategy Call</span>
                  <span
                    className="material-symbols-outlined text-title-md transition-transform duration-200 group-hover:translate-x-1"
                    aria-hidden="true"
                  >
                    arrow_forward
                  </span>
                </motion.button>

                <motion.a
                  href="#services"
                  onClick={scrollToServices}
                  whileHover={shouldReduceMotion ? undefined : { y: -2 }}
                  whileTap={shouldReduceMotion ? undefined : { scale: 0.98 }}
                  transition={{ duration: 0.18, ease: 'easeOut' }}
                  className="inline-flex items-center justify-center gap-gutter-sm rounded-full bg-pure-white text-midnight-navy border border-light-outline-strong px-gutter-lg py-3 font-label text-label-lg transition-colors duration-state-change ease-state-change hover:border-midnight-navy hover:bg-light-surface-subtle whitespace-nowrap shrink-0"
                >
                  <span className="material-symbols-outlined text-title-md text-cobalt-blue" aria-hidden="true">
                    play_circle
                  </span>
                  <span>Explore Our Services</span>
                </motion.a>
              </motion.div>
            </div>

            {/* 4 Key Hero Stats */}
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.92, ease: [0.22, 1, 0.36, 1] }}
              className="grid grid-cols-2 lg:grid-cols-4 gap-y-gutter-md border-t border-light-outline pt-gutter-lg"
            >
              {HERO_STATS.map((stat, idx) => (
                <div
                  key={stat.label}
                  className={`${idx === 0
                    ? 'pr-gutter-md border-r border-light-outline'
                    : idx === 1
                      ? 'px-gutter-md lg:border-r border-light-outline'
                      : idx === 2
                        ? 'pr-gutter-md lg:px-gutter-md border-r border-light-outline'
                        : 'pl-gutter-md'
                    }`}
                >
                  <div className="font-headline text-headline-sm text-midnight-navy tabular-nums">
                    <AnimatedCounter value={stat.value} />
                  </div>
                  <div className="font-body text-body-sm text-muted-ink mt-0.5">{stat.label}</div>
                </div>
              ))}
            </motion.div>
          </div>

          {/* 7. Right Conference Room Photo — Full-bleed with wide multi-stop smooth mask */}
          <div
            className="lg:col-span-6 lg:absolute lg:-top-20 lg:bottom-0 lg:right-0 lg:w-[62%] relative min-h-[340px] lg:min-h-full overflow-hidden z-10"
            style={{
              WebkitMaskImage:
                'linear-gradient(90deg, transparent 0%, rgba(0,0,0,0.22) 16%, rgba(0,0,0,0.68) 34%, #000 56%, #000 100%)',
              maskImage:
                'linear-gradient(90deg, transparent 0%, rgba(0,0,0,0.22) 16%, rgba(0,0,0,0.68) 34%, #000 56%, #000 100%)',
            }}
          >
            <motion.div
              initial={{ opacity: 0.9, scale: 1.03 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.85, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
              style={shouldReduceMotion ? undefined : { y: imageY }}
              className="w-full h-[108%] -top-[4%] relative"
            >
              <img
                src={DESIGN_IMAGES.heroConferenceRoom}
                onError={(e) => {
                  const target = e.currentTarget;
                  if (!target.dataset.fallbackApplied) {
                    target.dataset.fallbackApplied = 'true';
                    target.src =
                      'https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=1600&q=80';
                  }
                }}
                alt="Ispier corporate conference room with midnight navy branded wall, natural daylight, and indoor greenery"
                className="block w-full h-full object-cover object-right opacity-100"
              />
            </motion.div>


            {/* 8. Floating Organic Traffic Growth Panel */}
            <motion.div
              initial={{ opacity: 0, y: 24, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.65, delay: 0.9, ease: [0.22, 1, 0.36, 1] }}
              style={shouldReduceMotion ? undefined : { y: panelY }}
              whileHover={shouldReduceMotion ? undefined : { y: -3 }}
              className="z-20 relative mx-auto mb-6 w-[calc(100%-2rem)] max-w-sm lg:w-60 lg:mx-0 lg:mb-0 lg:absolute lg:bottom-8 lg:top-auto lg:translate-y-0 lg:left-[42%] bg-white/90 backdrop-blur-md border border-white/60 rounded-2xl p-gutter-md shadow-[0_18px_45px_rgba(4,18,43,0.14)]"
            >
              <div className="font-label text-label-md text-muted-ink">Organic Traffic Growth</div>
              <div className="flex items-end justify-between gap-gutter-sm mt-1">
                <span className="font-headline text-headline-md text-midnight-navy tabular-nums">
                  <AnimatedCounter value="+240%" duration={1.6} />
                </span>
                <svg width="92" height="40" viewBox="0 0 92 40" fill="none" aria-hidden="true">
                  <motion.path
                    d="M4 34L24 27L38 30L56 18L70 21L88 6"
                    stroke="#1554C8"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    initial={{ pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={{ duration: 1.2, delay: 1.05, ease: [0.22, 1, 0.36, 1] }}
                  />
                  <motion.path
                    d="M4 34L24 27L38 30L56 18L70 21L88 6V38H4V34Z"
                    fill="#1554C8"
                    fillOpacity="0.1"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 0.6, delay: 1.4 }}
                  />
                </svg>
              </div>
            </motion.div>
          </div>
        </motion.div>
      </section >
    </>
  );
};
