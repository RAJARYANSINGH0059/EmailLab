// Generates data/startups.json from a compact, hand-reviewed table.
// Every fact below was read from the two sources in SOURCES on 2026-12-06.
// Nothing here is scraped from LinkedIn or any proprietary database.
// Run: node scripts/build-data.mjs
import { writeFileSync } from 'node:fs';

const ACCESSED = '2026-12-06';

const SOURCES = {
  google: {
    id: 'google-gfs-2026',
    title: 'Announcing the 2026 cohort of Google for Startups Accelerator: India',
    publisher: 'Google India Blog (official)',
    url: 'https://blog.google/intl/en-in/announcing-the-2026-cohort-of-google-for-startups-accelerator-india/',
    published: '2026-07-08',
    accessed: ACCESSED,
    kind: 'primary-program-announcement',
  },
  inc42: {
    id: 'inc42-gfs-2026',
    title: "Meet The 20 Startups Selected For Google's India Startup Accelerator 2026",
    publisher: 'Inc42 (secondary, trade press)',
    url: 'https://inc42.com/buzz/meet-the-20-startups-selected-for-googles-india-startup-accelerator-2026/',
    published: '2026-07-09',
    accessed: ACCESSED,
    kind: 'secondary-press',
  },
  surge_inc42: {
    id: 'inc42-surge12-2026',
    title: "Meet The Startups From Peak XV's 'Surge 12'",
    publisher: 'Inc42 (secondary, trade press)',
    url: 'https://inc42.com/buzz/meet-the-startups-from-peak-xvs-surge-12/',
    published: '2026-09-29',
    accessed: ACCESSED,
    kind: 'secondary-press',
  },
  surge_ys: {
    id: 'yourstory-surge12-2026',
    title: 'Peak XV selects 18 startups for 12th Surge cohort, doubles down on AI and deep tech',
    publisher: 'YourStory (secondary, trade press)',
    url: 'https://yourstory.com/2026/09/peak-xv-selects-18-startups-12th-surge-cohort-doubles-down-ai-deep-tech',
    published: '2026-09-29',
    accessed: ACCESSED,
    kind: 'secondary-press',
  },
  peakxv_kello: {
    id: 'peakxv-kello-page',
    title: 'Kello: Peak XV portfolio page',
    publisher: 'Peak XV Partners (investor, official)',
    url: 'https://www.peakxv.com/companies/kello-ai',
    published: null,
    accessed: ACCESSED,
    kind: 'investor-portfolio-page',
  },
  august_site: {
    id: 'august-site-about',
    title: 'About August (company site)',
    publisher: 'August AI (company, self-published)',
    url: 'https://meetaugust.ai/about',
    published: null,
    accessed: ACCESSED,
    kind: 'company-site',
  },
};

// f(name) -> founder as listed by Inc42. Role is NOT stated by the source, so we say so.
const f = (src) => (name) => ({
  name,
  role: 'Founder (title not stated in source)',
  source_id: SOURCES[src].id,
  background: null, // no verified bios: we do not invent any
});

const sig = (text, src) => ({ text, source_id: SOURCES[src].id });

