import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseCV, detectSkills } from '../src/cv-parser.js';
import { rank, scoreCompany, WEIGHTS } from '../src/matching.js';
import { generateDraft, lintDraft } from '../src/drafts.js';
import { validateContact, bestContact } from '../src/emailstatus.js';
import * as store from '../src/store.js';

const data = JSON.parse(readFileSync(new URL('../data/startups.json', import.meta.url), 'utf8'));
const cv = readFileSync(new URL('../data/demo-cv.txt', import.meta.url), 'utf8');
const parsed = parseCV(cv);
const profile = { ...parsed.profile, targetRoles: ['Full-stack / embedded intern'], locations: ['Bengaluru', 'Delhi'], workMode: 'any' };

test('weights sum to 100', () => assert.equal(Object.values(WEIGHTS).reduce((a, b) => a + b, 0), 100));

test('CV parser: name, links, education, projects, skills', () => {
  assert.equal(parsed.ok, true);
  const p = parsed.profile;
  assert.equal(p.name, 'Raj Aryan Singh');
  assert.match(p.links.github, /RAJARYANSINGH0059/);
  assert.match(p.education[0].degree, /B\.?Tech/i);
  assert.match(p.education[0].institution, /University of Delhi/);
  assert.equal(p.projects.length, 4);
  const names = p.skills.map((s) => s.name);
  for (const s of ['ESP32', 'Raspberry Pi', 'Machine learning', 'React']) assert.ok(names.includes(s), 'missing ' + s);
  assert.ok(p.statedSectors.includes('iot-embedded') && p.statedSectors.includes('ai-ml'));
});

test('CV parser: availability is never inferred; project role is never guessed', () => {
  assert.equal(parsed.profile.availability, null);
  assert.ok(parsed.profile.projects.every((x) => x.role === 'unspecified'));
});

test('CV parser: every skill carries CV evidence', () => {
  assert.ok(parsed.profile.skills.every((s) => s.evidence && s.evidence.length > 2));
});

test('CV parser: empty / short input returns a clear error, no crash', () => {
  assert.equal(parseCV('').ok, false);
  assert.equal(parseCV('hi').ok, false);
  assert.equal(parseCV(null).ok, false);
});

test('CV parser: messy input without headers still yields skills', () => {
  const r = parseCV('Jane Doe\nI build things with Python and PyTorch and have shipped a Docker based pipeline for work.');
  assert.equal(r.ok, true);
  assert.ok(r.profile.skills.map((s) => s.name).includes('Deep learning'));
});

test('skill detection respects word boundaries', () => {
  assert.equal(detectSkills('I like gitlab and bleach').length, 0);
});

test('matching is deterministic', () => {
  const a = rank(profile, data.startups).map((r) => [r.company.id, r.match.score]);
  const b = rank(profile, data.startups).map((r) => [r.company.id, r.match.score]);
  assert.deepEqual(a, b);
});

test('matching: embedded/IoT companies outrank unrelated ones for an embedded profile', () => {
  const order = rank(profile, data.startups).map((r) => r.company.id);
  assert.ok(order.indexOf('craftifai') < order.indexOf('adalat-ai'));
  assert.ok(order.indexOf('h2loop') < order.indexOf('zeron'));
  assert.ok(['craftifai', 'h2loop', 'proxgy', 'aurassure'].includes(order[0]));
});

test('matching: score = sum of breakdown points, within 0..100, every point backed by evidence or zero', () => {
  for (const r of rank(profile, data.startups)) {
    const sum = r.match.breakdown.reduce((n, b) => n + b.points, 0);
    assert.ok(Math.abs(sum - r.match.score) < 0.11);
    assert.ok(r.match.score >= 0 && r.match.score <= 100);
    for (const b of r.match.breakdown) if (b.points > 0 && b.key !== 'location') assert.ok(b.evidence.length > 0, `${r.company.name}/${b.key} has points but no evidence`);
  }
});

test('matching: no shared background is awarded when nothing literally overlaps', () => {
  const m = scoreCompany(profile, data.startups.find((s) => s.id === 'craftifai'));
  assert.equal(m.breakdown.find((b) => b.key === 'background').points, 0);
});

test('matching: literal shared background IS credited (MIT incubator fact)', () => {
  const p2 = { ...profile, background_terms: ['MIT'] };
  const m = scoreCompany({ ...p2 }, data.startups.find((s) => s.id === 'adalat-ai'));
  assert.equal(m.breakdown.find((b) => b.key === 'background').points, WEIGHTS.background);
});

test('matching: empty profile does not crash and scores low', () => {
  const r = rank({ skills: [], projects: [], statedSectors: [], locations: [], workMode: 'onsite', background_terms: [] }, data.startups);
  assert.equal(r.length, data.startups.length);
  assert.ok(r.every((x) => x.match.score <= 20));
});

