import React from 'react';
import { TESTIMONIALS } from '../data/ispierData';
import { ResilientImage } from './ResilientImage';

export const TestimonialsCtaSection: React.FC = () => {
  return (
    <section
      id="testimonials"
      className="bg-transparent border-b border-light-outline py-section-md"
    >
      <div className="max-w-7xl mx-auto px-gutter-md lg:px-page-margin grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-center">
        {/* Left Intro */}
        <div className="lg:col-span-3 space-y-gutter-sm">
          <span className="font-label text-label-sm uppercase text-muted-ink block">
            CLIENT TESTIMONIALS
          </span>
          <h2 className="font-headline text-headline-md text-midnight-navy text-balance">
            What Our Clients Say About Us
          </h2>
        </div>

        {/* Right 3 Horizontal Testimonial Cards */}
        <div className="lg:col-span-9 grid grid-cols-1 md:grid-cols-3 gap-gutter-md items-stretch">
          {TESTIMONIALS.map((testimonial) => (
            <article
              key={testimonial.id}
              className="bg-pure-white border border-light-outline rounded-md p-gutter-md flex flex-col justify-between gap-gutter-sm"
            >
              <div className="flex items-center gap-gutter-sm">
                <ResilientImage
                  src={testimonial.avatarUrl}
                  alt={testimonial.name}
                  className="w-10 h-10 rounded-full object-cover shrink-0"
                  fallbackTitle={testimonial.name.charAt(0)}
                  fallbackIcon="person"
                />
                <div>
                  <div className="font-title text-title-sm text-midnight-navy">
                    {testimonial.name}
                  </div>
                  <div className="font-body text-body-sm text-muted-ink">
                    {testimonial.role}
                  </div>
                </div>
              </div>
              <p className="font-body text-body-sm text-charcoal">
                &ldquo;{testimonial.quote}&rdquo;
              </p>
              <div className="flex items-center gap-0.5 text-amber-500" aria-label="5 out of 5 stars">
                {Array.from({ length: 5 }).map((_, i) => (
                  <span
                    key={i}
                    className="material-symbols-outlined text-title-sm"
                    style={{ fontVariationSettings: "'FILL' 1" }}
                    aria-hidden="true"
                  >
                    star
                  </span>
                ))}
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
};
