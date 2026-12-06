// Rule-based CV parser. No ML, no network. Every extracted item keeps the CV line
// it came from (`evidence`) so the UI can show where a fact originated.
import { LEXICON, INTEREST_WORDS, termRegex } from './lexicon.js';

const SECTION_RE =
  /^(?:#+\s*)?(education|academics?|experience|work experience|professional experience|internships?|projects?|personal projects?|technical skills|skills|achievements|awards|hackathons?|positions? of responsibility|interests?|summary|profile|objective|certifications?)\s*:?\s*$/i;

const DEGREE_RE = /\b(b\.?\s?tech|b\.?\s?e\.?|b\.?\s?sc|m\.?\s?tech|m\.?\s?sc|bachelor[^,\n]*|master[^,\n]*|diploma|ph\.?d)\b/i;
const INSTITUTION_RE = /([A-Z][\w&.'-]*(?:\s+(?:of|for|and|&)?\s*[A-Z][\w&.'-]*)*\s+(?:University|Institute|College|School|Faculty)(?:\s+of\s+[A-Z][\w&.'-]*(?:\s+[A-Z][\w&.'-]*)*)?|(?:University|Institute|Faculty)\s+of\s+[A-Z][\w&.'-]*(?:\s+[A-Z][\w&.'-]*)*)/;
const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
const BULLET_RE = /^\s*(?:[-•*▪●◦–]|\d+[.)])\s+/;

export function normaliseCV(raw) {
  return String(raw || '')
    .replace(/\r\n?/g, '\n')
    .replace(/ /g, ' ')
    .replace(/[ \t]+/g, ' ')
    .split('\n')
    .map((l) => l.trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function splitSections(lines) {
  const sections = { _head: [] };
  let cur = '_head';
  for (const line of lines) {
    const m = line.match(SECTION_RE);
    if (m) {
      cur = m[1].toLowerCase().replace(/s$/, '').replace(/^personal /, '').replace(/^work |^professional /, '');
      if (cur === 'technical skill') cur = 'skill';
      if (cur === 'intern' || cur === 'internship') cur = 'experience';
      sections[cur] = sections[cur] || [];
    } else {
      (sections[cur] = sections[cur] || []).push(line);
    }
  }
  return sections;
}

function groupBlocks(lines) {
  // A non-bullet line starts a block; bullet/continuation lines attach to it.
  const blocks = [];
  for (const line of lines) {
    if (!line) continue;
    if (!BULLET_RE.test(line) && line.length <= 110) {
      const prev = blocks[blocks.length - 1];
      // Short non-bullet line directly after a title with no bullets yet is a subtitle/continuation.
      if (prev && prev.lines.length === 0 && /^[a-z(]/.test(line)) {
        prev.title += ' ' + line;
        continue;
      }
      blocks.push({ title: line, lines: [] });
    } else if (blocks.length) {
      blocks[blocks.length - 1].lines.push(line.replace(BULLET_RE, ''));
    }
  }
  return blocks;
}

export function detectSkills(text) {
  const found = [];
  const lines = text.split('\n');
  for (const entry of LEXICON) {
    for (const alias of entry.aliases) {
      const re = termRegex(alias);
      const hit = lines.find((l) => re.test(l));
      if (hit) {
        found.push({ name: entry.name, matchedAlias: alias, evidence: hit.slice(0, 160) });
        break;
      }
    }
  }
  return found;
}

function roleFromText(t) {
  if (/\b(solo|individual(?:ly)?|independently|my own|built (?:it )?alone)\b/i.test(t)) return 'individual';
  if (/\b(team of|team project|group project|with (?:my )?team|collaborat|teammates?)\b/i.test(t)) return 'team';
  return 'unspecified'; // never guess: the user must confirm individual vs team work
}

export function parseCV(raw) {
  const text = normaliseCV(raw);
  const warnings = [];
  if (text.length < 40) {
    return { ok: false, error: 'The CV text is too short to parse. Paste the full text or upload a text-based PDF.', profile: null, warnings };
  }
  const lines = text.split('\n');
  const sec = splitSections(lines);

  // Name: first plausible line before any section header.
  const name =
    (sec._head || []).find((l) => /^[A-Za-z][A-Za-z.' -]{3,48}$/.test(l) && l.split(/\s+/).length >= 2 && l.split(/\s+/).length <= 5 && !EMAIL_RE.test(l)) || '';
  if (!name) warnings.push('Could not detect your name; please enter it.');

  const email = (text.match(EMAIL_RE) || [''])[0];
  const github = (text.match(/github\.com\/[A-Za-z0-9_-]+/i) || [''])[0];
  const linkedin = (text.match(/linkedin\.com\/in\/[A-Za-z0-9_%-]+/i) || [''])[0];

  // Education
  const education = [];
  for (const line of sec.education || []) {
    const dm = line.match(DEGREE_RE);
    // keep the whole degree phrase ("B.Tech, Electronics and Communication Engineering"), not just the keyword
    const degree = dm ? line.slice(dm.index).replace(INSTITUTION_RE, '').replace(/\(.*?\)/g, '').replace(/[\s,|-]+$/, '').slice(0, 90) : '';
    const inst = [...new Set([...line.matchAll(new RegExp(INSTITUTION_RE.source, 'g'))].map((m) => m[0].trim()))].join(', ');
    if (degree || inst) education.push({ degree: degree.replace(/\s+/g, ' '), institution: inst, evidence: line.slice(0, 200) });
  }
  // Merge degree-only and institution-only consecutive lines.
  const merged = [];
  for (const e of education) {
    const last = merged[merged.length - 1];
    if (last && ((last.degree && !last.institution && e.institution && !e.degree) || (!last.degree && last.institution && e.degree && !e.institution))) {
      last.degree ||= e.degree;
      last.institution ||= e.institution;
      last.evidence += ' | ' + e.evidence;
    } else merged.push({ ...e });
  }
  if (!merged.length) warnings.push('No education entry detected; add one manually.');

  // Projects / experience
  const toItems = (arr, kind) =>
    groupBlocks(arr || []).map((b) => {
      const body = [b.title, ...b.lines].join(' ');
      const [title] = b.title.split(/\s[—–|-]\s|:\s/);
      return {
        name: title.trim().slice(0, 80),
        text: body.slice(0, 600),
        skills: detectSkills(body).map((s) => s.name),
        role: roleFromText(body),
        kind,
        evidence: b.title.slice(0, 160),
      };
    });
  const projects = toItems(sec.project, 'project');
  const experience = toItems(sec.experience, 'experience');
  if (!projects.length) warnings.push('No projects section detected.');

  // Skills (whole-document scan, each with its source line)
  const skills = detectSkills(text);

  // Interests: stated sectors come ONLY from an explicit Interests/Objective line.
  const interestText = [...(sec.interest || []), ...(sec.objective || []), ...(sec.summary || [])].join(' ');
  const stated = new Set();
  for (const [re, id] of INTEREST_WORDS) if (re.test(interestText)) stated.add(id);

  const profile = {
    name,
    email,
    links: { github: github ? 'https://' + github : '', linkedin: linkedin ? 'https://www.' + linkedin : '' },
    education: merged,
    experience,
    projects,
    skills,
    statedSectors: [...stated],
    targetRoles: [],
    locations: [],
    workMode: 'any',
    availability: null, // never inferred
    background_terms: [...new Set([...merged.map((e) => e.institution), ...experience.map((e) => e.name)].filter(Boolean))],
  };
  return { ok: true, profile, warnings };
}
