export interface ServiceItem {
  id: string;
  title: string;
  shortDescription: string;
  icon: string;
  kicker: string;
  summary: string;
  deliverables: string[];
  cadence: string;
  benchmark: string;
}

export interface PricingPlan {
  id: 'starter' | 'growth' | 'enterprise';
  name: string;
  price: string;
  period?: string;
  isPopular?: boolean;
  ctaLabel: string;
  features: string[];
}

export interface TestimonialItem {
  id: string;
  quote: string;
  name: string;
  role: string;
  avatarUrl: string;
}

export interface BlogArticle {
  id: string;
  category: string;
  readTime: string;
  publishedAt: string;
  title: string;
  excerpt: string;
  paragraphs: string[];
  keyTakeaway: string;
}

export interface PlanComparisonRow {
  feature: string;
  starter: string;
  growth: string;
  enterprise: string;
}

export const DESIGN_IMAGES = {
  heroConferenceRoom: '/images/hero-boardroom.jpg',
  mountainCtaDark:
    'https://images.unsplash.com/photo-1519681393784-d120267933ba?auto=format&fit=crop&w=1200&q=80',
  impactLaptopAnalytics:
    'https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=1200&q=80',
  buildingCtaDark:
    'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=1200&q=80',
};

export const HERO_STATS = [
  { value: '500+', label: 'Brands Scaled' },
  { value: '98%', label: 'Client Retention' },
  { value: '10x', label: 'Average ROI' },
  { value: '10+', label: 'Years Expertise' },
];

