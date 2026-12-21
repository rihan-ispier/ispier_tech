import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { DESIGN_IMAGES, SERVICES, ServiceItem } from '../data/ispierData';
import { ResilientImage } from './ResilientImage';

interface ServicesSectionProps {
  onSelectService: (service: ServiceItem) => void;
  onOpenBooking: (preselectedService?: string) => void;
}

export const ServicesSection: React.FC<ServicesSectionProps> = ({
  onSelectService,
  onOpenBooking,
}) => {
  const shouldReduceMotion = useReducedMotion();
  const scrollToPricing = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    const el = document.querySelector('#pricing');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <section id="services" className="bg-transparent border-b border-light-outline py-section-sm">
      <div className="max-w-7xl mx-auto px-gutter-md lg:px-page-margin grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-stretch">
        {/* Left Editorial Intro */}
        <motion.div
          initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
          className="lg:col-span-3 flex flex-col justify-between lg:pr-gutter-md"
        >
          <div className="space-y-gutter-sm">
            <div className="flex items-center gap-gutter-sm">
              <span className="font-label text-label-sm uppercase text-muted-ink">
                OUR SERVICES
              </span>
              <span className="h-px w-8 bg-light-outline-strong" aria-hidden="true" />
            </div>
            <h2 className="font-headline text-headline-md text-midnight-navy text-balance">
              Complete Digital Growth Solutions
            </h2>
            <p className="font-body text-body-sm text-charcoal text-pretty">
              From community marketing to SEO, we offer end-to-end solutions for sustainable growth.
            </p>
          </div>
          <div className="pt-gutter-md">
            <a
              href="#pricing"
              onClick={scrollToPricing}
              className="inline-flex items-center gap-1 font-label text-label-lg text-cobalt-blue hover:text-midnight-navy transition-colors duration-state-change whitespace-nowrap"
            >
              <span>View All Services</span>
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                arrow_forward
              </span>
            </a>
          </div>
        </motion.div>

        {/* Center 4x2 Services Grid */}
        <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-sm">
          {SERVICES.map((service, idx) => (
            <motion.button
              key={service.id}
              type="button"
              onClick={() => onSelectService(service)}
              initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.15 }}
              transition={{
                duration: 0.45,
                delay: idx * 0.045,
                ease: [0.22, 1, 0.36, 1],
              }}
              whileHover={shouldReduceMotion ? undefined : { y: -2 }}
              className="relative overflow-hidden text-left bg-pure-white hover:bg-light-surface-subtle/60 border border-light-outline rounded p-gutter-md flex flex-col justify-between hover:border-cobalt-blue transition-colors duration-200 group cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cobalt-blue"
            >
              {/* Thin cobalt top divider that animates on hover */}
              <span
                className="absolute top-0 left-0 right-0 h-[2px] bg-cobalt-blue origin-left scale-x-0 group-hover:scale-x-100 transition-transform duration-300 ease-out"
                aria-hidden="true"
              />
              <div className="flex items-start justify-between gap-2 mb-gutter-sm w-full">
                <span
                  className="material-symbols-outlined text-cobalt-blue text-title-lg transition-transform duration-200 group-hover:scale-110 group-hover:-rotate-3"
                  aria-hidden="true"
                >
                  {service.icon}
                </span>
                <span
                  className="material-symbols-outlined text-cobalt-blue text-title-sm transition-transform duration-200 group-hover:translate-x-1"
                  aria-hidden="true"
                >
                  arrow_forward
                </span>
              </div>
              <div>
                <h3 className="font-headline text-title-sm text-midnight-navy group-hover:text-cobalt-blue group-hover:translate-x-0.5 transition-all duration-200">
                  {service.title}
                </h3>
                <p className="font-body text-body-sm text-muted-ink mt-1">
                  {service.shortDescription}
                </p>
              </div>
            </motion.button>
          ))}
        </div>

        {/* Right Dark Mountain Feature Card */}
        <div className="lg:col-span-3 relative rounded overflow-hidden bg-midnight-navy text-pure-white flex flex-col justify-between p-gutter-lg min-h-[240px]">
          <ResilientImage
            src={DESIGN_IMAGES.mountainCtaDark}
            alt="Snow-capped alpine mountain peak against a midnight navy sky"
            className="absolute inset-0 w-full h-full object-cover opacity-55"
            darkSurface
            fallbackTitle="Custom Growth Strategy"
            fallbackIcon="landscape"
          />
          <div
            className="absolute inset-0 bg-gradient-to-r from-midnight-navy via-midnight-navy/85 to-transparent"
            aria-hidden="true"
          />
          <div className="relative z-10 space-y-gutter-sm">
            <h3 className="font-headline text-headline-sm text-pure-white text-balance">
              Let&apos;s Grow Together.
            </h3>
            <p className="font-body text-body-sm text-dark-on-surface-muted">
              Talk to our experts and get a customized growth strategy.
            </p>
          </div>
          <div className="relative z-10 pt-gutter-lg">
            <button
              type="button"
              onClick={() => onOpenBooking()}
              className="inline-flex items-center gap-gutter-xs rounded-full bg-pure-white text-midnight-navy px-gutter-md py-2 font-label text-label-md hover:bg-cobalt-blue hover:text-pure-white transition-colors duration-state-change whitespace-nowrap cursor-pointer"
            >
              <span>Contact Us</span>
              <span className="material-symbols-outlined text-title-sm" aria-hidden="true">
                arrow_forward
              </span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
