// Email Lab: evidence-first founder-email discovery.
// Design rule: a guess is a HYPOTHESIS to verify, never a fact. Nothing generated here is
// written into the dataset, and nothing generated here can reach status above `inferred_unverified`
// unless a human attaches a public source URL (see buildEvidenceContact).
import { validateContact } from './emailstatus.js';

// ---------- 1. names -> candidate patterns ----------
const SUFFIX = /^(jr|sr|ii|iii|iv|dr|mr|ms|mrs|prof)\.?$/i;
export function normaliseName(full) {
  const parts = String(full || '')
    .normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .replace(/[^A-Za-z\s.'-]/g, ' ').split(/\s+/).filter(Boolean)
    .filter((p) => !SUFFIX.test(p)).map((p) => p.replace(/[.'-]/g, '').toLowerCase()).filter(Boolean);
  if (!parts.length) return null;
  return { first: parts[0], last: parts.length > 1 ? parts[parts.length - 1] : null };
}

// Order is a heuristic (simple-before-complex), NOT a measured frequency. Calibrate against
// verifier results before trusting it; see the methodology doc.
const PATTERNS = [
  ['first', (f) => f.first], ['first.last', (f) => f.last && `${f.first}.${f.last}`],
  ['firstlast', (f) => f.last && `${f.first}${f.last}`], ['flast', (f) => f.last && `${f.first[0]}${f.last}`],
  ['firstl', (f) => f.last && `${f.first}${f.last[0]}`], ['first_last', (f) => f.last && `${f.first}_${f.last}`],
  ['last', (f) => f.last], ['f.last', (f) => f.last && `${f.first[0]}.${f.last}`],
];

const DOMAIN_RE = /^(?=.{4,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$/;
export function domainFromWebsite(url) {
  try { const h = new URL(url).hostname.toLowerCase().replace(/^www\./, ''); return DOMAIN_RE.test(h) ? h : null; } catch { return null; }
}
export const isValidDomain = (d) => DOMAIN_RE.test(String(d || '').toLowerCase());

/** Pattern inheritance: if someone at this domain published their own address, the company's naming convention
 *  is evidence for everyone else there. known = [{name, address}] from PUBLIC sources. Returns a pattern id or null. */
export function learnPattern(known, domain) {
  const votes = new Map();
  for (const k of known || []) {
    const n = normaliseName(k.name);
    const [local, dom] = String(k.address || '').toLowerCase().split('@');
    if (!n || !local || dom !== String(domain).toLowerCase()) continue;
    const hit = PATTERNS.find(([, fn]) => fn(n) === local);
    if (hit) votes.set(hit[0], (votes.get(hit[0]) || 0) + 1);
  }
  const top = [...votes.entries()].sort((a, b) => b[1] - a[1])[0];
  return top ? top[0] : null;
}

export function candidateAddresses(fullName, domain, limit = 5, hint = null) {
  const n = normaliseName(fullName);
  if (!n || !isValidDomain(domain)) return [];
  const seen = new Set();
  const out = [];
  const ordered = hint ? [...PATTERNS.filter(([p]) => p === hint), ...PATTERNS.filter(([p]) => p !== hint)] : PATTERNS;
  for (const [pattern, fn] of ordered) {
    const local = fn(n);
    if (!local || seen.has(local)) continue;
    seen.add(local);
    out.push({ address: `${local}@${domain}`, pattern, status: 'inferred_unverified', rank: out.length + 1, learned: pattern === hint });
    if (out.length >= limit) break;
  }
  return out;
}

// ---------- 2. DNS-over-HTTPS MX lookup (free, no key, sends only the domain name) ----------
export const DOH = [
  { name: 'Cloudflare', url: (d) => `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(d)}&type=MX` },
  { name: 'Google', url: (d) => `https://dns.google/resolve?name=${encodeURIComponent(d)}&type=MX` },
];
const PROVIDERS = [
  [/(^|\.)(google|googlemail)\.com\.?$/, 'Google Workspace / Gmail'],
  [/\.mail\.protection\.outlook\.com\.?$|(^|\.)outlook\.com\.?$/, 'Microsoft 365'],
  [/(^|\.)zoho\.(com|in|eu)\.?$/, 'Zoho Mail'],
  [/(^|\.)secureserver\.net\.?$/, 'GoDaddy'],
  [/(^|\.)mx\.cloudflare\.net\.?$/, 'Cloudflare Email Routing (forwarding)'],
  [/(^|\.)(protonmail\.ch|proton\.me)\.?$/, 'Proton Mail'],
];
export function classifyMX(records) {
  const mx = (records || []).map((r) => {
    const [pri, ...host] = String(r.data || '').trim().split(/\s+/);
    return { priority: Number(pri), host: host.join(' ').toLowerCase() };
  }).filter((r) => Number.isFinite(r.priority) && r.host).sort((a, b) => a.priority - b.priority);
  if (!mx.length) return { state: 'no_mx', mx, provider: null };
  if (mx.length === 1 && (mx[0].host === '.' || mx[0].host === '')) return { state: 'null_mx', mx, provider: null };
  const hit = PROVIDERS.find(([re]) => mx.some((m) => re.test(m.host)));
  return { state: 'has_mx', mx, provider: hit ? hit[1] : 'Other / self-hosted' };
}

export async function lookupMX(domain, fetchImpl = globalThis.fetch) {
  if (!isValidDomain(domain)) return { ok: false, error: 'Not a valid domain.' };
  const errors = [];
  for (const d of DOH) {
    try {
      const res = await fetchImpl(d.url(domain), { headers: { accept: 'application/dns-json' } });
      if (!res.ok) { errors.push(`${d.name}: HTTP ${res.status}`); continue; }
      const j = await res.json();
      if (j.Status === 3) return { ok: true, resolver: d.name, domain, ...classifyMX([]), state: 'no_domain' };
      if (j.Status !== 0) { errors.push(`${d.name}: DNS status ${j.Status}`); continue; }
      return { ok: true, resolver: d.name, domain, ...classifyMX((j.Answer || []).filter((a) => a.type === 15)) };
    } catch (e) { errors.push(`${d.name}: ${e.message || 'network error'}`); }
  }
  return { ok: false, error: errors.join('; ') || 'lookup failed' };
}

// ---------- 3. human-in-the-loop evidence upgrade ----------
// The only way an address becomes "published": a person pastes it WITH the public page it appears on.
const EMAIL_RE = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/;
export function buildEvidenceContact({ address, source_url, kind, today }) {
  const errs = [];
  if (!EMAIL_RE.test(String(address || '').trim())) errs.push('Not a valid email address.');
  let u = null;
  try { u = new URL(source_url); } catch { /* handled below */ }
  if (!u || u.protocol !== 'https:') errs.push('Source must be an https:// page where the address is published.');
  if (!['personal', 'generic'].includes(kind)) errs.push('Choose personal or generic.');
  if (errs.length) return { ok: false, errors: errs };
  const contact = {
    status: kind === 'personal' ? 'published_personal' : 'published_generic',
    address: address.trim().toLowerCase(), source_url, added_by: 'user', accessed: today || new Date().toISOString().slice(0, 10),
    note: 'Added by you with a public source. Re-check the page before use.',
  };
  const v = validateContact(contact);
  return v.length ? { ok: false, errors: v } : { ok: true, contact };
}

// ---------- 4. cost model: dollars per 1,000 founders ----------
// Prices copied from official pricing pages on the retrieval date. Rates marked ASSUMPTION are not measured.
export const PRICING = {
  retrieved: '2026-12-06',
  hunter: { source: 'https://hunter.io/pricing', starter_monthly_usd: 49, starter_credits: 2000, finder_credits_per_hit: 1, verify_credits: 0.5 },
  bouncer: { source: 'https://www.usebouncer.com/pricing', packs: [[1000, 8], [5000, 35], [10000, 60], [50000, 250], [100000, 400]] },
  zerobounce: { source: 'https://www.zerobounce.net/pricing', payg_min_credits: 2000, payg_min_usd: 39 },
  reacher: { source: 'https://github.com/reacherhq/check-if-email-exists', license: 'MIT (per repo README)', needs_port_25: true },
};
export const DEFAULT_ASSUMPTIONS = {
  founders: 1000,
  publishedRate: 0.1,        // ASSUMPTION: share of founders with a public, sourced address
  finderHitRate: 0.6,        // ASSUMPTION: share a paid finder returns
  candidatesPerFounder: 3,   // design choice: top-3 patterns verified
  catchAllRate: 0.25,        // ASSUMPTION: share of domains where verifiers return "unknown"
  patternCoverage: 0.7,      // ASSUMPTION: share of real addresses that fit one of the top-3 patterns
  selfHostUsdPerMonth: 6,    // ASSUMPTION: small VPS that allows outbound port 25; not verified
};
const cheapestPack = (packs, credits) => { const p = packs.find(([c]) => c >= credits); return p ? { credits: p[0], usd: p[1] } : null; };

export function costModel(over = {}) {
  const a = { ...DEFAULT_ASSUMPTIONS, ...over };
  const guessCredits = Math.ceil(a.founders * a.candidatesPerFounder);
  const confirmedGuess = Math.round(a.founders * (1 - a.catchAllRate) * a.patternCoverage);
  const published = Math.round(a.founders * a.publishedRate);
  const finderHits = Math.round(a.founders * a.finderHitRate);
  const hunterPlans = Math.ceil((finderHits * PRICING.hunter.finder_credits_per_hit) / PRICING.hunter.starter_credits);
  const bPack = cheapestPack(PRICING.bouncer.packs, guessCredits);
  const zb = PRICING.zerobounce;
  const zbUsd = Math.round(Math.max(zb.payg_min_usd, (zb.payg_min_usd / zb.payg_min_credits) * guessCredits) * 100) / 100;
  const row = (id, label, usd, reachable, notes) => ({ id, label, usd, perFounder: Math.round((usd / a.founders) * 1000) / 1000, reachable, usdPerReachable: reachable ? Math.round((usd / reachable) * 100) / 100 : null, notes });
  return {
    assumptions: a, pricing: PRICING,
    scenarios: [
      row('zero_key', 'Zero-key (this app): public sources + DNS check + human-added evidence', 0, published, 'Verified-by-source only. Guesses stay labelled inferred_unverified.'),
      row('selfhost', 'Self-hosted verifier (Reacher) on a port-25-capable host', a.selfHostUsdPerMonth, published + confirmedGuess, 'Software is free; cost is infra. Many clouds block port 25; large volume needs SMTP proxies. Catch-all domains return unknown.'),
      row('bouncer', 'Guess top-3 patterns + Bouncer verification', bPack ? bPack.usd : null, published + confirmedGuess, `Needs ${guessCredits} credits; smallest covering pack is ${bPack ? bPack.credits : 'n/a'} credits.`),
      row('zerobounce', 'Guess top-3 patterns + ZeroBounce pay-as-you-go', zbUsd, published + confirmedGuess, 'Linear extrapolation above the 2,000-credit minimum is my inference, not a listed price.'),
      row('hunter', 'Hunter finder (vendor-side database)', hunterPlans * PRICING.hunter.starter_monthly_usd, finderHits, `${finderHits} credits at 1 per hit; Starter plan, billed monthly. Vendor data provenance is theirs, not auditable here.`),
    ],
  };
}
