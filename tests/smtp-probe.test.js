import test from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import { checkDomain, toContact, classify } from '../scripts/smtp-probe.mjs';
import { validateContact } from '../src/emailstatus.js';

// Local mock mail server: the test harness for the probe. No real domain is contacted.
function mock({ exists = [], catchAll = false, grey = false } = {}) {
  const seen = [];
  const srv = net.createServer((s) => {
    s.write('220 mock ESMTP\r\n');
    let buf = '';
    s.on('data', (d) => {
      buf += d.toString();
      let i;
      while ((i = buf.indexOf('\r\n')) >= 0) {
        const line = buf.slice(0, i); buf = buf.slice(i + 2); seen.push(line.split(' ')[0].toUpperCase());
        const u = line.toUpperCase();
        if (u.startsWith('EHLO')) s.write('250-mock\r\n250 SIZE 100\r\n');
        else if (u.startsWith('MAIL')) s.write('250 ok\r\n');
        else if (u.startsWith('RCPT')) {
          const a = line.slice(line.indexOf('<') + 1, line.indexOf('>')).toLowerCase();
          if (grey) s.write('450 4.2.0 greylisted, try later\r\n');
          else if (catchAll || exists.includes(a)) s.write('250 ok\r\n');
          else s.write('550 5.1.1 no such user\r\n');
        } else if (u.startsWith('QUIT')) { s.write('221 bye\r\n'); s.end(); }
        else s.write('502 no\r\n');
      }
    });
  });
  return new Promise((r) => srv.listen(0, '127.0.0.1', () => r({ srv, seen, port: srv.address().port })));
}
const base = { domain: 'test.invalid', helo: 'probe.local', mailFrom: 'probe@probe.local', hostOverride: '127.0.0.1' };

test('accepted vs rejected on a normal server; DATA is never sent', async () => {
  const m = await mock({ exists: ['ada@test.invalid'] });
  const r = await checkDomain({ ...base, port: m.port, locals: ['ada@test.invalid', 'nobody@test.invalid'] });
  m.srv.close();
  const by = Object.fromEntries(r.results.map((x) => [x.address, x.verdict]));
  assert.equal(by['ada@test.invalid'], 'accepted');
  assert.equal(by['nobody@test.invalid'], 'rejected');
  assert.ok(!m.seen.includes('DATA'));
  assert.ok(m.seen.includes('QUIT'));
});
test('catch-all domains are flagged risky, never accepted', async () => {
  const m = await mock({ catchAll: true });
  const r = await checkDomain({ ...base, port: m.port, locals: ['ada@test.invalid'] });
  m.srv.close();
  assert.equal(r.results[0].verdict, 'catch_all');
  assert.equal(toContact(r.results[0]).status, 'risky');
});
test('greylisting is inconclusive, not rejection', async () => {
  const m = await mock({ grey: true });
  const r = await checkDomain({ ...base, port: m.port, locals: ['ada@test.invalid'] });
  m.srv.close();
  assert.equal(r.results[0].verdict, 'unknown');
});
test('closed port -> unreachable, no crash', async () => {
  const r = await checkDomain({ ...base, port: 1, locals: ['ada@test.invalid'] });
  assert.equal(r.state, 'unreachable');
  assert.equal(r.results[0].verdict, 'unknown');
});
test('contact mapping: accepted is below published, rejected is dropped, ladder validates', () => {
  const c = toContact({ address: 'a@b.com', verdict: 'accepted' });
  assert.equal(c.status, 'smtp_accepted');
  assert.deepEqual(validateContact(c), []);
  assert.equal(toContact({ address: 'a@b.com', verdict: 'rejected' }), null);
  assert.equal(classify([], ['x'], 'x').length, 0);
});