export const SERVICES: ServiceItem[] = [
  {
    id: 'reddit-marketing',
    title: 'Reddit Marketing',
    shortDescription: 'Grow your brand in active communities.',
    icon: 'forum',
    kicker: 'Community Acquisition',
    summary:
      'Authentic, moderator-safe participation in high-intent subreddits that turns organic discussions into qualified product discovery and referral traffic.',
    deliverables: [
      'Subreddit mapping & competitor sentiment audit',
      'Aged account positioning & karma-compliant engagement',
      'High-intent thread monitoring and value-first responses',
      'Weekly attribution and referral conversion reporting',
    ],
    cadence: 'Weekly sprint cadence with live thread tracking',
    benchmark: '3.1x average increase in organic brand search within 120 days',
  },
  {
    id: 'quora-marketing',
    title: 'Quora Marketing',
    shortDescription: 'Get high-quality leads from Quora.',
    icon: 'quiz',
    kicker: 'High-Intent Q&A',
    summary:
      'Capture buyers actively comparing solutions by publishing authoritative, search-indexed answers on high-ranking Quora threads.',
    deliverables: [
      'Keyword-aligned question discovery across Google SERPs',
      'Executive-grade long-form answers with native CTAs',
      'Upvote velocity and topic authority building',
      'Monthly lead quality & conversion tracking',
    ],
    cadence: '10 to 30+ strategic answers published monthly',
    benchmark: 'Up to 3x higher conversion rate than cold paid social ads',
  },
  {
    id: 'wikipedia-strategy',
    title: 'Wikipedia Strategy',
    shortDescription: 'Build authority and credibility.',
    icon: 'menu_book',
    kicker: 'Entity & Knowledge Graph',
    summary:
      'Policy-compliant Wikipedia notability assessment, citation architecture, and neutral-point-of-view drafting to establish lasting digital authority.',
    deliverables: [
      'Notability eligibility & independent press gap analysis',
      'Neutral-point-of-view (NPOV) research & citation dossier',
      'Draft submission & established editor review workflow',
      'Ongoing vandalism monitoring & citation hygiene',
    ],
    cadence: 'Milestone-driven editorial & compliance roadmap',
    benchmark: 'Strengthens Google Knowledge Panel trust and brand legitimacy',
  },
  {
    id: 'seo-services',
    title: 'SEO Services',
    shortDescription: 'Rank higher, grow organically.',
    icon: 'search',
    kicker: 'Search & Technical Authority',
    summary:
      'Compounding organic search growth combining technical site health, commercial-intent content clusters, and editorial digital PR backlinks.',
    deliverables: [
      'Comprehensive technical crawl & Core Web Vitals audit',
      'Bottom-of-funnel comparison & category landing pages',
      'White-hat editorial backlink acquisition',
      'Monthly keyword velocity & revenue attribution reports',
    ],
    cadence: 'Bi-weekly content & link sprints',
    benchmark: '+240% median organic traffic expansion across 6-month cohorts',
  },
  {
    id: 'social-media-marketing',
    title: 'Social Media Marketing',
    shortDescription: 'Engage your audience effectively.',
    icon: 'groups',
    kicker: 'Audience & Narrative',
    summary:
      'Cohesive LinkedIn, X, and community-driven editorial calendars designed for founder credibility and B2B pipeline influence.',
    deliverables: [
      'Platform positioning & editorial voice playbook',
      'Founder ghostwriting & visual carousel production',
      'Community comment engagement & creator collaborations',
      'Monthly reach, share-of-voice, and inbound DM metrics',
    ],
    cadence: 'Daily publishing with monthly creative retrospectives',
    benchmark: 'Consistent multi-touch executive visibility across target accounts',
  },
  {
    id: 'website-development',
    title: 'Website Development',
    shortDescription: 'Build powerful websites.',
    icon: 'code',
    kicker: 'Conversion Architecture',
    summary:
      'Fast, conversion-engineered web experiences built with clean semantic markup, crisp editorial typography, and friction-free lead capture.',
    deliverables: [
      'UX information architecture & conversion wireframes',
      'Responsive production build with sub-second load budgets',
      'Schema.org structured data & technical SEO foundations',
      'Analytics, CRM, and booking funnel integrations',
    ],
    cadence: '4–6 week design-to-launch delivery',
    benchmark: 'Built for >95 Lighthouse performance and measurable lift in demo requests',
  },
  {
    id: 'brand-promotion',
    title: 'Brand Promotion',
    shortDescription: 'Increase your brand presence.',
    icon: 'campaign',
    kicker: 'Digital PR & Reach',
    summary:
      'Targeted industry placements, founder features, and niche community sponsorships that build category recall among decision-makers.',
    deliverables: [
      'Tier-1 trade publication & niche newsletter outreach',
      'Product launch narrative & press kit preparation',
      'Category roundup & software directory positioning',
      'Share-of-voice & branded search volume tracking',
    ],
    cadence: 'Continuous campaign outreach & launch bursts',
    benchmark: 'Accelerates branded search demand and sales-cycle trust',
  },
  {
    id: 'digital-marketing',
    title: 'Digital Marketing',
    shortDescription: 'Drive measurable growth.',
    icon: 'trending_up',
    kicker: 'Full-Funnel Growth',
    summary:
      'Integrated acquisition programs uniting organic community trust, search capture, and retargeting efficiency under unified ROI reporting.',
    deliverables: [
      'Cross-channel funnel audit & attribution modeling',
      'Integrated organic + demand capture campaign roadmap',
      'Landing page experimentation & conversion rate optimization',
      'Executive monthly ROI & CAC payback reviews',
    ],
    cadence: 'Dedicated growth pod with weekly optimization check-ins',
    benchmark: '10x average client ROI across sustained multi-quarter retainers',
  },
];