const companies = [
  {
    id: 'craftifai', name: 'CraftifAI', website: 'https://craftifai.com/',
    sectors: ['ai-ml', 'iot-embedded', 'dev-tools', 'deep-tech'],
    keywords: ['embedded', 'firmware', 'edge ai', 'iot', 'fpga', 'robotics', 'automotive', 'industrial', 'agentic'],
    hq: 'Bengaluru', hq_source: 'inc42', india_presence: 'hq', founded: 2024,
    description: 'Agentic AI platform that automates embedded software development, firmware generation and AI deployment for edge, IoT, robotics, automotive and industrial devices.',
    signals: [
      sig('Selected for Google for Startups Accelerator: India 2026 (cohort of 20 from ~2,500 applications).', 'google'),
      sig('Raised $3 Mn from investors including Ankur Capital, IvyCap Ventures, Capital A and Antler (per Inc42).', 'inc42'),
    ],
    founders: ['Pratik Sharda', 'Yashwant Dagar'],
    sources: ['google', 'inc42'],
  },
  {
    id: 'h2loop', name: 'H2Loop AI', website: 'https://www.h2loop.ai/',
    sectors: ['ai-ml', 'dev-tools', 'iot-embedded', 'deep-tech'],
    keywords: ['embedded', 'system software', 'coding models', 'debugging', 'semiconductors', 'robotics', 'automotive', 'telecom', 'aerospace', 'defence'],
    hq: 'Bengaluru', hq_source: 'inc42', india_presence: 'hq', founded: 2024,
    description: 'Domain-specific AI models and coding tools that automate embedded and system software development for hardware systems.',
    signals: [
      sig('Selected for Google for Startups Accelerator: India 2026.', 'google'),
      sig('Backed by Speciale Invest and 3one4 Capital (per Inc42).', 'inc42'),
    ],
    founders: ['Sairanjan Mishra', 'Pulkit Agrawal'],
    sources: ['google', 'inc42'],
  },
  {
    id: 'dodo-payments', name: 'Dodo Payments', website: 'https://dodopayments.com/',
    sectors: ['fintech', 'b2b-saas', 'dev-tools'],
    keywords: ['payments', 'merchant of record', 'billing', 'subscriptions', 'tax compliance', 'fraud', 'cross-border', 'saas', 'api'],
    hq: 'Bengaluru', hq_source: 'inc42', india_presence: 'hq', founded: 2024,
    description: 'Merchant-of-record platform for SaaS, AI and digital businesses: global payments, billing, subscriptions, tax compliance and fraud management across 150+ countries.',
    signals: [
      sig('Selected for Google for Startups Accelerator: India 2026.', 'google'),
      sig('Backed by Antler, 100Unicorns and Venture Catalysts (per Inc42).', 'inc42'),
    ],
    founders: ['Rishabh Goel', 'Ayush Agarwal'],
    sources: ['google', 'inc42'],
  },
  {
    id: 'tartanhq', name: 'TartanHQ', website: 'https://www.tartanhq.com/',
    sectors: ['b2b-saas', 'fintech', 'dev-tools', 'ai-ml'],
    keywords: ['api', 'integration', 'hrms', 'payroll', 'income verification', 'identity verification', 'onboarding', 'compliance', 'workflow automation'],
    hq: 'Delhi NCR', hq_source: 'inc42', india_presence: 'hq', founded: 2021,
    description: 'AI-native unified API platform connecting enterprises to 80+ HRMS/payroll systems; real-time data sync, employment and income verification, identity verification.',
    signals: [sig('Selected for Google for Startups Accelerator: India 2026.', 'google')],
    founders: ['Pramey Jain', 'Meet Semlani'],
    sources: ['google', 'inc42'],
  },
  {
    id: 'onfinanceai', name: 'OnFinanceAI', website: 'https://www.onfinance.ai/',
    sectors: ['fintech', 'ai-ml', 'b2b-saas'],
    keywords: ['agents', 'compliance', 'risk', 'audit', 'regulatory', 'banks', 'insurers', 'llm', 'research'],
    hq: 'Bengaluru', hq_source: 'inc42', india_presence: 'hq', founded: 2023,
    hq_note: 'Inc42 text reads "Bengalur"; treated as Bengaluru.',
    description: 'Agentic AI platforms (NeoGPT) automating compliance, risk, audit, research and regulatory workflows for banks, insurers and asset managers.',
    signals: [
      sig('Selected for Google for Startups Accelerator: India 2026.', 'google'),
      sig('Raised over $5 Mn from investors including Peak XV Partners and Silverneedle Ventures (per Inc42).', 'inc42'),
    ],
    founders: ['Anuj Srivastava', 'Priyesh Srivastava'],
    sources: ['google', 'inc42'],
  },
  {
    id: 'binocs', name: 'Binocs', website: 'https://binocs.co/',
    sectors: ['fintech', 'ai-ml', 'b2b-saas'],
    keywords: ['due diligence', 'financial analysis', 'deal sourcing', 'portfolio monitoring', 'investment research', 'agentic'],
    hq: 'Bengaluru', hq_source: 'inc42', india_presence: 'hq', founded: 2022,
    description: 'Agentic AI platform automating commercial due diligence, financial analysis, deal sourcing, portfolio monitoring and investment research for enterprises.',
    signals: [
      sig('Selected for Google for Startups Accelerator: India 2026.', 'google'),
      sig('Cap table includes BEENEXT, Arkam Ventures, Accel, Blume Ventures and Better Capital (per Inc42).', 'inc42'),
    ],
    founders: ['Tonmoy Shingal', 'Pankaj Garg'],
    sources: ['google', 'inc42'],
  },
  {
    id: 'pipeshift', name: 'Pipeshift', website: 'https://pipeshift.com/',
    sectors: ['ai-ml', 'dev-tools', 'infra-cloud'],
    keywords: ['inference', 'open-source models', 'llm', 'deployment', 'orchestration', 'low latency', 'agents', 'mlops'],
    hq: 'San Francisco and Bengaluru', hq_source: 'inc42', india_presence: 'office', founded: 2024,
    description: 'AI infrastructure platform for deploying, orchestrating and scaling open-source AI models with low-latency inference across cloud and on-premise environments.',
    signals: [
      sig('Selected for Google for Startups Accelerator: India 2026.', 'google'),
      sig('Part of Y Combinator Summer 2024 (per Inc42).', 'inc42'),
    ],
    founders: ['Arko Chattopadhyay', 'Enrique Ferrao', 'Pranav Reddy'],
    sources: ['google', 'inc42'],
  },
  {
    id: 'potpieai', name: 'PotpieAI', website: 'https://potpie.ai/',
    sectors: ['ai-ml', 'dev-tools'],
    keywords: ['knowledge graph', 'codebase', 'agents', 'debugging', 'logs', 'apis', 'context'],
    hq: 'San Francisco', hq_source: 'inc42', india_presence: 'unknown', founded: 2023,
    description: 'AI context layer that builds a knowledge graph of codebases, docs, tickets, logs and APIs so agents can reason about complex software systems.',
    signals: [sig('Selected for Google for Startups Accelerator: India 2026.', 'google')],
    founders: ['Aditi Kothari', 'Dhiren Mathur'],
    sources: ['google', 'inc42'],
  },
  {
    id: 'proxgy', name: 'Proxgy', website: 'https://www.proxgy.com/',
    sectors: ['iot-embedded', 'deep-tech', 'ai-ml', 'b2b-saas'],
    keywords: ['iot', 'wearables', 'smart hat', 'industrial', 'safety', 'frontline workers', 'saas', 'agentic workflows'],
    hq: 'Delhi NCR', hq_source: 'inc42', india_presence: 'hq', founded: 2020,
    description: 'AI and IoT-powered smart wearables and industrial solutions (SmartHat, Sleefe, Lockator, AudioPod) improving safety, connectivity and productivity of frontline workers.',
    signals: [
      sig('Described by Google as a Series-A deep-tech startup merging IoT, SaaS and AI.', 'google'),
      sig('Raised more than $7.7 Mn from investors including Nikhil Kamath and LetsVenture (per Inc42).', 'inc42'),
    ],
    founders: ['Pulkit Ahuja', 'Harish Verma'],
    sources: ['google', 'inc42'],
  },
  {
    id: 'aurassure', name: 'Aurassure', website: 'https://aurassure.com/',
    sectors: ['iot-embedded', 'ai-ml', 'climate'],
    keywords: ['iot', 'sensors', 'air quality', 'hyperlocal', 'analytics', 'environmental monitoring', 'modular sensors'],
    hq: 'Bhubaneswar', hq_source: 'inc42', india_presence: 'hq', founded: 2022,
    description: 'AI platform with modular IoT sensors delivering hyperlocal, real-time climate data such as air quality and water levels.',
    signals: [
      sig('Selected for Google for Startups Accelerator: India 2026.', 'google'),
      sig('Backed by Rainmatter and Unicorn India Ventures (per Inc42).', 'inc42'),
    ],
    founders: ['Akanksha Priyadarshini', 'Vamsi Krishna', 'Raviteja Cherukuri', 'Omprakash Patra'],
    sources: ['google', 'inc42'],
  },
  {
    id: 'jidoka', name: 'Jidoka', website: 'https://www.jidoka-tech.ai/',
    sectors: ['ai-ml', 'deep-tech', 'computer-vision'],
    keywords: ['computer vision', 'inspection', 'defect detection', 'manufacturing', 'process optimisation', 'industrial ai'],
    hq: 'Chennai', hq_source: 'inc42', india_presence: 'hq', founded: 2018,
    description: 'Computer-vision and industrial AI for automated visual quality inspection, defect detection and process guidance in manufacturing and logistics.',
    signals: [sig('Selected for Google for Startups Accelerator: India 2026.', 'google')],
    founders: ['Sekar Udayamurthy', 'Krishna Iyengar', 'Vinodh Venkatesan'],
    sources: ['google', 'inc42'],
  },
  {
    id: 'zeron', name: 'Zeron', website: 'https://zeron.one/',
    sectors: ['cybersecurity', 'ai-ml', 'b2b-saas'],
    keywords: ['security', 'attack surface', 'cyber risk', 'compliance', 'third-party risk', 'remediation', 'agents'],
    hq: 'Mumbai', hq_source: 'inc42', india_presence: 'hq', founded: 2020,
    description: 'Platform to quantify, prioritise and manage cyber risk; AI security agents detect, prioritise and fix risks across code, cloud and vendors.',
    signals: [
      sig('Selected for Google for Startups Accelerator: India 2026.', 'google'),
      sig('Backed by 100X.VC, Varanium Capital and Raise Financial Services (per Inc42).', 'inc42'),
    ],
    founders: ['Sanket Sarkar', 'Snehanjan Chatterjee', 'Swarnali Singha', 'Santosh Jha'],
    sources: ['google', 'inc42'],
  },
  {
    id: 'superbryn', name: 'SuperBryn', website: 'https://superbryn.com/',
    sectors: ['ai-ml', 'dev-tools', 'voice-ai'],
    keywords: ['voice ai', 'evaluation', 'observability', 'speech', 'accent recognition', 'reliability', 'agents', 'testing'],
    hq: 'Bengaluru', hq_source: 'inc42', india_presence: 'hq', founded: 2025,
    description: 'Reliability infrastructure for enterprise voice AI agents: evaluation, monitoring and continuous improvement, including accent and noisy-environment testing.',
    signals: [sig('Selected for Google for Startups Accelerator: India 2026.', 'google')],
    founders: ['Nikkitha Shanker', 'Neethu Mariam Joy'],
    sources: ['google', 'inc42'],
  },
  {
    id: 'createos-nodeops', name: 'CreateOS by NodeOps', website: 'https://nodeops.network/',
    sectors: ['dev-tools', 'infra-cloud', 'ai-ml'],
    keywords: ['deployment', 'orchestration', 'decentralised cloud', 'ai workloads', 'blockchain nodes', 'developer platform'],
    hq: 'Bengaluru', hq_source: 'inc42', india_presence: 'hq', founded: 2023,
    description: 'Decentralised cloud platform (CreateOS) to deploy, manage and monetise blockchain nodes, AI workloads and decentralised apps with one-click orchestration.',
    signals: [
      sig('Selected for Google for Startups Accelerator: India 2026.', 'google'),
      sig('Raised $5 Mn from investors including L1D and Blockchain Founders Fund (per Inc42).', 'inc42'),
    ],
    founders: ['Naman Kabra', 'Pratik Balar'],
    sources: ['google', 'inc42'],
  },
  {
    id: 'adalat-ai', name: 'Adalat AI', website: 'https://www.adalat.ai/',
    sectors: ['ai-ml', 'legal-tech', 'b2b-saas'],
    keywords: ['speech transcription', 'courtroom', 'workflow automation', 'case backlog', 'justice', 'nlp'],
    hq: 'Delhi NCR', hq_source: 'inc42', india_presence: 'hq', founded: 2023,
    description: 'Legal-tech startup automating clerical court tasks (speech transcription, courtroom dictation, workflow automation) to speed up case resolution in India.',
    signals: [
      sig('Selected for Google for Startups Accelerator: India 2026.', 'google'),
      sig('Incubated at MIT (per Inc42).', 'inc42'),
    ],
    founders: ['Utkarsh Saxena', 'Arghya Bhattacharya'],
    sources: ['google', 'inc42'],
  },
];

