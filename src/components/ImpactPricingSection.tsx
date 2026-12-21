import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { DESIGN_IMAGES, PRICING_PLANS, PricingPlan } from '../data/ispierData';
import { ResilientImage } from './ResilientImage';

interface ImpactPricingSectionProps {
  onSelectPlan: (plan: PricingPlan) => void;
  onComparePlans: () => void;
  onOpenAbout: () => void;
}

export const ImpactPricingSection: React.FC<ImpactPricingSectionProps> = ({
  onSelectPlan,
  onComparePlans,
  onOpenAbout,
}) => {
  const shouldReduceMotion = useReducedMotion();

  return (
    <section id="impact" className="bg-transparent border-b border-light-outline py-section-sm">
      <div className="max-w-7xl mx-auto px-gutter-md lg:px-page-margin grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-start">
        {/* Left: Our Impact + Analytics Laptop Photo */}
        <motion.div
          initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
          className="lg:col-span-4 space-y-gutter-lg"
        >
          <div className="space-y-gutter-sm">
            <div className="flex items-center gap-gutter-sm">
              <span className="font-label text-label-sm uppercase text-muted-ink">
                OUR IMPACT
              </span>
              <span className="h-px w-8 bg-light-outline-strong" aria-hidden="true" />
            </div>
            <h2 className="font-headline text-headline-md text-midnight-navy text-balance">
              Trusted by 500+ Brands
            </h2>
            <p className="font-body text-body-sm text-charcoal text-pretty">
              A decade of expertise in helping businesses grow through organic marketing and
              strategic partnerships.
            </p>
            <div className="pt-gutter-xs">
              <button
                type="button"
                onClick={onOpenAbout}
                className="inline-flex items-center gap-1 font-label text-label-lg text-cobalt-blue hover:text-midnight-navy transition-colors duration-state-change whitespace-nowrap cursor-pointer"
              >
                <span>About Ispier</span>
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  arrow_forward
                </span>
              </button>
            </div>
          </div>

          <div className="rounded overflow-hidden border border-light-outline group">
            <ResilientImage
              src={DESIGN_IMAGES.impactLaptopAnalytics}
              alt="Analytics laptop displaying upward organic growth chart on a sunlit office desk"
              className="w-full h-52 object-cover transition-transform duration-500 ease-out group-hover:scale-105"
              fallbackTitle="Organic Growth Analytics"
              fallbackIcon="analytics"
            />
          </div>
        </motion.div>

        {/* Right: Pricing Plans */}
        <div id="pricing" className="lg:col-span-8 space-y-gutter-lg">
          <div className="flex flex-wrap items-end justify-between gap-gutter-lg">
            <div className="space-y-gutter-xs">
              <div className="flex items-center gap-gutter-sm">
                <span className="font-label text-label-sm uppercase text-muted-ink">
                  PRICING PLANS
                </span>
                <span className="h-px w-8 bg-light-outline-strong" aria-hidden="true" />
              </div>
              <h2 className="font-headline text-headline-md text-midnight-navy text-balance">
                Flexible Plans for Every Growth Stage
              </h2>
              <p className="font-body text-body-sm text-charcoal">
                Choose the perfect plan to accelerate your organic digital presence.
              </p>
            </div>
            <button
              type="button"
              onClick={onComparePlans}
              className="inline-flex items-center gap-1 font-label text-label-lg text-cobalt-blue hover:text-midnight-navy shrink-0 whitespace-nowrap cursor-pointer transition-colors"
            >
              <span>Compare Plans</span>
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                arrow_forward
              </span>
            </button>
          </div>

          {/* 3 Equal-Height Pricing Panels */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-gutter-md items-stretch pt-1">
            {PRICING_PLANS.map((plan, idx) => (
              <motion.article
                key={plan.id}
                initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.15 }}
                transition={{
                  duration: 0.5,
                  delay: idx * 0.08,
                  ease: [0.22, 1, 0.36, 1],
                }}
                whileHover={shouldReduceMotion ? undefined : { y: -4 }}
                className={`relative bg-pure-white rounded-md p-gutter-lg flex flex-col justify-between h-full transition-shadow duration-300 hover:shadow-lg ${
                  plan.isPopular
                    ? 'border-2 border-cobalt-blue shadow-sm'
                    : 'border border-light-outline hover:border-light-outline-strong'
                }`}
              >
                {plan.isPopular && (
                  <motion.div
                    initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, scale: 0.9 }}
                    whileInView={{ opacity: 1, scale: 1 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.4, delay: 0.25 }}
                    className="absolute -top-3 left-1/2 -translate-x-1/2 bg-cobalt-blue text-pure-white rounded-full px-3 py-0.5 font-label text-label-md whitespace-nowrap shadow-xs"
                  >
                    Most Popular
                  </motion.div>
                )}

                <div>
                  <header className="border-b border-light-outline pb-gutter-md mb-gutter-md">
                    <h3 className="font-title text-title-md text-midnight-navy">{plan.name}</h3>
                    <div className="mt-2 flex items-center gap-1">
                      <span
                        className={`font-headline text-midnight-navy tabular-nums ${
                          plan.period ? 'text-headline-md' : 'text-headline-sm'
                        }`}
                      >
                        {plan.price}
                      </span>
                      {plan.period && (
                        <span className="font-body text-body-sm text-muted-ink">
                          {plan.period}
                        </span>
                      )}
                    </div>
                  </header>

                  <ul className="space-y-2.5 mb-gutter-lg">
                    {plan.features.map((feature) => (
                      <li
                        key={feature}
                        className="flex items-start gap-2 font-body text-body-sm text-charcoal"
                      >
                        <span
                          className="material-symbols-outlined text-cobalt-blue text-title-md shrink-0"
                          aria-hidden="true"
                        >
                          check
                        </span>
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <footer>
                  <button
                    type="button"
                    onClick={() => onSelectPlan(plan)}
                    className={`w-full inline-flex items-center justify-center gap-1 rounded-full py-2.5 px-4 font-label text-label-md transition-colors duration-state-change whitespace-nowrap cursor-pointer ${
                      plan.isPopular
                        ? 'bg-cobalt-blue text-pure-white hover:bg-midnight-navy'
                        : 'border border-light-outline-strong bg-pure-white text-midnight-navy hover:border-midnight-navy hover:bg-light-surface-subtle'
                    }`}
                  >
                    <span>{plan.ctaLabel}</span>
                    <span className="material-symbols-outlined text-title-sm" aria-hidden="true">
                      arrow_forward
                    </span>
                  </button>
                </footer>
              </motion.article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
