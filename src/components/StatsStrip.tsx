import React from 'react';
import {
  TrendingUp,
  ShieldCheck,
  BarChart3,
  Award,
  MessageSquare,
  MessageCircleQuestion,
  Star,
  BadgeCheck,
} from 'lucide-react';

const STATS_ITEMS = [
  { value: '500+', label: 'Brands Scaled', Icon: TrendingUp },
  { value: '98%', label: 'Client Retention', Icon: ShieldCheck },
  { value: '10x', label: 'Average ROI', Icon: BarChart3 },
  { value: '10+', label: 'Years Expertise', Icon: Award },
  { value: '+240%', label: 'Reddit Traffic', Icon: MessageSquare },
  { value: '+180%', label: 'Quora Traffic', Icon: MessageCircleQuestion },
  { value: '+320%', label: 'Brand Trust', Icon: Star },
  { value: '9.4/10', label: 'Trust Score', Icon: BadgeCheck },
];

export const StatsStrip: React.FC = () => {
  const renderTrack = (prefix: string, isDuplicate = false) => (
    <div
      key={prefix}
      className="flex items-center gap-10 pr-10 shrink-0"
      aria-hidden={isDuplicate ? 'true' : undefined}
    >
      {STATS_ITEMS.map(({ value, label, Icon }) => (
        <div
          key={`${prefix}-${label}`}
          className="flex items-center gap-3 shrink-0"
        >
          <Icon
            className="w-5 h-5 text-[#93C5FD] shrink-0"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <div className="min-w-0">
            <div className="font-headline text-title-lg text-pure-white tabular-nums leading-tight">
              {value}
            </div>
            <div className="font-label text-label-md text-dark-on-surface-muted whitespace-nowrap">
              {label}
            </div>
          </div>
        </div>
      ))}
    </div>
  );

  return (
    <section
      aria-label="Key Performance Metrics"
      className="relative bg-[#04122B] text-pure-white border-b border-dark-outline py-gutter-lg overflow-hidden select-none"
    >
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 80% 50%, rgba(12, 59, 140, 0.45), transparent 60%)',
        }}
        aria-hidden="true"
      />
      <div className="relative z-10 flex w-max animate-marquee hover:[animation-play-state:paused]">
        {renderTrack('a', false)}
        {renderTrack('b', true)}
      </div>
    </section>
  );
};