export const PRICING_PLANS: PricingPlan[] = [
  {
    id: 'starter',
    name: 'Starter',
    price: '₹9,999',
    period: '/month',
    ctaLabel: 'Get Started',
    features: [
      'Reddit Marketing (2 subreddits)',
      'Quora Answers (10/month)',
      'Basic SEO Audit',
      'Monthly Report',
      'Email Support',
    ],
  },
  {
    id: 'growth',
    name: 'Growth',
    price: '₹24,999',
    period: '/month',
    isPopular: true,
    ctaLabel: 'Choose Growth',
    features: [
      'Reddit Marketing (5 subreddits)',
      'Quora Answers (30/month)',
      'Wikipedia Strategy',
      'On-Page SEO + Link Building',
      'Social Media (2 platforms)',
    ],
  },
  {
    id: 'enterprise',
    name: 'Enterprise',
    price: 'Custom Pricing',
    ctaLabel: 'Talk to Sales',
    features: [
      'Unlimited Campaigns',
      'Full Wikipedia Management',
      'Technical SEO + Authority',
      'Social Media (all platforms)',
      'Dedicated Account Manager',
    ],
  },
];

export const PLAN_COMPARISON: PlanComparisonRow[] = [
  {
    feature: 'Reddit Community Coverage',
    starter: '2 target subreddits',
    growth: '5 target subreddits',
    enterprise: 'Unlimited niche coverage',
  },
  {
    feature: 'Quora High-Intent Answers',
    starter: '10 answers / month',
    growth: '30 answers / month',
    enterprise: 'Custom volume & SERP defense',
  },
  {
    feature: 'Wikipedia Strategy',
    starter: 'Eligibility check only',
    growth: 'Notability & citation strategy',
    enterprise: 'Full drafting & ongoing management',
  },
  {
    feature: 'Search Engine Optimization',
    starter: 'Basic technical SEO audit',
    growth: 'On-page SEO + link building',
    enterprise: 'Full technical SEO + digital PR',
  },
  {
    feature: 'Social Media Management',
    starter: 'Add-on available',
    growth: '2 core platforms',
    enterprise: 'All priority channels',
  },
  {
    feature: 'Reporting & Support',
    starter: 'Monthly summary + email',
    growth: 'Bi-weekly dashboard + Slack',
    enterprise: 'Dedicated Account Manager + weekly',
  },
];

export const TESTIMONIALS: TestimonialItem[] = [
  {
    id: 'rahul-sharma',
    quote: '"Ispier\'s Reddit strategy tripled our organic traffic in 4 months."',
    name: 'Rahul Sharma',
    role: 'CEO, TechStartup India',
    avatarUrl:
      'https://lh3.googleusercontent.com/aida/ALJJyrAEK56HkPUu1l4QRNBXLaH2XzxvUnoGaFoW7D5QczSr0_r2OZOECnrwGi0yQ4XVYoMyf1pjma_i6k3S79L2eo2StZSw5qoFcF3PcP4Qy-rMRnTmpEHXtmMjYcnlUOzkadOxHegvGETlGbi18XKToSLxL4hxE1EQ75Aj_2xyUOGPkV4YgT_55Gv_mqVWxpNaisdjFtKBW7L0dM016r63ZYc-J5GJnFCaky6rrW0O2sixJg',
  },
  {
    id: 'priya-menon',
    quote: '"Their Quora answers brought us leads with conversion rates 3x higher than our paid ads."',
    name: 'Priya Menon',
    role: 'Marketing Head, E-Commerce Brand',
    avatarUrl:
      'https://lh3.googleusercontent.com/aida/ALJJyrDkpHuX6b0tkUNH3ysB1rUjPQmcGDWVbZPCZgoiYIhUYUYYkfzZT8kE8HbWIciwbLTUoxS9yFuVNk5kbHy7KLjwdM3_cjPiRkRs_2BCFPZekM16e81Ung4xB2uD3WFYLJ0M-gf3TdCHuxhSvPuPMKTCEu-gU3QGVGOOsqdOkm3OWbiLUPXMg5G2qwbxPxihoJIW4-39H58fLEu0A-nrNXOgFsFnxoQrAoYwe1XrPGgiCE_DYpOVqg',
  },
  {
    id: 'arjun-patel',
    quote: '"The Wikipedia strategy gave our brand the credibility boost we needed."',
    name: 'Arjun Patel',
    role: 'Founder, SaaS Platform',
    avatarUrl:
      'https://lh3.googleusercontent.com/aida/ALJJyrAwCbbkLhT96r4hqJItVLg3usSPCU9RltpPzWOPZ-qwEIjGOGc_Zh3MqyJpFvBK3vooWRXYno3C3bGBIDs4_Tyg4d1v9mSBGbSpNHioLI439AcV8FYOBpwoI1te2stmk7PhzwjqAGu9CmtMGSb6zkjkaG19I6sC8uZfjeP2m6UCdcIkcdaOFGuuNdlgrmCJOu9n2_FCj9D5mXmdF1e-AWr2w27V7mnQcie36lF2PPMPTQ1i_XdQ',
  },
];

