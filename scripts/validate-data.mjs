// Audits data/startups.json. Exits 1 if any record violates the provenance rules.
import { readFileSync } from 'node:fs';
import { validateContact } from '../src/emailstatus.js';

const d = JSON.parse(readFileSync(new URL('../data/startups.json', import.meta.url), 'utf8'));
const srcIds = new Set(d.sources.map((s) => s.id));
const errs = [];
const need = (cond, msg) => { if (!cond) errs.push(msg); };

for (const s of d.startups) {
  const p = (m) => `${s.name}: ${m}`;
  need(s.name && (s.website === null || s.website?.startsWith('https://')), p('name/website'));
  need(s.description?.length > 30, p('description'));
  need(s.sectors?.length, p('sectors'));
  need(s.sources?.length >= 1, p('no sources'));
  for (const so of s.sources || []) { need(srcIds.has(so.id), p('unknown source ' + so.id)); need((/^\d{4}-\d{2}-\d{2}$/.test(so.published) || (so.published === null && /^(investor-portfolio-page|company-site)$/.test(so.kind))) && so.accessed, p('source dates')); }
  for (const g of s.signals || []) need(srcIds.has(g.source_id), p('signal without valid source'));
  for (const f of s.founders || []) { need(srcIds.has(f.source_id), p('founder without source ' + f.name)); need(f.background === null || f.source_id, p('background needs source')); }
  need(srcIds.has(s.location?.source_id), p('location source'));
  need(s.contacts?.length, p('contacts missing'));
  for (const c of s.contacts || []) for (const e of validateContact(c)) errs.push(p('contact: ' + e));
  need(s.confidence?.company && s.confidence?.founders && s.confidence?.contact, p('confidence labels'));
}
const c = d.meta.counts;
need(c.retained === d.startups.length, 'count mismatch: retained');
need(c.founders === d.startups.reduce((n, s) => n + s.founders.length, 0), 'count mismatch: founders');
need(c.published_emails === d.startups.flatMap((s) => s.contacts).filter((x) => x.status.startsWith('published')).length, 'count mismatch: published emails');

if (errs.length) { console.error('DATA INVALID:\n' + errs.map((e) => ' - ' + e).join('\n')); process.exit(1); }
console.log(`OK: ${d.startups.length} startups, ${c.founders} founders, ${c.published_emails} published emails, ${d.sources.length} sources`);
