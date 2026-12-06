// Tiny persistence layer: localStorage in the browser, in-memory in Node (tests).
// CV data never leaves the browser: there is no backend and no network call.
const KEY = 'foundersignal.v1';
const mem = {};
const ls = () => { try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch { return null; } };

export const emptyState = () => ({
  profile: null,
  drafts: {},   // key: `${companyId}:${founderName}` -> {subject, body, edited, claims, ...}
  tracker: [],  // {id, companyId, companyName, founderName, status, history:[{status, at, note}]}
  settings: { selfEmail: '' },
  evidence: {}, // `${companyId}:${founderName}` -> user-added contact with a public source_url
});

export function load() {
  try {
    const raw = ls() ? ls().getItem(KEY) : mem[KEY];
    if (!raw) return emptyState();
    return { ...emptyState(), ...JSON.parse(raw) };
  } catch {
    return emptyState(); // corrupted storage should never brick the app
  }
}

export function save(state) {
  const raw = JSON.stringify(state);
  try { if (ls()) ls().setItem(KEY, raw); else mem[KEY] = raw; return true; } catch { return false; }
}

export function reset() { try { if (ls()) ls().removeItem(KEY); else delete mem[KEY]; } catch { /* ignore */ } }

export const exportJSON = (state) => JSON.stringify(state, null, 2);

export function importJSON(text) {
  let obj;
  try { obj = JSON.parse(text); } catch { return { ok: false, error: 'File is not valid JSON.' }; }
  if (!obj || typeof obj !== 'object' || !Array.isArray(obj.tracker || []) ) return { ok: false, error: 'Not a FounderSignal export.' };
  return { ok: true, state: { ...emptyState(), ...obj } };
}

export const STATUSES = ['drafted', 'test_sent', 'contacted', 'replied', 'follow_up', 'closed'];
export const STATUS_LABEL = { drafted: 'Drafted', test_sent: 'Test sent to self', contacted: 'Contacted (manual)', replied: 'Replied', follow_up: 'Follow-up due', closed: 'Closed' };

export function trackerToCSV(tracker) {
  const q = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const rows = [['company', 'founder', 'status', 'last_update', 'note'].map(q).join(',')];
  for (const t of tracker) {
    const last = t.history[t.history.length - 1] || {};
    rows.push([t.companyName, t.founderName, STATUS_LABEL[t.status] || t.status, last.at, last.note].map(q).join(','));
  }
  return rows.join('\n');
}
