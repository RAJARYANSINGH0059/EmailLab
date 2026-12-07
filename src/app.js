// FounderSignal UI. Vanilla ES modules, no framework, no build step, no network calls
// except (a) loading our own JSON and (b) lazily loading pdf.js if you upload a PDF.
import { parseCV } from './cv-parser.js';
import { rank, WEIGHTS } from './matching.js';
import { generateDraft, lintDraft } from './drafts.js';
import { EMAIL_STATUS, bestContact } from './emailstatus.js';
import { LEXICON, SECTORS } from './lexicon.js';
import * as store from './store.js';
import { learnPattern, candidateAddresses, domainFromWebsite, lookupMX, buildEvidenceContact, costModel } from './emaillab.js';

let S = store.load();
let DATA = null;
const $ = (sel, root = document) => root.querySelector(sel);
const view = () => $('#view');

// ---------- tiny safe templating: everything is escaped unless wrapped in raw() ----------
const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ESC[c]);
const RAW = Symbol('raw');
const raw = (s) => ({ [RAW]: s });
const part = (v) => (Array.isArray(v) ? v.map(part).join('') : v && v[RAW] !== undefined ? v[RAW] : esc(v));
const html = (strings, ...vals) => raw(strings.reduce((o, s, i) => o + s + (i < vals.length ? part(vals[i]) : ''), ''));
const mount = (el, tpl) => { el.innerHTML = tpl[RAW]; };

const persist = () => store.save(S);
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 2600);
}
const today = () => new Date().toISOString().slice(0, 10);
const srcById = (id) => DATA.sources.find((s) => s.id === id);
const srcLink = (id) => { const s = srcById(id); return s ? html`<a href="${s.url}" target="_blank" rel="noopener noreferrer">${s.publisher.replace(/ \(.*\)/, '')} · ${s.published}</a>` : html`<span class="muted">source missing</span>`; };
const confBadge = (c) => html`<span class="badge ${c === 'high' ? 'b-good' : c === 'medium' ? 'b-ok' : 'b-muted'}">${c} confidence</span>`;
const contactBadge = (st) => { const e = EMAIL_STATUS[st]; return html`<span class="badge b-${e.tone}" title="${e.help}">${e.label}</span>`; };

// ---------- router ----------
const routes = {
  profile: profileView, discover: discoverView, company: companyView, draft: draftView, tracker: trackerView, data: dataView, lab: labView,
};
function route() {
  const [, name = 'profile', a, b] = location.hash.split('/');
  const fn = routes[name] || profileView;
  const active = name === 'company' || name === 'draft' ? 'discover' : name;
  document.querySelectorAll('[data-nav]').forEach((el) => (el.dataset.nav === active ? el.setAttribute('aria-current', 'page') : el.removeAttribute('aria-current')));
  const c = $('#trk-count'); c.hidden = !S.tracker.length; c.textContent = S.tracker.length;
  fn(decodeURIComponent(a || ''), decodeURIComponent(b || ''));
  window.scrollTo(0, 0);
  document.title = `FounderSignal · ${name[0].toUpperCase() + name.slice(1)}`;
}
window.addEventListener('hashchange', route);

// ---------- PROFILE ----------
function profileView() {
  const p = S.profile;
  mount(view(), html`
    <h1>Your profile</h1>
    <p class="lede">Upload a CV or paste its text. Facts are extracted with plain rules (no AI model, no upload to any server) and every one is editable. Nothing here leaves your browser.</p>
    <div class="grid g2">
      <div class="card">
        <h3>Add your CV</h3>
        <div class="dropzone" id="drop"><p style="margin:0 0 8px">Drop a <strong>.pdf</strong>, <strong>.txt</strong> or <strong>.md</strong> file (max 5 MB)</p>
          <input type="file" id="cvfile" accept=".pdf,.txt,.md,text/plain,application/pdf" aria-label="CV file"></div>
        <label for="cvtext" style="margin-top:12px">…or paste the text</label>
        <textarea id="cvtext" placeholder="Name&#10;EDUCATION&#10;…&#10;PROJECTS&#10;…&#10;SKILLS&#10;…"></textarea>
        <div class="row" style="margin-top:10px"><button class="primary" id="parse">Extract facts</button><button id="demo">Use demo CV</button>
          ${p ? html`<button class="ghost" id="clear">Clear profile</button>` : ''}</div>
        <p class="tiny muted" id="parse-msg" role="alert"></p>
      </div>
      <div class="card"><h3>How extraction works</h3>
        <p class="small muted">Section headers (Education, Projects, Skills, Interests) are detected, skills are matched against a ${LEXICON.length}-entry lexicon, and each fact keeps the CV line it came from. Project role (individual vs team) is <strong>never guessed</strong>: you confirm it, so drafts never over-claim.</p>
        <p class="small muted">The <em>demo CV</em> is a test fixture assembled from facts in the assignment brief. It is not a real resume.</p>
      </div>
    </div>
    ${p ? profileForm(p) : html`<div class="empty card" style="margin-top:14px">No profile yet. Add a CV above to start.</div>`}
  `);
  wireProfile();
}