// ---- Peak XV Surge 12 (Sep 2026): every listed company with an India HQ. No interest-based filtering. ----
const SURGE = 'Selected for Peak XV Surge 12 (cohort announced 29 Sep 2026).';
const surgeCo = (o) => ({
  website: null, hq_source: 'surge_inc42', india_presence: 'hq', fsrc: 'surge_inc42',
  hq_note: 'Website is not stated in the sources, so none is stored.',
  signals: [sig(SURGE, 'surge_inc42'), ...(o.funding ? [sig(`Raised ${o.funding} in total funding (per Inc42).`, 'surge_inc42')] : [])],
  ...o,
  sources: [...(o.ys === false ? ['surge_inc42'] : ['surge_inc42', 'surge_ys']), ...(o.extra || [])],
  hq_note: o.website ? null : 'Website is not stated in the sources, so none is stored.',
});
const surgeCompanies = [
  surgeCo({ id: 'kello', name: 'Kello', sectors: ['ai-ml', 'b2b-saas'], keywords: ['recruiting', 'agents', 'talent', 'candidate fit', 'hiring'], hq: 'Bengaluru', founded: 2025, website: 'https://kello.ai/', extra: ['peakxv_kello'],
    description: 'AI-agent recruiting platform that researches talent pools and explains candidate fit.', founders: ['Mona Gandhi', 'Subramanya Jingade'] }),
  surgeCo({ id: 'tribe-money', name: 'Tribe Money', sectors: ['fintech', 'ai-ml'], keywords: ['personal finance', 'expenses', 'investments', 'loans', 'aggregation'], hq: 'Delhi NCR', founded: 2025, funding: '$1 Mn', ys: false,
    description: 'AI personal finance companion that aggregates income, expenses, investments and loans.', founders: ['Aditya Varma', 'Himanshu Arora', 'Nikhil Shanker'] }),
  surgeCo({ id: 'ulook', name: 'ULOOK', sectors: ['deep-tech', 'iot-embedded', 'ai-ml'], keywords: ['satellite', 'rf sensing', 'radio signals', 'spectrum', 'swarm', 'signal processing'], hq: 'Bengaluru', founded: 2024, funding: '$2.3 Mn',
    description: 'Autonomous satellite swarms that use RF sensing and AI to detect and track radio signals.', founders: ['Siddhesh Naik', 'Adheesh Boratkar'] }),
  surgeCo({ id: 'riffle', name: 'Riffle', sectors: ['ai-ml', 'consumer'], keywords: ['music', 'browser', 'collaboration', 'ai co-producer', 'audio'], hq: 'Bengaluru', founded: 2025,
    description: 'Browser-based collaborative music studio with an AI co-producer.', founders: ['Akshay Deokuliar', 'Anurag Choudhary'] }),
  surgeCo({ id: 'august-ai', name: 'August AI', sectors: ['ai-ml', 'health'], keywords: ['health', 'symptoms', 'medical reports', 'prescriptions', 'primary care'], hq: 'Bengaluru', founded: 2022, funding: '$3 Mn', website: 'https://meetaugust.ai/', extra: ['august_site'],
    description: 'AI health companion that helps users understand symptoms, medical reports and prescriptions.', founders: ['Anuruddh Mishra'] }),
  surgeCo({ id: 'hoola-health', name: 'Hoola Health', sectors: ['health'], keywords: ['paediatric', 'pediatric', 'child health', 'care services'], hq: 'Bengaluru', founded: 2024, funding: '$5 Mn',
    description: 'Paediatric care services (formerly BabyMD), with plans to expand into paediatric dentistry.', founders: ['Deeksha Senguttuvan'] }),
  surgeCo({ id: 'wingit', name: 'Wingit', sectors: ['consumer'], keywords: ['beauty', 'concierge', 'consumer', 'advisors'], hq: 'Gurugram', founded: 2026, funding: '$7 Mn',
    description: 'At-home beauty concierge where advisors help consumers try products before buying.', founders: ['Nikunj Kothari', 'Saksham Khandelwal'] }),
];
companies.push(...surgeCompanies);

