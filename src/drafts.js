// Constrained draft generator: TEMPLATES + VERIFIED FACTS ONLY. This is not an LLM.
// Each sentence is built from a named fact, and carries `claims` that point back to it,
// so the UI can show where every factual statement came from.

const first = (full) => String(full || '').trim().split(/\s+/)[0] || 'there';

/** Collect the facts a draft may use. Anything not in here cannot appear as a claim. */
export function collectFacts(profile, company, matchResult) {
  const facts = [];
  const edu = (profile.education || []).find((e) => e.degree || e.institution);
  if (edu) facts.push({ id: 'cand.edu', side: 'candidate', text: [edu.degree, edu.institution].filter(Boolean).join(', '), evidence: edu.evidence });

  // Use projects that actually drove the match (candidate_ref), else the first project with skills.
  const refs = new Set((matchResult?.breakdown || []).flatMap((b) => b.evidence.map((e) => e.candidate_ref)).filter(Boolean));
  const projs = (profile.projects || []).filter((p) => refs.has(p.name));
  const chosen = (projs.length ? projs : (profile.projects || []).filter((p) => p.skills?.length)).slice(0, 1);
  for (const p of chosen) facts.push({ id: 'cand.project.' + p.name, side: 'candidate', text: p.name, project: p, evidence: p.evidence });

  for (const [i, s] of company.signals.entries()) facts.push({ id: 'co.signal.' + i, side: 'company', text: s.text, source_id: s.source_id });
  facts.push({ id: 'co.desc', side: 'company', text: company.description, source_id: company.sources[0].id });
  return facts;
}

const lowerFirst = (s) => (s ? s[0].toLowerCase() + s.slice(1) : s);
const stripDot = (s) => String(s).replace(/\.\s*$/, '');

export function generateDraft({ profile, company, founder, match, role }) {
  const facts = collectFacts(profile, company, match);
  const byId = (id) => facts.find((f) => f.id === id);
  const sentences = []; // {text, claims:[factId]}
  const push = (text, claims = []) => sentences.push({ text, claims });

  const myName = profile.name || '[your name]';
  const edu = byId('cand.edu');
  const intro = edu ? `I'm ${myName}, studying ${edu.text}.` : `I'm ${myName}.`;
  push(intro, edu ? ['cand.edu'] : []);

  const projFact = facts.find((f) => f.id.startsWith('cand.project.'));
  if (projFact) {
    const p = projFact.project;
    const skills = (p.skills || []).slice(0, 3).join(', ');
    const who = p.role === 'individual' ? 'I built' : p.role === 'team' ? 'I worked with a team on' : 'I worked on';
    push(`${who} ${p.name}${skills ? `, using ${skills}` : ''}.`, [projFact.id]);
  }

  const topSignal = facts.find((f) => f.id === 'co.signal.0');
  const desc = byId('co.desc');
  push(`I came across ${company.name} in ${company.sources[0].publisher.replace(/ \(.*\)/, '')}: ${lowerFirst(stripDot(desc.text))}.`, ['co.desc']);
  if (topSignal && /selected for/i.test(topSignal.text)) push(stripDot(topSignal.text.replace(/\s*\([^)]*\)/g, '')) + '.', [topSignal.id]);

  // Bridge: only if the match engine found real evidence.
  const bridge = (match?.breakdown || []).find((b) => b.key === 'skills')?.evidence?.[0];
  if (bridge && projFact) push(`The overlap I see is with my work on ${projFact.project.name}.`, [projFact.id, 'co.desc']);

  const ask = role
    ? `I'm exploring ${role} opportunities and would value 15 minutes of your time, or a pointer to the right person.`
    : `I'd value 15 minutes of your time, or a pointer to the right person.`;
  push(ask);

  const greeting = `Hi ${first(founder?.name)},`;
  const body = [greeting, '', sentences.map((s) => s.text).join(' '), '', 'Thanks for your time,', myName].join('\n');
  const subject = `${role ? role + ' enquiry' : 'Introduction'}: ${myName} → ${company.name}`.slice(0, 90);

  const usedIds = [...new Set(sentences.flatMap((s) => s.claims))];
  return {
    subject,
    body,
    generatedBy: 'template-engine (rule-based, no LLM)',
    claims: usedIds.map((id) => {
      const f = byId(id);
      return { id, side: f.side, text: f.text, source_id: f.source_id || null, cv_evidence: f.evidence || null };
    }),
    founder: founder ? { name: founder.name, source_id: founder.source_id } : null,
  };
}

/**
 * Light check for user-edited text. We cannot prove edited prose is true;
 * we CAN flag numbers, emails and URLs that don't appear in any known fact.
 */
export function lintDraft(text, { profile, company, draft }) {
  const known = [
    JSON.stringify(profile), JSON.stringify(company), draft?.body || '',
  ].join(' ').toLowerCase();
  const issues = [];
  const nums = text.match(/\$?\d[\d,.]*\s?(?:mn|m|cr|k|%|x)?/gi) || [];
  for (const n of nums) if (!known.includes(n.trim().toLowerCase())) issues.push({ kind: 'unsupported-number', text: n.trim() });
  for (const u of text.match(/https?:\/\/\S+/g) || []) if (!known.includes(u.toLowerCase())) issues.push({ kind: 'unknown-url', text: u });
  for (const e of text.match(/[\w.+-]+@[\w-]+\.[\w.]+/g) || []) if (!known.includes(e.toLowerCase())) issues.push({ kind: 'unknown-email', text: e });
  return issues;
}