function profileForm(p) {
  const have = new Set(p.skills.map((s) => s.name));
  return html`
    <h2>Review &amp; edit</h2>
    <div class="grid g2">
      <div class="card"><h3>About you</h3>
        <label for="f-name">Name</label><input id="f-name" data-f="name" value="${p.name}">
        <label for="f-email" style="margin-top:10px">Your own email (test sends only)</label>
        <input id="f-email" type="email" data-s="selfEmail" value="${S.settings.selfEmail || p.email || ''}" placeholder="you@example.com">
        <label for="f-gh" style="margin-top:10px">GitHub</label><input id="f-gh" data-l="github" value="${p.links.github}">
        <label for="f-li" style="margin-top:10px">LinkedIn</label><input id="f-li" data-l="linkedin" value="${p.links.linkedin}">
      </div>
      <div class="card"><h3>Preferences</h3>
        <label for="f-roles">Target role(s), comma-separated</label><input id="f-roles" data-list="targetRoles" value="${p.targetRoles.join(', ')}" placeholder="Full-stack intern, embedded engineer">
        <label for="f-loc" style="margin-top:10px">Preferred locations</label><input id="f-loc" data-list="locations" value="${p.locations.join(', ')}" placeholder="Bengaluru, Delhi NCR">
        <label for="f-mode" style="margin-top:10px">Work mode</label>
        <select id="f-mode" data-f="workMode">${['any', 'remote', 'onsite'].map((m) => html`<option value="${m}" ${p.workMode === m ? 'selected' : ''}>${m}</option>`)}</select>
        <p class="tiny muted" style="margin-top:8px">Availability is not extracted or assumed. Say it yourself in the email if relevant.</p>
      </div>
    </div>
    <div class="card" style="margin-top:14px"><h3>Sectors you care about <span class="muted small">(stated interest, full weight)</span></h3>
      <div class="row">${Object.entries(SECTORS).map(([id, label]) => html`<button class="chip ${p.statedSectors.includes(id) ? '' : 'off'}" data-sector="${id}" aria-pressed="${p.statedSectors.includes(id)}">${label}</button>`)}</div></div>
    <div class="card" style="margin-top:14px"><h3>Education</h3>
      ${p.education.length ? p.education.map((e, i) => html`<div class="grid g2" style="margin-bottom:8px"><div><label>Degree</label><input data-edu="${i}" data-k="degree" value="${e.degree}"></div><div><label>Institution</label><input data-edu="${i}" data-k="institution" value="${e.institution}"></div></div>`) : html`<p class="muted small">None detected. <button id="add-edu">Add one</button></p>`}</div>
    <div class="card" style="margin-top:14px"><h3>Skills <span class="muted small">(hover for the CV line each came from)</span></h3>
      <div class="row">${p.skills.map((s, i) => html`<span class="chip" title="${s.evidence}">${s.name}<button data-rm-skill="${i}" aria-label="Remove ${s.name}">×</button></span>`)}</div>
      <div class="row" style="margin-top:10px"><select id="add-skill" aria-label="Add a skill" style="max-width:260px"><option value="">Add a skill…</option>${LEXICON.filter((l) => !have.has(l.name)).map((l) => html`<option>${l.name}</option>`)}</select></div></div>
    <div class="card" style="margin-top:14px"><h3>Projects</h3>
      ${p.projects.length ? p.projects.map((pr, i) => html`<div style="border-top:1px solid var(--line);padding:10px 0"><div class="row between"><strong>${pr.name}</strong>
        <span><label class="tiny" for="role-${i}" style="display:inline">Your role</label> <select id="role-${i}" data-proj-role="${i}" style="width:auto">${[['unspecified', 'Not confirmed'], ['individual', 'I built it myself'], ['team', 'Team project']].map(([v, l]) => html`<option value="${v}" ${pr.role === v ? 'selected' : ''}>${l}</option>`)}</select></span></div>
        <div class="small muted">${pr.text}</div><div class="row" style="margin-top:6px">${pr.skills.map((s) => html`<span class="chip">${s}</span>`)}</div></div>`) : html`<p class="muted small">No projects detected. Add a Projects section to your CV text and re-extract.</p>`}</div>
    <div class="row" style="margin-top:18px"><a class="btn primary" href="#/discover">Find startups →</a></div>`;
}

function refreshBackground() {
  const p = S.profile; if (!p) return;
  p.background_terms = [...new Set([...p.education.map((e) => e.institution), ...p.experience.map((e) => e.name)].filter(Boolean))];
}

function setProfile(profile, warnings = []) {
  S.profile = profile;
  if (profile.email && !S.settings.selfEmail) S.settings.selfEmail = profile.email;
  refreshBackground(); persist();
  profileView();
  toast(warnings.length ? warnings[0] : 'Facts extracted. Review them below.');
}

async function readPdf(file) {
  const base = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/';
  const pdfjs = await import(/* @vite-ignore */ base + 'pdf.min.mjs');
  const workerText = await (await fetch(base + 'pdf.worker.min.mjs')).text();
  pdfjs.GlobalWorkerOptions.workerSrc = URL.createObjectURL(new Blob([workerText], { type: 'text/javascript' }));
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  let out = '';
  for (let i = 1; i <= Math.min(doc.numPages, 6); i++) {
    const content = await (await doc.getPage(i)).getTextContent();
    const lines = new Map(); // rebuild lines by y position
    for (const it of content.items) { const y = Math.round(it.transform[5]); lines.set(y, (lines.get(y) || '') + it.str + ' '); }
    out += [...lines.entries()].sort((a, b) => b[0] - a[0]).map(([, t]) => t.trim()).join('\n') + '\n';
  }
  return out;
}