// Sourced but deliberately left out of the matching pool (documented, not hidden).
const excluded = [
  { name: 'Aikenist', reason: 'Healthcare/radiology AI: outside the stated interest areas.' },
  { name: 'Ayna', reason: 'Fashion/e-commerce imagery: outside the stated interest areas.' },
  { name: 'FlexifyMe', reason: 'Chronic-pain digital health: outside the stated interest areas.' },
  { name: 'Fitsol', reason: 'Carbon/ESG tooling: adjacent at best; low relevance to embedded/AI/fintech focus.' },
  { name: 'Soundverse AI', reason: 'Music GenAI; Inc42 lists HQ as New York.' },
  // Peak XV Surge 12: India-HQ filter only (Inc42 lists the HQ city for each).
  ...[['Alma', 'San Francisco'], ['Ditto', 'Berkeley'], ['GameStock', 'New York'], ['hiloop', 'San Francisco'], ['Kindling', 'Sydney'], ['Puralink', 'Sydney'], ['Reinforce Labs', 'Palo Alto'], ['Rosella', 'Sydney']]
    .map(([name, city]) => ({ name, reason: `Surge 12; Inc42 lists HQ as ${city}, outside India.` })),
  // Reviewed but not added, because a required field is missing from the sources.
  ...['K-Dense', 'Dodge.ai', 'Persistence Labs', 'Zingroll', 'LevelPlane'].map((name) => ({ name, reason: 'Accel Atoms AI cohort 2026 (YourStory): HQ not stated, so India base cannot be verified.' })),
  ...['Resollect', 'Hexo Labs', 'Kenko AI', 'Naptick', 'Aspera Industries', 'MEINE Electric'].map((name) => ({ name, reason: 'Antler India cohort (YourStory, 28 Jul 2026): no founders or HQ named in the source.' })),
];

