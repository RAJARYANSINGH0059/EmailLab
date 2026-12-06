// Deterministic, explainable matching. Same inputs -> same output. No randomness, no model.
// The score is NETWORKING RELEVANCE, not a prediction of hiring or eligibility.
import { LEXICON, SECTORS, termRegex } from './lexicon.js';

export const WEIGHTS = {
  sector: 35,     // do the company's sectors overlap what you said you care about?
  skills: 30,     // do your skills / project evidence relate to what the company builds?
  signals: 15,    // verified opportunity signals: funding, programme selection, early stage
  location: 10,   // stated location / work-mode preference vs verified HQ
  background: 10, // LITERAL overlap between your background and a verified company fact
};

const round = (n) => Math.round(n * 10) / 10;
const lc = (s) => String(s || '').toLowerCase();

function companyText(c) {
  return lc([c.description, ...(c.keywords || []), ...c.signals.map((s) => s.text)].join(' | '));
}

/** Sector alignment: stated interest = 1.0, sector inferred from your skills = 0.5. */
function scoreSector(profile, c) {
  const stated = new Set(profile.statedSectors || []);
  const inferred = new Map(); // sector -> skill names that imply it
  for (const s of profile.skills || []) {
    const lex = LEXICON.find((l) => l.name === s.name);
    for (const sec of lex?.sectors || []) {
      if (!inferred.has(sec)) inferred.set(sec, []);
      inferred.get(sec).push(s.name);
    }
  }
  let sum = 0;
  const evidence = [];
  for (const sec of c.sectors) {
    if (stated.has(sec)) {
      sum += 1;
      evidence.push({ type: 'stated', text: `You said you are interested in ${SECTORS[sec] || sec}; ${c.name} is tagged ${SECTORS[sec] || sec}.`, source_id: c.sources[0].id });
    } else if (inferred.has(sec)) {
      sum += 0.5;
      evidence.push({ type: 'inferred', text: `Inferred: your skills (${inferred.get(sec).slice(0, 3).join(', ')}) point to ${SECTORS[sec] || sec}.`, source_id: c.sources[0].id });
    }
  }
  return { raw: Math.min(1, sum / 1.5), evidence };
}

/** Skill/project relevance. Direct term in company text = 1.0, lexicon-related = 0.6; x0.8 if not backed by a project. */
function scoreSkills(profile, c) {
  const text = companyText(c);
  const projects = profile.projects || [];
  const counted = new Map(); // company keyword -> {weight, evidence}
  for (const s of profile.skills || []) {
    const lex = LEXICON.find((l) => l.name === s.name);
    if (!lex) continue;
    const proj = projects.find((p) => (p.skills || []).includes(s.name));
    const backing = proj ? 1 : 0.8;
    const direct = lex.aliases.find((a) => termRegex(a).test(text));
    if (direct) {
      const key = lc(direct);
      const w = 1 * backing;
      if (!counted.has(key) || counted.get(key).weight < w)
        counted.set(key, { weight: w, evidence: { type: 'direct', text: `"${direct}" appears in ${c.name}'s sourced description${proj ? ` and in your project "${proj.name}"` : ` and in your CV (${s.name})`}.`, source_id: c.sources[0].id, candidate_ref: proj ? proj.name : s.name } });
      continue;
    }
    for (const rel of lex.relatesTo) {
      if (counted.has(rel)) continue;
      if (text.includes(rel)) {
        counted.set(rel, { weight: 0.6 * backing, evidence: { type: 'related', text: `Inferred: your ${s.name}${proj ? ` (project "${proj.name}")` : ''} relates to "${rel}", which ${c.name} works on.`, source_id: c.sources[0].id, candidate_ref: proj ? proj.name : s.name } });
        break;
      }
    }
  }
  const items = [...counted.values()].sort((a, b) => b.weight - a.weight);
  const total = items.reduce((n, i) => n + i.weight, 0);
  return { raw: Math.min(1, total / 4), evidence: items.slice(0, 4).map((i) => i.evidence) };
}