function wireProfile() {
  const msg = $('#parse-msg');
  const run = (text) => {
    const r = parseCV(text);
    if (!r.ok) { msg.textContent = r.error; return; }
    msg.textContent = ''; setProfile(r.profile, r.warnings);
  };
  $('#parse').onclick = () => run($('#cvtext').value);
  $('#demo').onclick = async () => {
    try { const t = await (await fetch('data/demo-cv.txt')).text(); $('#cvtext').value = t; run(t); }
    catch { msg.textContent = 'Could not load the demo CV.'; }
  };
  const handleFile = async (file) => {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) { msg.textContent = 'File is larger than 5 MB.'; return; }
    const ext = file.name.split('.').pop().toLowerCase();
    if (!['pdf', 'txt', 'md'].includes(ext)) { msg.textContent = 'Only .pdf, .txt and .md files are supported. For Word files, paste the text.'; return; }
    msg.textContent = 'Reading file…';
    try {
      const text = ext === 'pdf' ? await readPdf(file) : await file.text();
      if (text.trim().length < 40) { msg.textContent = 'No selectable text found (scanned PDF?). Paste the text instead.'; return; }
      $('#cvtext').value = text; run(text);
    } catch (e) { msg.textContent = ext === 'pdf' ? 'Could not read the PDF (offline or encrypted?). Paste the text instead.' : 'Could not read the file.'; }
  };
  $('#cvfile').onchange = (e) => handleFile(e.target.files[0]);
  const dz = $('#drop');
  dz.ondragover = (e) => { e.preventDefault(); dz.classList.add('over'); };
  dz.ondragleave = () => dz.classList.remove('over');
  dz.ondrop = (e) => { e.preventDefault(); dz.classList.remove('over'); handleFile(e.dataTransfer.files[0]); };
  const clr = $('#clear'); if (clr) clr.onclick = () => { if (confirm('Clear your profile? Drafts and tracker are kept.')) { S.profile = null; persist(); profileView(); } };

  const v = view();
  v.onchange = (e) => {
    const t = e.target, p = S.profile; if (!p) return;
    if (t.dataset.f) p[t.dataset.f] = t.value;
    else if (t.dataset.l) p.links[t.dataset.l] = t.value;
    else if (t.dataset.s) S.settings[t.dataset.s] = t.value.trim();
    else if (t.dataset.list) p[t.dataset.list] = t.value.split(',').map((x) => x.trim()).filter(Boolean);
    else if (t.dataset.edu !== undefined) p.education[+t.dataset.edu][t.dataset.k] = t.value;
    else if (t.dataset.projRole !== undefined) p.projects[+t.dataset.projRole].role = t.value;
    else if (t.id === 'add-skill' && t.value) { p.skills.push({ name: t.value, matchedAlias: null, evidence: 'Added manually' }); persist(); return profileView(); }
    refreshBackground(); persist();
  };
  v.onclick = (e) => {
    const p = S.profile; if (!p) return;
    const sec = e.target.closest('[data-sector]'); const rm = e.target.closest('[data-rm-skill]');
    if (sec) { const id = sec.dataset.sector; p.statedSectors = p.statedSectors.includes(id) ? p.statedSectors.filter((x) => x !== id) : [...p.statedSectors, id]; persist(); profileView(); }
    if (rm) { p.skills.splice(+rm.dataset.rmSkill, 1); persist(); profileView(); }
    if (e.target.id === 'add-edu') { p.education.push({ degree: '', institution: '', evidence: 'Added manually' }); persist(); profileView(); }
  };
}