const records = companies.map((c) => ({
  id: c.id,
  name: c.name,
  website: c.website,
  sectors: c.sectors,
  keywords: c.keywords, // derived from the sourced description; used only for matching
  location: { hq: c.hq, source_id: SOURCES[c.hq_source].id, india_presence: c.india_presence, note: c.hq_note || null },
  founded: c.founded,
  description: c.description,
  signals: c.signals,
  founders: c.founders.map(f(c.fsrc || 'inc42')),
  contacts: [
    {
      status: 'unavailable',
      address: null,
      note: 'No published email found in the sources used. Company sites could not be fetched in the build session, so none was verified. No address has been guessed or stored.',
    },
  ],
  sources: c.sources.map((s) => SOURCES[s]),
  confidence: {
    company: new Set(c.sources.map((x) => SOURCES[x].publisher)).size >= 2 ? 'high' : 'medium', // 2+ independent publishers = high
    founders: 'medium', // single secondary source for names (Inc42); titles not stated
    contact: 'none',
  },
}));

const out = {
  meta: {
    name: 'FounderSignal India startup sample',
    generated_by: 'scripts/build-data.mjs',
    accessed: ACCESSED,
    selection_note:
      'Pool = two public programme announcements. (1) Google for Startups Accelerator: India 2026 (20 startups; official announcement), filtered by the demo profile\'s AI/ML, dev-tools, fintech, deep-tech and IoT interests: 15 retained, 5 excluded. (2) Peak XV Surge 12 (15 listed by Inc42): all 7 with an India HQ retained, unfiltered by interest. Two further cohorts (Accel Atoms, Antler India) were reviewed and not added because required fields are missing from their sources.',
    counts: {
      sourced: records.length + excluded.length,
      retained: records.length,
      excluded: excluded.length,
      founders: records.reduce((n, r) => n + r.founders.length, 0),
      published_emails: 0,
    },
    limitations: [
      'Two-programme sample (Google India accelerator, Peak XV Surge 12): biased toward selected, funded startups.',
      'The Google cohort was filtered by the demo profile\'s interests; the Surge additions were not. Retention rules therefore differ by source.',
      'Surge articles give no websites. Two were later found on a sourced page (Kello via Peak XV, August via its own site); the other five have none, so Email Lab has no domain for them.',
      'Founder titles and bios are not in the sources, so none are stored.',
      'No founder email is published in the sources used; all contacts are marked unavailable.',
    ],
  },
  sources: Object.values(SOURCES),
  startups: records,
  excluded,
};

writeFileSync(new URL('../data/startups.json', import.meta.url), JSON.stringify(out, null, 2));
console.log('wrote', records.length, 'startups,', out.meta.counts.founders, 'founders');