/** Opportunity signals: only VERIFIED facts in the dataset count. */
function scoreSignals(c) {
  let raw = 0;
  const evidence = [];
  const has = (re) => c.signals.find((s) => re.test(s.text));
  const funded = has(/raised|backed by|cap table|y combinator/i);
  const program = has(/selected for|accelerator|incubated/i);
  if (funded) { raw += 0.4; evidence.push({ type: 'verified', text: funded.text, source_id: funded.source_id }); }
  if (program) { raw += 0.3; evidence.push({ type: 'verified', text: program.text, source_id: program.source_id }); }
  if (c.founded >= 2021) { raw += 0.3; evidence.push({ type: 'verified', text: `Founded ${c.founded} (early stage).`, source_id: c.sources[c.sources.length - 1].id }); }
  return { raw: Math.min(1, raw), evidence };
}

function scoreLocation(profile, c) {
  const prefs = (profile.locations || []).map(lc).filter(Boolean);
  const hq = lc(c.location.hq);
  const hit = prefs.find((p) => hq.includes(p));
  if (hit) return { raw: 1, evidence: [{ type: 'verified', text: `HQ "${c.location.hq}" matches your preference "${hit}".`, source_id: c.location.source_id }] };
  if (profile.workMode === 'remote' || profile.workMode === 'any') {
    return { raw: 0.5, evidence: [{ type: 'inferred', text: `No location match, but you are open to ${profile.workMode === 'remote' ? 'remote' : 'any'} work.`, source_id: c.location.source_id }] };
  }
  return { raw: 0, evidence: [] };
}

/** Background: literal substring overlap only. No fuzzy guessing, no founder bios invented. */
function scoreBackground(profile, c) {
  const terms = (profile.background_terms || []).filter((t) => t && t.length >= 3);
  const facts = [
    ...c.signals.map((s) => ({ text: s.text, source_id: s.source_id })),
    ...c.founders.filter((f) => f.background).map((f) => ({ text: f.background, source_id: f.source_id })),
  ];
  const evidence = [];
  for (const t of terms) for (const f of facts) if (termRegex(t).test(f.text)) evidence.push({ type: 'verified', text: `Shared: "${t}" appears in a verified fact about ${c.name}.`, source_id: f.source_id, candidate_ref: t });
  return { raw: evidence.length ? 1 : 0, evidence: evidence.slice(0, 2) };
}

/** How complete/trustworthy is the *data* behind the match (not the person's fit). */
function dataConfidence(c) {
  const publishers = new Set(c.sources.map((s) => s.publisher)).size;
  if (publishers >= 2 && c.founders.length) return 'high';
  if (publishers >= 1) return 'medium';
  return 'low';
}

export function scoreCompany(profile, c) {
  const parts = {
    sector: scoreSector(profile, c),
    skills: scoreSkills(profile, c),
    signals: scoreSignals(c),
    location: scoreLocation(profile, c),
    background: scoreBackground(profile, c),
  };
  const labels = { sector: 'Sector alignment', skills: 'Skills & project relevance', signals: 'Opportunity signals', location: 'Location / work mode', background: 'Shared background' };
  const breakdown = Object.keys(parts).map((k) => ({
    key: k, label: labels[k], weight: WEIGHTS[k], raw: round(parts[k].raw), points: round(parts[k].raw * WEIGHTS[k]), evidence: parts[k].evidence,
    note: k === 'background' && !parts[k].evidence.length ? 'No verified shared background. Founder bios are not in the sources, so none is assumed.' : null,
  }));
  const score = round(breakdown.reduce((n, b) => n + b.points, 0));
  // Diverse top reasons: one merged sector line, up to two skill lines, then a verified location hit.
  const ev = (k) => breakdown.find((b) => b.key === k).evidence;
  const sec = ev('sector');
  const secLine = sec.length
    ? [{ type: sec.some((e) => e.type === 'stated') ? 'stated' : 'inferred', text: `Sector overlap: ${sec.map((e) => (e.text.match(/(?:interested in|point to) ([^;.]+)/) || [])[1]).filter(Boolean).join(', ')}.`, source_id: sec[0].source_id }]
    : [];
  const loc = ev('location').filter((e) => e.type === 'verified');
  const strongest = [...secLine, ...ev('skills').slice(0, 2), ...ev('background'), ...loc].slice(0, 4);
  return { id: c.id, score, breakdown, reasons: strongest, dataConfidence: dataConfidence(c), disclaimer: 'Networking relevance only; not a hiring or eligibility prediction.' };
}

export function rank(profile, companies) {
  return companies
    .map((c) => ({ company: c, match: scoreCompany(profile, c) }))
    .sort((a, b) => b.match.score - a.match.score || a.company.name.localeCompare(b.company.name));
}