// ---------- DISCOVER ----------
const F = { q: '', sector: '', loc: '', min: 0, sort: 'score' };
function discoverView() {
  const p = S.profile;
  const locs = [...new Set(DATA.startups.map((s) => s.location.hq))].sort();
  mount(view(), html`
    <h1>Discover</h1>
    <p class="lede">${p ? html`Ranked for <strong>${p.name || 'you'}</strong> by networking relevance. Scores are explainable sums of five weighted parts, not a prediction of hiring odds.` : 'Browsing without a profile. Add one to rank by relevance.'}</p>
    ${p ? '' : html`<div class="callout info" style="margin-bottom:14px">No profile yet: results are unranked. <a href="#/profile">Add your CV →</a></div>`}
    <div class="card"><div class="grid g3">
      <div><label for="q">Search</label><input id="q" type="search" placeholder="Company, founder, keyword…" value="${F.q}"></div>
      <div><label for="sec">Sector</label><select id="sec"><option value="">All sectors</option>${Object.entries(SECTORS).map(([id, l]) => html`<option value="${id}" ${F.sector === id ? 'selected' : ''}>${l}</option>`)}</select></div>
      <div><label for="loc">HQ</label><select id="loc"><option value="">Anywhere</option>${locs.map((l) => html`<option ${F.loc === l ? 'selected' : ''}>${l}</option>`)}</select></div>
      <div><label for="min">Minimum score: <output id="minv">${F.min}</output></label><input id="min" type="range" min="0" max="90" step="5" value="${F.min}" ${p ? '' : 'disabled'}></div>
      <div><label for="sort">Sort by</label><select id="sort">${[['score', 'Relevance'], ['name', 'Name'], ['founded', 'Newest']].map(([v, l]) => html`<option value="${v}" ${F.sort === v ? 'selected' : ''}>${l}</option>`)}</select></div>
    </div></div>
    <div id="results" style="margin-top:16px" class="grid"><div class="sk"></div><div class="sk"></div><div class="sk"></div></div>`);
  const draw = () => {
    const ranked = p ? rank(p, DATA.startups) : DATA.startups.map((c) => ({ company: c, match: null }));
    const q = F.q.toLowerCase();
    let list = ranked.filter(({ company: c, match }) =>
      (!q || [c.name, c.description, c.keywords.join(' '), c.founders.map((f) => f.name).join(' ')].join(' ').toLowerCase().includes(q)) &&
      (!F.sector || c.sectors.includes(F.sector)) && (!F.loc || c.location.hq === F.loc) && (!match || match.score >= F.min));
    if (F.sort === 'name') list.sort((a, b) => a.company.name.localeCompare(b.company.name));
    if (F.sort === 'founded') list.sort((a, b) => b.company.founded - a.company.founded);
    $('#results').innerHTML = list.length ? list.map(card).map((t) => t[RAW]).join('') : `<div class="empty card">No startups match these filters. <button id="reset-f">Reset filters</button></div>`;
    const r = $('#reset-f'); if (r) r.onclick = () => { Object.assign(F, { q: '', sector: '', loc: '', min: 0 }); discoverView(); };
  };
  const card = ({ company: c, match }) => html`
    <article class="card company" tabindex="0" role="link" data-open="${c.id}" aria-label="Open ${c.name}">
      <div>${match ? html`<div class="score" style="--p:${match.score}"><span>${Math.round(match.score)}</span></div>` : ''}</div>
      <div><div class="row"><h3 style="font-size:17px;margin:0">${c.name}</h3><span class="muted small">${c.location.hq} · founded ${c.founded}</span></div>
        <div class="row" style="margin:6px 0">${c.sectors.map((s) => html`<span class="chip">${SECTORS[s] || s}</span>`)}</div>
        <div class="small muted">${c.description}</div>
        ${match && match.reasons.length ? html`<ul class="reasons">${match.reasons.map((r) => html`<li>${r.text}</li>`)}</ul>` : ''}</div>
      <div class="side" style="display:grid;gap:6px;justify-items:end">${confBadge(c.confidence.company)}${contactBadge(bestContact(c.contacts).status)}<span class="tiny muted">${c.founders.length} founders listed</span></div>
    </article>`;
  draw();
  const bind = (id, key, ev = 'input', fn = (v) => v) => { $(id).addEventListener(ev, (e) => { F[key] = fn(e.target.value); if (key === 'min') $('#minv').textContent = F.min; draw(); }); };
  bind('#q', 'q'); bind('#sec', 'sector', 'change'); bind('#loc', 'loc', 'change'); bind('#min', 'min', 'input', Number); bind('#sort', 'sort', 'change');
  $('#results').onclick = (e) => { const a = e.target.closest('[data-open]'); if (a) location.hash = '#/company/' + a.dataset.open; };
  $('#results').onkeydown = (e) => { if (e.key === 'Enter') { const a = e.target.closest('[data-open]'); if (a) location.hash = '#/company/' + a.dataset.open; } };
}

// ---------- COMPANY ----------
function companyView(id) {
  const c = DATA.startups.find((s) => s.id === id);
  if (!c) return mount(view(), html`<div class="empty card">That startup was not found. <a href="#/discover">Back to Discover</a></div>`);
  const m = S.profile ? rank(S.profile, [c])[0].match : null;
  mount(view(), html`
    <div class="crumb"><a href="#/discover">← Discover</a></div>
    <div class="row between"><div><h1>${c.name}</h1><div class="row">${c.website ? html`<a href="${c.website}" target="_blank" rel="noopener noreferrer">${c.website.replace(/^https:\/\/(www\.)?/, '').replace(/\/$/, '')} ↗</a>` : html`<span class="muted">website not in sources</span>`}<span class="muted">· ${c.location.hq} · founded ${c.founded}</span>${confBadge(c.confidence.company)}</div></div>
      ${m ? html`<div class="score" style="--p:${m.score};width:72px;height:72px"><span style="width:58px;height:58px">${Math.round(m.score)}</span></div>` : ''}</div>
    <p class="lede" style="margin-top:12px">${c.description}</p>
    <div class="grid g2">
      <div class="card"><h3>Verified signals</h3>${c.signals.map((s) => html`<div class="ev verified"><span class="tag">verified</span>${s.text}<div class="tiny muted">${srcLink(s.source_id)}</div></div>`)}
        <h3 style="margin-top:14px">Location</h3><div class="ev verified">HQ: ${c.location.hq} <span class="tiny muted">(${srcLink(c.location.source_id)})</span>${c.location.note ? html`<div class="tiny muted">${c.location.note}</div>` : ''}${c.location.india_presence === 'unknown' ? html`<div class="tiny muted">India presence not stated in the sources.</div>` : ''}</div></div>
      <div class="card"><h3>Founders <span class="muted small">(${c.founders.length}, ${c.confidence.founders} confidence)</span></h3>
        ${c.founders.map((f, i) => html`<div class="row between" style="padding:8px 0;border-bottom:1px solid var(--line)"><div><strong>${f.name}</strong><div class="tiny muted">${f.role} · ${srcLink(f.source_id)}</div><div class="tiny muted">Background: not in sources (none assumed)</div></div><a class="btn" href="#/draft/${c.id}/${i}">Draft email</a></div>`)}
        <h3 style="margin-top:14px">Contact</h3>${c.contacts.map((ct) => html`<div>${contactBadge(ct.status)} <span class="small muted">${ct.note}</span></div>`)}
        <p class="tiny muted">Any address found later is shown with the ladder status it earned. A guess is never shown as verified.</p></div>
    </div>
    ${m ? html`<h2>Why this match: ${m.score} / 100</h2><div class="card">${m.breakdown.map((b) => html`<div style="margin-bottom:14px"><div class="row between"><strong>${b.label}</strong><span class="small">${b.points} / ${b.weight}</span></div><div class="bar" role="img" aria-label="${b.points} of ${b.weight}"><i style="width:${(b.points / b.weight) * 100}%"></i></div>
      ${b.evidence.map((e) => html`<div class="ev ${e.type}"><span class="tag">${e.type}</span>${e.text}${e.source_id ? html` <span class="tiny muted">· ${srcLink(e.source_id)}</span>` : ''}</div>`)}${b.note ? html`<div class="tiny muted">${b.note}</div>` : ''}</div>`)}
      <div class="callout info">${m.disclaimer} Data confidence: ${m.dataConfidence}.</div></div>` : html`<div class="callout info" style="margin-top:14px"><a href="#/profile">Add your profile</a> to see a match breakdown.</div>`}
    <h2>Sources</h2><div class="card">${c.sources.map((s) => html`<div class="small"><a href="${s.url}" target="_blank" rel="noopener noreferrer">${s.title}</a> <span class="muted">· ${s.publisher} · published ${s.published} · accessed ${s.accessed}</span></div>`)}</div>`);
}

