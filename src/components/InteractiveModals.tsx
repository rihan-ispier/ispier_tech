import React, { useState, useEffect } from 'react';
import {
  BLOG_ARTICLES,
  PLAN_COMPARISON,
  PRICING_PLANS,
  PricingPlan,
  SERVICES,
  ServiceItem,
} from '../data/ispierData';

interface ModalShellProps {
  title: string;
  eyebrow?: string;
  onClose: () => void;
  maxWidthClass?: string;
  children: React.ReactNode;
}

const ModalShell: React.FC<ModalShellProps> = ({
  title,
  eyebrow,
  onClose,
  maxWidthClass = 'max-w-2xl',
  children,
}) => {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = '';
    };
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-midnight-navy/60 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <div
        className={`w-full ${maxWidthClass} max-h-[90vh] overflow-y-auto bg-pure-white border border-light-outline rounded-md shadow-2xl`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 bg-pure-white/95 backdrop-blur-sm border-b border-light-outline px-gutter-lg py-gutter-md flex items-start justify-between gap-gutter-md">
          <div>
            {eyebrow && (
              <div className="font-label text-label-sm uppercase text-muted-ink mb-1">
                {eyebrow}
              </div>
            )}
            <h2 className="font-headline text-headline-sm text-midnight-navy">{title}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="w-10 h-10 rounded-full border border-light-outline flex items-center justify-center text-midnight-navy hover:border-midnight-navy hover:bg-light-surface transition-colors shrink-0 cursor-pointer"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              close
            </span>
          </button>
        </div>
        <div className="p-gutter-lg">{children}</div>
      </div>
    </div>
  );
};

interface StrategyCallModalProps {
  initialService?: string;
  initialPlan?: string;
  onClose: () => void;
}

interface BookingSubmission {
  id: string;
  name: string;
  email: string;
  company: string;
  service: string;
  plan: string;
  slot: string;
  createdAt: string;
}

const TIME_SLOTS = [
  'Tomorrow · 10:30 AM IST',
  'Tomorrow · 2:00 PM IST',
  'Thu · 11:00 AM IST',
  'Thu · 4:30 PM IST',
  'Fri · 12:00 PM IST',
];

