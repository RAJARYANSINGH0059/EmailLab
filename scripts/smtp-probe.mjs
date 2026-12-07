// SMTP RCPT probe: asks a domain's own mail server whether it would accept a recipient, then hangs up.
// It NEVER sends the DATA command, so no email is ever delivered. Run it yourself, from a machine with
// outbound port 25 (most clouds and many ISPs block it). Accepted != delivered; catch-all domains accept anything.
//   node scripts/smtp-probe.mjs --domain example.com --name "First Last" --helo your.host --from probe@your.host            (dry run)
//   ...same + --confirm                                                                                                   (connects)
import net from 'node:net';
import { resolveMx } from 'node:dns/promises';
import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { candidateAddresses } from '../src/emaillab.js';

/** Minimal SMTP dialogue. Returns [{cmd, code, text}] for each step; throws on connect/timeout errors. */
export function dialogue({ host, port = 25, helo, mailFrom, rcpts, timeoutMs = 10000 }) {
  return new Promise((resolve, reject) => {
    const sock = net.connect({ host, port });
    const log = [];
    let buf = '';
    let step = -1; // -1 greeting
    const script = [
      ['EHLO ' + helo], ['MAIL FROM:<' + mailFrom + '>'], ...rcpts.map((r) => ['RCPT TO:<' + r + '>']), ['QUIT'],
    ];
    const timer = setTimeout(() => { sock.destroy(); reject(new Error('timeout')); }, timeoutMs);
    const fin = (err) => { clearTimeout(timer); sock.destroy(); err ? reject(err) : resolve(log); };
    sock.on('error', (e) => fin(e));
    sock.on('close', () => { if (step < script.length) fin(log.length ? null : new Error('closed')); });
    sock.on('data', (d) => {
      buf += d.toString('utf8');
      let m;
      while ((m = buf.match(/^(?:\d{3}-.*\r?\n)*(\d{3}) ?(.*)\r?\n/))) {
        buf = buf.slice(m[0].length);
        const code = Number(m[1]);
        log.push({ cmd: step < 0 ? 'GREETING' : script[step][0].split(' ')[0] + (script[step][0].startsWith('RCPT') ? ' ' + script[step][0].slice(9, -1) : ''), code, text: m[2].trim() });
        if (step < 0 && code !== 220) return fin(null);
        if (step >= 0 && script[step][0] === 'QUIT') return fin(null);
        if (step >= 0 && step < 2 && code >= 400) return fin(null); // EHLO/MAIL refused: stop, nothing to learn
        step++;
        sock.write(script[step][0] + '\r\n');
      }
    });
  });
}

/** Turn raw replies into verdicts. A random control recipient detects catch-all domains. */
export function classify(log, rcpts, control) {
  const code = (r) => log.find((l) => l.cmd === 'RCPT ' + r)?.code;
  const cc = code(control);
  return rcpts.filter((r) => r !== control).map((r) => {
    const c = code(r);
    let verdict = 'unknown';
    if (c === undefined) verdict = 'unknown';
    else if (cc >= 200 && cc < 300) verdict = c >= 200 && c < 300 ? 'catch_all' : 'rejected';
    else if (c >= 200 && c < 300) verdict = 'accepted';
    else if (c >= 500) verdict = cc >= 500 ? 'rejected' : 'unknown';
    return { address: r, code: c ?? null, verdict };
  });
}

/** Mapping into the app's confidence ladder. Rejected addresses are dropped; nothing is ever "verified". */
export function toContact({ address, verdict }, today = new Date().toISOString().slice(0, 10)) {
  if (verdict === 'accepted') return { status: 'smtp_accepted', address, checked: today, note: 'Mail server accepted the recipient at RCPT time. Not proof the mailbox is monitored or that mail will be delivered.' };
  if (verdict === 'catch_all') return { status: 'risky', address, checked: today, note: 'Domain accepts every recipient (catch-all); the probe cannot tell if this mailbox exists.' };
  if (verdict === 'unknown') return { status: 'risky', address, checked: today, note: 'Inconclusive (greylisting, timeout or block).' };
  return null;
}

export async function checkDomain({ domain, locals, helo, mailFrom, port = 25, resolve = resolveMx, run = dialogue, hostOverride }) {
  const mx = hostOverride ? [{ exchange: hostOverride, priority: 0 }] : (await resolve(domain)).sort((a, b) => a.priority - b.priority);
  if (!mx.length) return { domain, state: 'no_mx', results: [] };
  const control = `zz-${randomBytes(6).toString('hex')}@${domain}`;
  const rcpts = [control, ...locals];
  try {
    const log = await run({ host: mx[0].exchange, port, helo, mailFrom, rcpts });
    return { domain, state: 'probed', mx: mx[0].exchange, results: classify(log, rcpts, control), commands: log.map((l) => l.cmd) };
  } catch (e) {
    return { domain, state: 'unreachable', mx: mx[0].exchange, error: e.message, results: locals.map((address) => ({ address, code: null, verdict: 'unknown' })) };
  }
}

// ---- CLI ----
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const a = Object.fromEntries(process.argv.slice(2).join(' ').split(/\s--/).filter(Boolean).map((x) => { const [k, ...v] = x.replace(/^--/, '').split(' '); return [k, v.join(' ') || true]; }));
  const cands = candidateAddresses(a.name, a.domain, 5);
  if (!cands.length) { console.error('Need --domain and --name'); process.exit(2); }
  console.log('Candidates (hypotheses):', cands.map((c) => c.address).join(', '));
  if (!a.confirm) { console.log('Dry run. Add --confirm --helo <your host> --from <your address> to connect. No mail is ever sent (no DATA).'); process.exit(0); }
  if (!a.helo || !a.from) { console.error('--helo and --from are required'); process.exit(2); }
  const r = await checkDomain({ domain: a.domain, locals: cands.map((c) => c.address), helo: a.helo, mailFrom: a.from });
  console.log(JSON.stringify({ ...r, contacts: r.results.map((x) => ({ ...x, contact: toContact(x) })) }, null, 2));
}