// ---------- DRAFT ----------
const dkey = (cid, i) => `${cid}:${i}`;
function draftView(cid, idxStr) {
  const c = DATA.startups.find((s) => s.id === cid);
  const idx = Number(idxStr) || 0;
  if (!c || !c.founders[idx]) return mount(view(), html`<div class="empty card">Draft target not found. <a href="#/discover">Back</a></div>`);
  if (!S.profile) return mount(view(), html`<div class="empty card">Add your profile first so the draft can use your real facts. <a href="#/profile">Add profile →</a></div>`);
  const f = c.founders[idx], key = dkey(cid, idx);
  const match = rank(S.profile, [c])[0].match;
  const role = (S.drafts[key]?.role) ?? S.profile.targetRoles[0] ?? '';
  const make = () => ({ ...generateDraft({ profile: S.profile, company: c, founder: f, match, role }), role, edited: false, key });
  if (!S.drafts[key]) { S.drafts[key] = make(); persist(); }
  const d = S.drafts[key];
  mount(view(), html`
    <div class="crumb"><a href="#/company/${c.id}">← ${c.name}</a></div>
    <h1>Review &amp; edit</h1>
    <p class="lede">Draft to <strong>${f.name}</strong> at ${c.name}. You review and edit. This tool will not send it to them.</p>
    <div class="grid g2" style="grid-template-columns:minmax(0,1.5fr) minmax(0,1fr)">
      <div class="card draft">
        <div class="row between"><label for="d-founder">Founder</label><select id="d-founder" style="width:auto">${c.founders.map((x, i) => html`<option value="${i}" ${i === idx ? 'selected' : ''}>${x.name}</option>`)}</select></div>
        <label for="d-role" style="margin-top:10px">Role you are asking about (optional)</label><input id="d-role" value="${role}">
        <label for="d-sub" style="margin-top:10px">Subject</label><input id="d-sub" value="${d.subject}">
        <label for="d-body" style="margin-top:10px">Body</label><textarea id="d-body">${d.body}</textarea>
        <div id="lint" style="margin-top:8px"></div>
        <div class="row" style="margin-top:12px"><button class="primary" id="d-test">Send test to myself</button><button id="d-copy">Copy</button><button id="d-save">Save to tracker</button><button class="ghost" id="d-regen">Regenerate</button></div>
        <p class="tiny muted" id="d-meta">Generated by: ${d.generatedBy}. ${d.edited ? 'Edited by you: wording is yours, so claims are not re-verified.' : ''}</p>
      </div>
      <div class="grid" style="align-content:start">
        <div class="card"><h3>Where each claim came from</h3>
          ${d.claims.map((cl) => html`<div class="ev ${cl.side === 'company' ? 'verified' : 'stated'}"><span class="tag">${cl.side === 'company' ? 'company fact' : 'your CV'}</span>${cl.text}<div class="tiny muted">${cl.side === 'company' ? srcLink(cl.source_id) : `CV line: “${cl.cv_evidence}”`}</div></div>`)}
          <p class="tiny muted">No founder biography or shared history is ever stated: none is in the sources.</p></div>
        <div class="card"><h3>Recipient</h3>${(() => { const ev = (S.evidence || {})[c.id + ':' + f.name]; return ev ? html`<div>${contactBadge(ev.status)}</div><p class="small"><strong>${ev.address}</strong><br><a href="${ev.source_url}" target="_blank" rel="noopener noreferrer">public source</a> <span class="muted">· added by you ${ev.accessed}</span></p>` : html`<div>${contactBadge(bestContact(c.contacts).status)}</div><p class="small muted">No sourced address for ${f.name}. <a href="#/lab/${c.id}/${idx}">Open Email Lab</a> to check the domain and add evidence.</p>`; })()}</div>
      </div>
    </div>`);
  const lint = () => {
    const issues = lintDraft(S.drafts[key].subject + '\n' + S.drafts[key].body, { profile: S.profile, company: c, draft: { body: make().body } });
    $('#lint').innerHTML = issues.length ? `<div class="callout warn"><strong>Check before using:</strong> ${issues.map((i) => esc(i.text)).join(', ')} does not appear in your profile or this company's sourced facts.</div>` : '';
  };
  lint();
  const upd = () => { const dd = S.drafts[key]; dd.subject = $('#d-sub').value; dd.body = $('#d-body').value; dd.edited = true; persist(); lint(); $('#d-meta').textContent = `Generated by: ${dd.generatedBy}. Edited by you: wording is yours, so claims are not re-verified.`; };
  $('#d-sub').oninput = upd; $('#d-body').oninput = upd;
  $('#d-founder').onchange = (e) => { location.hash = `#/draft/${c.id}/${e.target.value}`; };
  $('#d-role').onchange = (e) => { S.drafts[key].role = e.target.value; persist(); };
  $('#d-regen').onclick = () => { if (S.drafts[key].edited && !confirm('Discard your edits and regenerate?')) return; const r = $('#d-role').value; S.drafts[key] = { ...generateDraft({ profile: S.profile, company: c, founder: f, match, role: r }), role: r, edited: false, key }; persist(); draftView(cid, idxStr); toast('Regenerated'); };
  $('#d-copy').onclick = async () => { try { await navigator.clipboard.writeText(`Subject: ${$('#d-sub').value}\n\n${$('#d-body').value}`); toast('Copied to clipboard'); } catch { toast('Copy failed. Select the text manually.'); } };
  $('#d-save').onclick = () => { track(c, f, 'drafted', 'Draft saved'); toast('Saved to tracker'); };
  $('#d-test').onclick = () => testSend(c, f, key);
}

