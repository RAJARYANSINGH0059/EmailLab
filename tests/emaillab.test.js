import test from 'node:test';
import assert from 'node:assert/strict';
import { learnPattern, normaliseName, candidateAddresses, domainFromWebsite, classifyMX, lookupMX, buildEvidenceContact, costModel, isValidDomain } from '../src/emaillab.js';

test('name normalisation handles diacritics, suffixes, single names', () => {
  assert.deepEqual(normaliseName('Dr. José Núñez Jr.'), { first: 'jose', last: 'nunez' });
  assert.deepEqual(normaliseName('Pratik'), { first: 'pratik', last: null });
  assert.equal(normaliseName('   '), null);
});
test('candidates: ranked, deduped, always inferred_unverified, never invented for bad domains', () => {
  const c = candidateAddresses('Pratik Sharda', 'example.com', 4);
  assert.equal(c[0].address, 'pratik@example.com');
  assert.ok(c.every((x) => x.status === 'inferred_unverified'));
  assert.equal(new Set(c.map((x) => x.address)).size, c.length);
  assert.deepEqual(candidateAddresses('Pratik Sharda', 'not a domain'), []);
  assert.equal(candidateAddresses('Madonna', 'example.com').length, 1); // single name: first@ only
});
test('domain extraction', () => {
  assert.equal(domainFromWebsite('https://www.Craftifai.com/'), 'craftifai.com');
  assert.equal(domainFromWebsite('javascript:alert(1)'), null);
  assert.equal(isValidDomain('a..b'), false);
});
test('MX classification', () => {
  assert.equal(classifyMX([{ data: '1 aspmx.l.google.com.' }, { data: '5 alt1.aspmx.l.google.com.' }]).provider, 'Google Workspace / Gmail');
  assert.equal(classifyMX([{ data: '0 acme-com.mail.protection.outlook.com.' }]).provider, 'Microsoft 365');
  assert.equal(classifyMX([{ data: '10 mail.selfhosted.io.' }]).provider, 'Other / self-hosted');
  assert.equal(classifyMX([{ data: '0 .' }]).state, 'null_mx');
  assert.equal(classifyMX([]).state, 'no_mx');
});
test('lookupMX: success, NXDOMAIN, fallback resolver, total failure', async () => {
  const ok = async () => ({ ok: true, json: async () => ({ Status: 0, Answer: [{ type: 15, data: '1 aspmx.l.google.com.' }] }) });
  assert.equal((await lookupMX('example.com', ok)).provider, 'Google Workspace / Gmail');
  const nx = async () => ({ ok: true, json: async () => ({ Status: 3 }) });
  assert.equal((await lookupMX('nope.example', nx)).state, 'no_domain');
  let n = 0;
  const flaky = async () => { if (n++ === 0) throw new Error('blocked'); return ok(); };
  const r = await lookupMX('example.com', flaky);
  assert.equal(r.resolver, 'Google');
  assert.equal((await lookupMX('example.com', async () => { throw new Error('offline'); })).ok, false);
  assert.equal((await lookupMX('bad domain', ok)).ok, false);
});
test('evidence upgrade requires a public https source', () => {
  assert.equal(buildEvidenceContact({ address: 'a@b.com', source_url: 'http://x.com', kind: 'personal' }).ok, false);
  assert.equal(buildEvidenceContact({ address: 'nope', source_url: 'https://x.com/p', kind: 'personal' }).ok, false);
  const r = buildEvidenceContact({ address: 'A@B.com', source_url: 'https://x.com/p', kind: 'generic', today: '2026-12-06' });
  assert.equal(r.ok, true);
  assert.equal(r.contact.status, 'published_generic');
  assert.equal(r.contact.address, 'a@b.com');
});
test('cost model: transparent, zero-key is free, numbers follow listed prices', () => {
  const m = costModel();
  const by = Object.fromEntries(m.scenarios.map((s) => [s.id, s]));
  assert.equal(by.zero_key.usd, 0);
  assert.equal(by.bouncer.usd, 35);          // 3000 credits -> 5000-credit pack at $35
  assert.equal(by.hunter.usd, 49);           // 600 hits -> 1 Starter month
  assert.equal(by.zerobounce.usd, 58.5);     // 3000 * 39/2000
  assert.ok(m.assumptions.catchAllRate > 0);
  assert.equal(costModel({ founders: 100 }).scenarios.find((s) => s.id === 'zerobounce').usd, 39); // minimum purchase
});

test('pattern inheritance: a published colleague address reorders candidates, still unverified', () => {
  const hint = learnPattern([{ name: 'Grace Hopper', address: 'g.hopper@acme.com' }, { name: 'Ada Lovelace', address: 'a.lovelace@acme.com' }, { name: 'X Y', address: 'x@other.com' }], 'acme.com');
  assert.equal(hint, 'f.last');
  const c = candidateAddresses('Pratik Sharda', 'acme.com', 3, hint);
  assert.equal(c[0].address, 'p.sharda@acme.com');
  assert.ok(c[0].learned && c.every((x) => x.status === 'inferred_unverified'));
  assert.equal(learnPattern([], 'acme.com'), null);
  assert.equal(learnPattern([{ name: 'A B', address: 'zzz@acme.com' }], 'acme.com'), null);
});