test('draft: every claim traces to a candidate CV line or a sourced company fact', () => {
  const top = rank(profile, data.startups)[0];
  const d = generateDraft({ profile, company: top.company, founder: top.company.founders[0], match: top.match, role: 'Full-stack / embedded intern' });
  assert.ok(d.claims.length >= 3);
  for (const c of d.claims) assert.ok(c.side === 'company' ? c.source_id : c.cv_evidence, 'untraceable claim ' + c.id);
  assert.match(d.generatedBy, /no LLM/);
  assert.match(d.body, new RegExp('^Hi ' + top.company.founders[0].name.split(' ')[0]));
});

test('draft: never states a founder bio or invented commonality', () => {
  const top = rank(profile, data.startups)[0];
  const d = generateDraft({ profile, company: top.company, founder: top.company.founders[0], match: top.match });
  for (const bad of [/I (?:love|admire)/i, /we both/i, /fellow/i, /your background in/i, /saw your (?:talk|post)/i]) assert.doesNotMatch(d.body, bad);
});

test('draft: project role wording follows the unconfirmed role (no overclaiming)', () => {
  const top = rank(profile, data.startups)[0];
  const d = generateDraft({ profile, company: top.company, founder: top.company.founders[0], match: top.match });
  assert.doesNotMatch(d.body, /I built /);
  const p3 = { ...profile, projects: profile.projects.map((x) => ({ ...x, role: 'individual' })) };
  const d3 = generateDraft({ profile: p3, company: top.company, founder: top.company.founders[0], match: rank(p3, data.startups)[0].match });
  assert.match(d3.body, /I built /);
});

test('lint: flags invented numbers, urls and emails in edited text; allows known facts', () => {
  const top = rank(profile, data.startups)[0];
  const d = generateDraft({ profile, company: top.company, founder: top.company.founders[0], match: top.match });
  assert.deepEqual(lintDraft(d.body, { profile, company: top.company, draft: d }), []);
  const issues = lintDraft(d.body + '\nI grew revenue 300% at https://made.up/x, write to ceo@made.up', { profile, company: top.company, draft: d });
  const kinds = issues.map((i) => i.kind);
  assert.ok(kinds.includes('unsupported-number') && kinds.includes('unknown-url') && kinds.includes('unknown-email'));
});

test('email ladder: guessed/unavailable contacts are never "verified"; invalid contacts rejected', () => {
  assert.deepEqual(validateContact({ status: 'unavailable', address: null }), []);
  assert.ok(validateContact({ status: 'unavailable', address: 'a@b.co' }).length);
  assert.ok(validateContact({ status: 'published_generic', address: 'hello@x.com' }).length); // needs source_url
  assert.ok(validateContact({ status: 'verified', address: 'a@b.co' }).length);
  assert.equal(bestContact([{ status: 'inferred_unverified' }, { status: 'published_generic' }]).status, 'published_generic');
});

test('dataset: every record has sources, dated provenance, and no email is stored', () => {
  for (const s of data.startups) {
    assert.ok(s.sources.length >= 1 && s.sources.every((x) => x.url.startsWith('https://') && (x.published || x.kind === "investor-portfolio-page" || x.kind === "company-site") && x.accessed));
    assert.ok(s.contacts.every((c) => c.status === 'unavailable' && c.address === null));
    assert.ok(s.founders.every((f) => f.background === null && f.source_id));
  }
  assert.equal(data.startups.length, data.meta.counts.retained);
});

test('store: round-trips, survives corrupt data, rejects bad imports', () => {
  const s = store.emptyState();
  s.profile = { name: 'X' };
  store.save(s);
  assert.equal(store.load().profile.name, 'X');
  assert.equal(store.importJSON('{nope').ok, false);
  assert.equal(store.importJSON('{"tracker":"x"}').ok, false);
  assert.equal(store.importJSON(store.exportJSON(s)).ok, true);
  store.reset();
  assert.equal(store.load().profile, null);
});

test('tracker CSV escapes quotes', () => {
  const csv = store.trackerToCSV([{ companyName: 'A "B"', founderName: 'F', status: 'drafted', history: [{ at: '2026-12-06', note: 'x,y' }] }]);
  assert.match(csv, /"A ""B"""/);
});

import { readFileSync as _rf } from 'node:fs';
test('dataset: multi-programme, website may be null, every founder source resolves, no email invented', () => {
  const d = JSON.parse(_rf(new URL('../data/startups.json', import.meta.url)));
  const ids = new Set(d.sources.map((s) => s.id));
  assert.equal(d.startups.length, 22);
  assert.equal(d.meta.counts.sourced, d.startups.length + d.excluded.length);
  for (const s of d.startups) {
    assert.ok(s.website === null || s.website.startsWith('https://'));
    assert.ok(s.founders.length > 0 && s.founders.every((f) => ids.has(f.source_id)));
    assert.ok(s.signals.every((x) => ids.has(x.source_id)));
    assert.ok(s.contacts.every((c) => c.status === 'unavailable' && c.address === null));
  }
  assert.ok(d.startups.filter((s) => s.website === null).length >= 5);
});