const selfEmailError = (email) => {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email || '')) return 'Enter your own email on the Profile page first.';
  const dom = email.split('@')[1].toLowerCase();
  const blocked = DATA.startups.filter((s) => s.website).some((s) => { const h = new URL(s.website).hostname.replace(/^www\./, ''); return dom === h || dom.endsWith('.' + h); });
  return blocked ? 'That address is on a startup domain in the database. Test sends must go to your own inbox.' : '';
};
function testSend(c, f, key) {
  const email = S.settings.selfEmail; const err = selfEmailError(email);
  if (err) { toast(err); return; }
  const d = S.drafts[key];
  const href = `mailto:${encodeURIComponent(email).replace('%40', '@')}?subject=${encodeURIComponent('[TEST] ' + $('#d-sub').value)}&body=${encodeURIComponent(`[TEST: addressed to myself, not sent to ${f.name}]\n\n` + $('#d-body').value)}`;
  track(c, f, 'test_sent', `Test opened in mail app to ${email}`);
  window.location.href = href;
  toast('Opening your mail app. The recipient is your own address.');
  void d;
}

// ---------- TRACKER ----------
function track(c, f, status, note) {
  const id = dkey(c.id, f.name);
  let t = S.tracker.find((x) => x.id === id);
  if (!t) { t = { id, companyId: c.id, companyName: c.name, founderName: f.name, status, history: [] }; S.tracker.push(t); }
  t.status = status; t.history.push({ status, at: new Date().toISOString(), note });
  persist();
}
function trackerView() {
  mount(view(), html`
    <h1>Tracker</h1>
    <p class="lede">Who you drafted for, tested, or contacted yourself, and what happened. Nothing is sent from here. Mark “Contacted” only if you reach out later, by yourself.</p>
    <div class="row" style="margin-bottom:12px"><button id="x-csv">Export CSV</button><button id="x-json">Export all data (JSON)</button><label class="btn" for="x-imp" style="margin:0">Import JSON</label><input id="x-imp" type="file" accept="application/json,.json" hidden></div>
    ${S.tracker.length ? html`<div class="card" style="overflow-x:auto"><table><thead><tr><th>Company</th><th>Founder</th><th>Status</th><th>Note</th><th>History</th></tr></thead><tbody>
      ${S.tracker.map((t, i) => html`<tr><td><a href="#/company/${t.companyId}">${t.companyName}</a></td><td>${t.founderName}</td>
        <td><select data-st="${i}" aria-label="Status for ${t.founderName}">${store.STATUSES.map((s) => html`<option value="${s}" ${t.status === s ? 'selected' : ''}>${store.STATUS_LABEL[s]}</option>`)}</select></td>
        <td><input data-note="${i}" placeholder="Add a note and press Enter"></td>
        <td><details><summary>${t.history.length}</summary>${t.history.slice().reverse().map((h) => html`<div class="tiny muted">${h.at.slice(0, 16).replace('T', ' ')} · ${store.STATUS_LABEL[h.status] || h.status}${h.note ? ' · ' + h.note : ''}</div>`)}</details></td></tr>`)}</tbody></table></div>`
      : html`<div class="empty card">Nothing tracked yet. Open a startup, draft an email, then “Save to tracker”.<br><a href="#/discover">Go to Discover</a></div>`}`);
  const dl = (name, text, type) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); };
  $('#x-csv').onclick = () => S.tracker.length ? dl('foundersignal-tracker.csv', store.trackerToCSV(S.tracker), 'text/csv') : toast('Nothing to export yet');
  $('#x-json').onclick = () => dl('foundersignal-export.json', store.exportJSON(S), 'application/json');
  $('#x-imp').onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    const r = store.importJSON(await f.text());
    if (!r.ok) return toast(r.error);
    if (!confirm('Replace current data with the imported file?')) return;
    S = r.state; persist(); route(); toast('Imported');
  };
  view().onchange = (e) => {
    const t = e.target;
    if (t.dataset.st !== undefined) { const row = S.tracker[+t.dataset.st]; row.status = t.value; row.history.push({ status: t.value, at: new Date().toISOString(), note: 'Status changed' }); persist(); trackerView(); }
  };
  view().onkeydown = (e) => {
    if (e.key === 'Enter' && e.target.dataset.note !== undefined && e.target.value.trim()) { const row = S.tracker[+e.target.dataset.note]; row.history.push({ status: row.status, at: new Date().toISOString(), note: e.target.value.trim() }); persist(); trackerView(); toast('Note added'); }
  };
}