export const StrategyCallModal: React.FC<StrategyCallModalProps> = ({
  initialService,
  initialPlan,
  onClose,
}) => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [company, setCompany] = useState('');
  const [service, setService] = useState(initialService || SERVICES[0].title);
  const [plan, setPlan] = useState(initialPlan || 'Growth (₹24,999/month)');
  const [slot, setSlot] = useState(TIME_SLOTS[0]);
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState<{ name?: string; email?: string; company?: string }>({});
  const [submitted, setSubmitted] = useState<BookingSubmission | null>(null);

  const validateAndSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: { name?: string; email?: string; company?: string } = {};

    if (!name.trim()) {
      nextErrors.name = 'Please enter your full name.';
    }
    const emailTrimmed = email.trim();
    if (!emailTrimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailTrimmed)) {
      nextErrors.email = 'Please enter a valid work email address.';
    }
    if (!company.trim()) {
      nextErrors.company = 'Please enter your company or website.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    const record: BookingSubmission = {
      id: `ISP-${Math.floor(100000 + Math.random() * 900000)}`,
      name: name.trim(),
      email: emailTrimmed,
      company: company.trim(),
      service,
      plan,
      slot,
      createdAt: new Date().toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      }),
    };

    try {
      const existing = JSON.parse(localStorage.getItem('ispier_strategy_bookings') || '[]');
      localStorage.setItem(
        'ispier_strategy_bookings',
        JSON.stringify([record, ...(Array.isArray(existing) ? existing : [])].slice(0, 5))
      );
    } catch {
      // Ignore storage quota errors
    }

    setErrors({});
    setSubmitted(record);
  };

  return (
    <ModalShell
      eyebrow="FREE STRATEGY SESSION"
      title={submitted ? 'Strategy Call Confirmed' : 'Book a Free Strategy Call'}
      onClose={onClose}
      maxWidthClass="max-w-xl"
    >
      {submitted ? (
        <div className="space-y-gutter-lg">
          <div className="bg-light-surface border border-light-outline rounded-md p-gutter-lg space-y-gutter-sm">
            <div className="flex items-center gap-2 text-cobalt-blue font-label text-label-md">
              <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                check_circle
              </span>
              <span>Booking Reference: {submitted.id}</span>
            </div>
            <p className="font-body text-body-md text-midnight-navy">
              Thank you, <span className="font-semibold">{submitted.name}</span>. Our digital
              growth strategist will send a calendar invitation to{' '}
              <span className="font-semibold">{submitted.email}</span> for{' '}
              <span className="font-semibold">{submitted.slot}</span>.
            </p>
          </div>

          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md border-t border-light-outline pt-gutter-md font-body text-body-sm">
            <div>
              <dt className="text-muted-ink">Brand / Website</dt>
              <dd className="font-title text-title-sm text-midnight-navy mt-0.5">
                {submitted.company}
              </dd>
            </div>
            <div>
              <dt className="text-muted-ink">Primary Focus</dt>
              <dd className="font-title text-title-sm text-midnight-navy mt-0.5">
                {submitted.service}
              </dd>
            </div>
            <div>
              <dt className="text-muted-ink">Selected Plan</dt>
              <dd className="font-title text-title-sm text-midnight-navy mt-0.5">
                {submitted.plan}
              </dd>
            </div>
            <div>
              <dt className="text-muted-ink">Scheduled Slot</dt>
              <dd className="font-title text-title-sm text-midnight-navy mt-0.5 tabular-nums">
                {submitted.slot}
              </dd>
            </div>
          </dl>

          <div className="flex items-center justify-end gap-gutter-sm pt-gutter-sm">
            <button
              type="button"
              onClick={onClose}
              className="rounded-full bg-cobalt-blue text-pure-white px-gutter-lg py-2.5 font-label text-label-lg hover:bg-midnight-navy transition-colors cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={validateAndSubmit} noValidate className="space-y-gutter-md">
          <p className="font-body text-body-sm text-charcoal">
            Share your growth objectives and our Bengaluru strategy team will prepare a custom
            organic acquisition audit for your 30-minute consultation.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
            <div>
              <label
                htmlFor="booking-name"
                className="block font-label text-label-md text-midnight-navy mb-1.5"
              >
                Full Name *
              </label>
              <input
                id="booking-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Aarav Mehta"
                className="w-full rounded border border-light-outline-strong bg-pure-white px-3 py-2.5 font-body text-body-md text-midnight-navy focus:border-cobalt-blue focus:outline-none"
              />
              {errors.name && (
                <p className="mt-1 font-body text-body-sm text-red-700">{errors.name}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="booking-email"
                className="block font-label text-label-md text-midnight-navy mb-1.5"
              >
                Work Email *
              </label>
              <input
                id="booking-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="aarav@company.com"
                className="w-full rounded border border-light-outline-strong bg-pure-white px-3 py-2.5 font-body text-body-md text-midnight-navy focus:border-cobalt-blue focus:outline-none"
              />
              {errors.email && (
                <p className="mt-1 font-body text-body-sm text-red-700">{errors.email}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
            <div>
              <label
                htmlFor="booking-company"
                className="block font-label text-label-md text-midnight-navy mb-1.5"
              >
                Company / Website *
              </label>
              <input
                id="booking-company"
                type="text"
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                placeholder="acme.io"
                className="w-full rounded border border-light-outline-strong bg-pure-white px-3 py-2.5 font-body text-body-md text-midnight-navy focus:border-cobalt-blue focus:outline-none"
              />
              {errors.company && (
                <p className="mt-1 font-body text-body-sm text-red-700">{errors.company}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="booking-service"
                className="block font-label text-label-md text-midnight-navy mb-1.5"
              >
                Primary Service Interest
              </label>
              <select
                id="booking-service"
                value={service}
                onChange={(e) => setService(e.target.value)}
                className="w-full rounded border border-light-outline-strong bg-pure-white px-3 py-2.5 font-body text-body-md text-midnight-navy focus:border-cobalt-blue focus:outline-none"
              >
                {SERVICES.map((item) => (
                  <option key={item.id} value={item.title}>
                    {item.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
            <div>
              <label
                htmlFor="booking-plan"
                className="block font-label text-label-md text-midnight-navy mb-1.5"
              >
                Target Plan Tier
              </label>
              <select
                id="booking-plan"
                value={plan}
                onChange={(e) => setPlan(e.target.value)}
                className="w-full rounded border border-light-outline-strong bg-pure-white px-3 py-2.5 font-body text-body-md text-midnight-navy focus:border-cobalt-blue focus:outline-none"
              >
                <option value="Starter (₹9,999/month)">Starter (₹9,999/month)</option>
                <option value="Growth (₹24,999/month)">Growth (₹24,999/month)</option>
                <option value="Enterprise (Custom Pricing)">Enterprise (Custom Pricing)</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="booking-slot"
                className="block font-label text-label-md text-midnight-navy mb-1.5"
              >
                Preferred Time Slot
              </label>
              <select
                id="booking-slot"
                value={slot}
                onChange={(e) => setSlot(e.target.value)}
                className="w-full rounded border border-light-outline-strong bg-pure-white px-3 py-2.5 font-body text-body-md text-midnight-navy focus:border-cobalt-blue focus:outline-none tabular-nums"
              >
                {TIME_SLOTS.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="booking-notes"
              className="block font-label text-label-md text-midnight-navy mb-1.5"
            >
              Growth Goals (Optional)
            </label>
            <textarea
              id="booking-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Tell us about your target markets, subreddits, or organic traffic goals..."
              className="w-full rounded border border-light-outline-strong bg-pure-white px-3 py-2 font-body text-body-md text-midnight-navy focus:border-cobalt-blue focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-gutter-md pt-2 border-t border-light-outline">
            <span className="font-body text-body-sm text-muted-ink">
              30-minute audit · No obligation
            </span>
            <div className="flex items-center gap-gutter-sm">
              <button
                type="button"
                onClick={onClose}
                className="rounded-full border border-light-outline-strong bg-pure-white text-midnight-navy px-gutter-md py-2.5 font-label text-label-md hover:border-midnight-navy transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-gutter-xs rounded-full bg-cobalt-blue text-pure-white px-gutter-lg py-2.5 font-label text-label-md hover:bg-midnight-navy transition-colors cursor-pointer"
              >
                <span>Confirm Strategy Call</span>
                <span className="material-symbols-outlined text-title-sm" aria-hidden="true">
                  arrow_forward
                </span>
              </button>
            </div>
          </div>
        </form>
      )}
    </ModalShell>
  );
};

interface ServiceDetailModalProps {
  service: ServiceItem;
  onClose: () => void;
  onBookService: (serviceTitle: string) => void;
}

export const ServiceDetailModal: React.FC<ServiceDetailModalProps> = ({
  service,
  onClose,
  onBookService,
}) => {
  return (
    <ModalShell eyebrow={service.kicker} title={service.title} onClose={onClose}>
      <div className="space-y-gutter-lg">
        <div className="flex items-start gap-gutter-md bg-light-surface border border-light-outline rounded p-gutter-md">
          <span
            className="material-symbols-outlined text-cobalt-blue text-2xl shrink-0 mt-0.5"
            aria-hidden="true"
          >
            {service.icon}
          </span>
          <p className="font-body text-body-md text-midnight-navy">{service.summary}</p>
        </div>

        <div>
          <h3 className="font-title text-title-sm text-midnight-navy mb-2.5">
            What Is Included
          </h3>
          <ul className="space-y-2">
            {service.deliverables.map((item) => (
              <li key={item} className="flex items-start gap-2 font-body text-body-sm text-charcoal">
                <span
                  className="material-symbols-outlined text-cobalt-blue text-title-md shrink-0"
                  aria-hidden="true"
                >
                  check
                </span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md border-t border-light-outline pt-gutter-md">
          <div>
            <div className="font-label text-label-sm uppercase text-muted-ink">Cadence</div>
            <div className="font-body text-body-sm text-midnight-navy mt-1">{service.cadence}</div>
          </div>
          <div>
            <div className="font-label text-label-sm uppercase text-muted-ink">
              Observed Benchmark
            </div>
            <div className="font-body text-body-sm text-midnight-navy mt-1">
              {service.benchmark}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-gutter-sm pt-gutter-sm border-t border-light-outline">
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-light-outline-strong bg-pure-white text-midnight-navy px-gutter-md py-2.5 font-label text-label-md hover:border-midnight-navy transition-colors cursor-pointer"
          >
            Close
          </button>
          <button
            type="button"
            onClick={() => onBookService(service.title)}
            className="inline-flex items-center gap-gutter-xs rounded-full bg-cobalt-blue text-pure-white px-gutter-lg py-2.5 font-label text-label-md hover:bg-midnight-navy transition-colors cursor-pointer"
          >
            <span>Book Strategy Call for {service.title}</span>
            <span className="material-symbols-outlined text-title-sm" aria-hidden="true">
              arrow_forward
            </span>
          </button>
        </div>
      </div>
    </ModalShell>
  );
};

interface ComparePlansModalProps {
  onClose: () => void;
  onSelectPlan: (plan: PricingPlan) => void;
}

export const ComparePlansModal: React.FC<ComparePlansModalProps> = ({
  onClose,
  onSelectPlan,
}) => {
  return (
    <ModalShell
      eyebrow="SIDE-BY-SIDE COMPARISON"
      title="Compare Ispier Growth Plans"
      onClose={onClose}
      maxWidthClass="max-w-3xl"
    >
      <div className="space-y-gutter-lg">
        <div className="overflow-x-auto border border-light-outline rounded">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-light-surface border-b border-light-outline">
                <th className="p-3 font-title text-title-sm text-midnight-navy">Capability</th>
                <th className="p-3 font-title text-title-sm text-midnight-navy tabular-nums">
                  Starter · ₹9,999
                </th>
                <th className="p-3 font-title text-title-sm text-cobalt-blue tabular-nums">
                  Growth · ₹24,999
                </th>
                <th className="p-3 font-title text-title-sm text-midnight-navy">
                  Enterprise · Custom
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline font-body text-body-sm">
              {PLAN_COMPARISON.map((row) => (
                <tr key={row.feature} className="hover:bg-light-surface/60">
                  <td className="p-3 font-medium text-midnight-navy">{row.feature}</td>
                  <td className="p-3 text-charcoal tabular-nums">{row.starter}</td>
                  <td className="p-3 text-midnight-navy font-medium tabular-nums">{row.growth}</td>
                  <td className="p-3 text-charcoal">{row.enterprise}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-sm">
          {PRICING_PLANS.map((plan) => (
            <button
              key={plan.id}
              type="button"
              onClick={() => onSelectPlan(plan)}
              className={`rounded-full py-2.5 px-4 font-label text-label-md transition-colors cursor-pointer ${
                plan.isPopular
                  ? 'bg-cobalt-blue text-pure-white hover:bg-midnight-navy'
                  : 'border border-light-outline-strong bg-pure-white text-midnight-navy hover:border-midnight-navy'
              }`}
            >
              {plan.ctaLabel} ({plan.name})
            </button>
          ))}
        </div>
      </div>
    </ModalShell>
  );
};

interface BlogModalProps {
  onClose: () => void;
  onBookCall: () => void;
}

export const BlogModal: React.FC<BlogModalProps> = ({ onClose, onBookCall }) => {
  const [selectedId, setSelectedId] = useState(BLOG_ARTICLES[0].id);
  const article = BLOG_ARTICLES.find((a) => a.id === selectedId) || BLOG_ARTICLES[0];

  return (
    <ModalShell
      eyebrow="ORGANIC GROWTH PLAYBOOKS"
      title="Ispier Insights & Research"
      onClose={onClose}
      maxWidthClass="max-w-3xl"
    >
      <div className="grid grid-cols-1 md:grid-cols-12 gap-gutter-lg">
        <div className="md:col-span-5 space-y-2 border-b md:border-b-0 md:border-r border-light-outline pb-gutter-md md:pb-0 md:pr-gutter-md">
          {BLOG_ARTICLES.map((item) => {
            const active = item.id === article.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelectedId(item.id)}
                className={`w-full text-left p-3 rounded border transition-colors cursor-pointer ${
                  active
                    ? 'bg-light-surface border-cobalt-blue'
                    : 'bg-pure-white border-light-outline hover:border-midnight-navy'
                }`}
              >
                <div className="font-body text-body-sm text-muted-ink">
                  {item.category} · {item.readTime}
                </div>
                <div className="font-title text-title-sm text-midnight-navy mt-1">
                  {item.title}
                </div>
              </button>
            );
          })}
        </div>

        <article className="md:col-span-7 space-y-gutter-md">
          <div className="font-body text-body-sm text-muted-ink">
            {article.category} · {article.publishedAt} · {article.readTime}
          </div>
          <h3 className="font-headline text-headline-sm text-midnight-navy">{article.title}</h3>
          <div className="space-y-3 font-body text-body-md text-charcoal">
            {article.paragraphs.map((p, idx) => (
              <p key={idx}>{p}</p>
            ))}
          </div>
          <div className="bg-light-surface border border-light-outline rounded p-gutter-md">
            <div className="font-label text-label-sm uppercase text-cobalt-blue mb-1">
              Key Takeaway
            </div>
            <p className="font-body text-body-sm text-midnight-navy">{article.keyTakeaway}</p>
          </div>
          <div className="pt-2 flex justify-end">
            <button
              type="button"
              onClick={() => {
                onClose();
                onBookCall();
              }}
              className="inline-flex items-center gap-1 rounded-full bg-cobalt-blue text-pure-white px-gutter-lg py-2.5 font-label text-label-md hover:bg-midnight-navy transition-colors cursor-pointer"
            >
              <span>Discuss This Strategy</span>
              <span className="material-symbols-outlined text-title-sm" aria-hidden="true">
                arrow_forward
              </span>
            </button>
          </div>
        </article>
      </div>
    </ModalShell>
  );
};

interface AboutModalProps {
  onClose: () => void;
  onBookCall: () => void;
}

export const AboutModal: React.FC<AboutModalProps> = ({ onClose, onBookCall }) => {
  return (
    <ModalShell
      eyebrow="ABOUT ISPIER TECH PVT LTD"
      title="10+ Years Building Compounding Organic Authority"
      onClose={onClose}
    >
      <div className="space-y-gutter-md font-body text-body-md text-charcoal">
        <p>
          Headquartered in Bengaluru, India, Ispier partners with SaaS platforms, e-commerce
          leaders, and B2B enterprises worldwide to transform authentic online conversations into
          durable organic acquisition channels.
        </p>
        <p>
          Rather than relying on rising paid-ad costs, our team combines deep Reddit community
          fluency, high-intent Quora positioning, policy-compliant Wikipedia strategy, and technical
          SEO so your brand wins trust where modern buyers actually research.
        </p>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-gutter-md border-y border-light-outline py-gutter-md">
          <div>
            <div className="font-headline text-headline-sm text-midnight-navy tabular-nums">500+</div>
            <div className="font-body text-body-sm text-muted-ink">Brands Scaled</div>
          </div>
          <div>
            <div className="font-headline text-headline-sm text-midnight-navy tabular-nums">98%</div>
            <div className="font-body text-body-sm text-muted-ink">Client Retention</div>
          </div>
          <div>
            <div className="font-headline text-headline-sm text-midnight-navy tabular-nums">10x</div>
            <div className="font-body text-body-sm text-muted-ink">Average ROI</div>
          </div>
          <div>
            <div className="font-headline text-headline-sm text-midnight-navy tabular-nums">+240%</div>
            <div className="font-body text-body-sm text-muted-ink">Traffic Lift</div>
          </div>
        </div>
        <div className="flex justify-end gap-gutter-sm pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-light-outline-strong bg-pure-white text-midnight-navy px-gutter-md py-2 font-label text-label-md hover:border-midnight-navy transition-colors cursor-pointer"
          >
            Close
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onBookCall();
            }}
            className="rounded-full bg-cobalt-blue text-pure-white px-gutter-lg py-2 font-label text-label-md hover:bg-midnight-navy transition-colors cursor-pointer"
          >
            Book a Free Strategy Call
          </button>
        </div>
      </div>
    </ModalShell>
  );
};

interface LegalModalProps {
  doc: 'privacy' | 'terms';
  onClose: () => void;
}

export const LegalModal: React.FC<LegalModalProps> = ({ doc, onClose }) => {
  const isPrivacy = doc === 'privacy';
  return (
    <ModalShell
      eyebrow="ISPIER TECH PVT LTD"
      title={isPrivacy ? 'Privacy Policy' : 'Terms of Service'}
      onClose={onClose}
    >
      <div className="space-y-gutter-md font-body text-body-sm text-charcoal">
        <p className="text-muted-ink">Effective Date: January 1, 2026 · Bengaluru, India</p>
        {isPrivacy ? (
          <>
            <p>
              Ispier Tech Pvt Ltd respects your privacy. Information submitted through our strategy
              call scheduling forms (name, work email, website URL, and campaign goals) is used
              solely to prepare your growth consultation and deliver requested services.
            </p>
            <p>
              We never sell or rent client contact details to third parties. For data inquiries or
              removal requests, contact hello@ispier.com.
            </p>
          </>
        ) : (
          <>
            <p>
              All Reddit marketing, Quora authority, Wikipedia strategy, and SEO engagements
              conducted by Ispier Tech Pvt Ltd adhere strictly to platform community guidelines,
              editorial notability standards, and white-hat search practices.
            </p>
            <p>
              Retainer scope, monthly deliverables, and reporting schedules are governed by the
              selected Starter, Growth, or Enterprise service agreement.
            </p>
          </>
        )}
        <div className="flex justify-end pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-full bg-cobalt-blue text-pure-white px-gutter-lg py-2 font-label text-label-md hover:bg-midnight-navy transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </ModalShell>
  );
};