export const BLOG_ARTICLES: BlogArticle[] = [
  {
    id: 'reddit-organic-playbook',
    category: 'Reddit Marketing',
    readTime: '5 min read',
    publishedAt: 'November 2026',
    title: 'How High-Intent Subreddit Threads Outperform Paid Search for B2B SaaS',
    excerpt:
      'Why modern buyers append "reddit" to software queries—and how to participate authentically without triggering moderator bans.',
    paragraphs: [
      'Search behavior has shifted decisively toward peer validation. Buyers evaluating SaaS tools, developer infrastructure, and consumer products routinely append "reddit" to comparison queries because they distrust affiliate listicles.',
      'Winning on Reddit requires treating each subreddit as an editorial community rather than an ad network. Instead of dropping promotional links, Ispier builds detailed technical breakdowns, transparent comparison notes, and genuine troubleshooting replies.',
      'Over a 90-to-120 day horizon, those threads rank directly on page one of Google while continuously feeding high-trust referral traffic back to your product.',
    ],
    keyTakeaway: 'Value-first participation in 3–5 core subreddits compounds in both community trust and Google SERP visibility.',
  },
  {
    id: 'quora-conversion-funnels',
    category: 'Quora Authority',
    readTime: '4 min read',
    publishedAt: 'October 2026',
    title: 'Structuring Quora Answers That Rank on Google and Convert 3x Better Than Ads',
    excerpt:
      'Selecting bottom-of-funnel questions already pulling search volume and crafting evidence-backed answers that drive demo bookings.',
    paragraphs: [
      'Most brands abandon Quora after publishing generic company pitches that earn zero views. The real leverage lies in auditing which Quora URLs already hold top-five Google positions for your commercial keywords.',
      'By answering those exact questions with structured frameworks, concrete benchmarks, and clear next-step resources, your brand captures buyers at the exact moment they are shortlisting vendors.',
      'Across our B2B and e-commerce clients, leads originating from high-intent Q&A threads consistently convert up to 3x higher than cold social clicks.',
    ],
    keyTakeaway: 'Target Quora threads that already rank on Google before writing a single word.',
  },
  {
    id: 'wikipedia-notability-guide',
    category: 'Wikipedia Strategy',
    readTime: '6 min read',
    publishedAt: 'September 2026',
    title: 'Navigating Wikipedia Notability Standards Without Risking Article Deletion',
    excerpt:
      'A practical guide to secondary press citations, neutral tone compliance, and Knowledge Graph verification for growing companies.',
    paragraphs: [
      'A well-sourced Wikipedia presence anchors brand credibility for enterprise procurement teams, journalists, and AI search engines. However, promotional drafts submitted without rigorous independent sourcing are rejected rapidly.',
      'Ispier begins every Wikipedia engagement with a strict notability and secondary-coverage audit—mapping national press, trade journals, and peer-reviewed mentions before drafting in strict neutral point of view.',
      'The result is durable, policy-compliant entity authority that reinforces every downstream SEO and PR initiative.',
    ],
    keyTakeaway: 'Independent secondary coverage must precede drafting; neutral tone and verifiable citations protect long-term stability.',
  },
];