// ---------- DATA & METHOD ----------
// ---------- EMAIL LAB ----------
const usd = (n) => (n == null ? 'n/a' : '$' + (Number.isInteger(n) ? n : n.toFixed(2)));
function labView(cid, fi) {
  const c = DATA.startups.find((x) => x.id === cid) || DATA.startups[0];
  const idx = Math.min(Number(fi) || 0, c.founders.length - 1), f = c.founders[idx];
  const domain = domainFromWebsite(c.website);
  const known = c.founders.map((x) => ({ name: x.name, address: ((S.evidence || {})[c.id + ':' + x.name] || {}).address })).filter((k) => k.address && (S.evidence[c.id + ':' + k.name] || {}).status === 'published_personal');
  const hint = learnPattern(known, domain);
  const cands = candidateAddresses(f.name, domain, 5, hint);
  const key = c.id + ':' + f.name;
  const ev = (S.evidence || {})[key];
  mount(view(), html`
    <div class="eyebrow">Proof of work, not guesswork</div><h1>Email <em>Lab</em></h1>
    <p class="lede">Finding a founder's address is a hypothesis-testing problem. This lab never marks a guess as verified: only a public source you attach can raise an address above <em>Inferred, unverified</em>.</p>
    <div class="card">
      <div class="row"><label for="lab-c" style="margin:0">Startup</label><select id="lab-c" style="width:auto">${DATA.startups.map((x) => html`<option value="${x.id}" ${x.id === c.id ? 'selected' : ''}>${x.name}</option>`)}</select>
      <label for="lab-f" style="margin:0">Founder</label><select id="lab-f" style="width:auto">${c.founders.map((x, i) => html`<option value="${i}" ${i === idx ? 'selected' : ''}>${x.name}</option>`)}</select></div>
      <p class="small muted">Domain taken from the sourced website: <strong>${domain || 'none usable'}</strong>. The company's mail domain may differ; confirm on its site.</p>
    </div>
    <h2>1 · Does the domain accept mail?</h2>
    <div class="card"><p class="small">Free, keyless DNS-over-HTTPS lookup. <strong>Only the domain name (${domain || '-'}) leaves your browser</strong>, sent to Cloudflare, then Google as fallback. It runs only when you click.</p>
      <button class="primary" id="lab-mx" ${domain ? '' : 'disabled'}>Check MX records</button><div id="lab-mx-out" class="small" style="margin-top:10px" aria-live="polite"></div></div>
    <h2>2 · Candidate addresses (hypotheses)</h2>
    <div class="card">${cands.length ? html`<table><thead><tr><th>#</th><th>Candidate</th><th>Pattern</th><th>Status</th></tr></thead><tbody>${cands.map((x) => html`<tr><td>${x.rank}</td><td><code>${x.address}</code></td><td>${x.pattern}</td><td>${contactBadge(x.status)}</td></tr>`)}</tbody></table>
      <p class="tiny muted">${hint ? `Order learned from a published address at this company (pattern ${hint}). ` : ''}Order is a simplicity heuristic, not a measured frequency. These are not stored in the dataset and not used for sending. Next step is verification (see costs below) or finding a public source.</p>` : html`<p class="small muted">No candidates: need a usable domain and a founder name.</p>`}</div>
    <h2>3 · Add evidence you found yourself</h2>
    <div class="card">${ev ? html`<div>${contactBadge(ev.status)} <strong>${ev.address}</strong> <a href="${ev.source_url}" target="_blank" rel="noopener noreferrer">source</a> <button class="ghost" id="lab-rm">Remove</button></div>` : html`
      <p class="small">Found the address on the founder's own site, a conference bio, or the company's contact page? Paste it with that page's URL. Only public pages; no LinkedIn scraping.</p>
      <div class="grid g2"><div><label for="ev-a">Address</label><input id="ev-a" autocomplete="off"></div><div><label for="ev-u">Public page (https://…)</label><input id="ev-u"></div></div>
      <div class="row" style="margin-top:8px"><select id="ev-k" style="width:auto"><option value="personal">Personal address of this founder</option><option value="generic">Generic company address (hello@, contact@)</option></select><button id="ev-add">Save evidence</button></div><div id="ev-msg" class="small" style="margin-top:8px"></div>`}</div>
    <h2>4 · Cost per 1,000 founders</h2>
    <div class="card"><div class="row"><label for="cm-n" style="margin:0">Founders</label><input id="cm-n" type="number" min="100" step="100" value="1000" style="width:110px"><label for="cm-c" style="margin:0">Catch-all rate</label><input id="cm-c" type="number" min="0" max="1" step="0.05" value="0.25" style="width:90px"></div><div id="cm-out"></div></div>`);
  const nav = (ci, fj) => { location.hash = `#/lab/${ci}/${fj}`; };
  $('#lab-c').onchange = (e) => nav(e.target.value, 0);
  $('#lab-f').onchange = (e) => nav(c.id, e.target.value);
  const mxb = $('#lab-mx');
  if (mxb) mxb.onclick = async () => {
    const out = $('#lab-mx-out'); out.textContent = 'Checking…'; mxb.disabled = true;
    const r = await lookupMX(domain);
    mxb.disabled = false;
    if (!r.ok) { mount(out, html`<div class="callout warn">Lookup failed (${r.error}). This is a network limit, not evidence about the domain.</div>`); return; }
    const msg = {
      has_mx: html`<span class="badge b-ok">Domain &amp; MX checked</span> mail provider: <strong>${r.provider}</strong>. MX: ${r.mx.map((m) => m.host).join(', ')} <span class="muted">(via ${r.resolver})</span>. This says nothing about whether the mailbox exists.${/forwarding/.test(r.provider) ? ' Forwarding services accept any address, so verifiers cannot confirm mailboxes here.' : ''}`,
      no_mx: html`<div class="callout warn">No MX records. Mail to this domain may not be accepted, so the candidates below are unlikely to work.</div>`,
      null_mx: html`<div class="callout warn">The domain publishes a null MX: it explicitly refuses email.</div>`,
      no_domain: html`<div class="callout warn">Domain does not exist in DNS. Re-check the website in the source.</div>`,
    }[r.state];
    mount(out, msg);
  };
  const add = $('#ev-add');
  if (add) add.onclick = () => {
    const r = buildEvidenceContact({ address: $('#ev-a').value, source_url: $('#ev-u').value.trim(), kind: $('#ev-k').value, today: today() });
    if (!r.ok) { $('#ev-msg').textContent = r.errors.join(' '); return; }
    S.evidence = { ...(S.evidence || {}), [key]: r.contact }; persist(); labView(c.id, idx); toast('Evidence saved locally');
  };
  const rm = $('#lab-rm'); if (rm) rm.onclick = () => { delete S.evidence[key]; persist(); labView(c.id, idx); };
  const cm = () => {
    const m = costModel({ founders: Number($('#cm-n').value) || 1000, catchAllRate: Math.min(1, Math.max(0, Number($('#cm-c').value) || 0)) });
    mount($('#cm-out'), html`<table style="margin-top:10px"><thead><tr><th>Approach</th><th>Total</th><th>Reachable*</th><th>Per reachable</th></tr></thead><tbody>${m.scenarios.map((s) => html`<tr><td>${s.label}<div class="tiny muted">${s.notes}</div></td><td>${usd(s.usd)}</td><td>${s.reachable}</td><td>${usd(s.usdPerReachable)}</td></tr>`)}</tbody></table>
      <p class="tiny muted">*Addresses with a sourced or verifier-confirmed signal, not guaranteed delivery. Prices read from official pages on ${m.pricing.retrieved}. Assumptions (not measured): published ${Math.round(m.assumptions.publishedRate * 100)}%, finder hit ${Math.round(m.assumptions.finderHitRate * 100)}%, top-3 pattern coverage ${Math.round(m.assumptions.patternCoverage * 100)}%, self-host infra ${usd(m.assumptions.selfHostUsdPerMonth)}/month.</p>`);
  };
  $('#cm-n').oninput = cm; $('#cm-c').oninput = cm; cm();
}

function dataView() {
  const m = DATA.meta, c = m.counts;
  mount(view(), html`
    <h1>Data &amp; method</h1>
    <p class="lede">What is in the database, where it came from, and what is deliberately missing.</p>
    <div class="grid g3">${[[c.retained, 'startups in the pool'], [c.founders, 'founder names (sourced)'], [c.published_emails, 'published founder emails']].map(([n, l]) => html`<div class="card"><div style="font:600 34px var(--serif)">${n}</div><div class="muted small">${l}</div></div>`)}</div>
    <div class="callout warn" style="margin-top:14px"><strong>Honest gap:</strong> no founder email is published in the sources used, so every contact is <em>Unavailable</em>. Guessed addresses are not stored and never shown as verified. ${m.selection_note}</div>
    <h2>Sources</h2><div class="card">${DATA.sources.map((s) => html`<div class="small" style="margin-bottom:6px"><a href="${s.url}" target="_blank" rel="noopener noreferrer">${s.title}</a><div class="muted">${s.publisher} · published ${s.published} · accessed ${s.accessed} · ${s.kind}</div></div>`)}</div>
    <h2>Sourced but excluded (${DATA.excluded.length})</h2><div class="card">${DATA.excluded.map((e) => html`<div class="small"><strong>${e.name}</strong> <span class="muted">${e.reason}</span></div>`)}</div>
    <h2>Matching weights</h2><div class="card">${Object.entries(WEIGHTS).map(([k, w]) => html`<div class="row between small"><span>${k}</span><strong>${w}</strong></div>`)}<p class="tiny muted">Deterministic and rule-based. Target role is used in the email ask, not the score, because no verified hiring data exists. Not a hiring or eligibility prediction.</p></div>
    <h2>Contact confidence ladder</h2><div class="card">${Object.values(EMAIL_STATUS).sort((a, b) => b.rank - a.rank).map((e) => html`<div style="margin-bottom:8px"><span class="badge b-${e.tone}">${e.label}</span> <span class="small muted">${e.help}</span></div>`)}</div>
    <h2>Known limitations</h2><div class="card"><ul class="small">${m.limitations.map((l) => html`<li>${l}</li>`)}<li>Matching vocabulary is a hand-written lexicon: it will miss skills it does not list.</li><li>Drafts are template-based, not LLM-written: reliable and traceable, but less fluent.</li></ul></div>`);
}

// ---------- boot ----------
async function boot() {
  mount(view(), html`<div class="grid"><div class="sk"></div><div class="sk"></div></div>`);
  try {
    const r = await fetch('data/startups.json'); if (!r.ok) throw new Error(r.status);
    DATA = await r.json();
  } catch {
    mount(view(), html`<div class="empty card"><strong>Could not load the startup database.</strong><br>Serve this folder over HTTP (<code>npm start</code>) rather than opening index.html directly.</div>`);
    return;
  }
  if (!location.hash) location.hash = S.profile ? '#/discover' : '#/profile';
  route();
}
boot();
