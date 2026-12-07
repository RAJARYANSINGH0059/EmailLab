// The contact-confidence ladder. A guessed address is NEVER shown as verified.
export const EMAIL_STATUS = {
  published_personal: { rank: 6, label: 'Published personal email', tone: 'good', help: 'Address the person published themselves (own site, talk bio, GitHub profile).' },
  published_generic: { rank: 5, label: 'Published company email', tone: 'good', help: 'Generic address (e.g. a contact or hello inbox) printed on the official site. Reaches the company, not necessarily the founder.' },
  third_party_verified: { rank: 4, label: 'Third-party verified', tone: 'ok', help: 'A verification vendor returned "deliverable". Still not a guarantee.' },
  smtp_accepted: { rank: 3.5, label: 'SMTP-accepted (probe)', tone: 'ok', help: 'The domain\'s own mail server accepted this recipient at RCPT time and a random control address was refused, so it is not a catch-all. No mail was sent. Still not delivery proof.' },
  domain_mx_checked: { rank: 3, label: 'Domain & MX checked', tone: 'ok', help: 'The domain accepts mail (MX records exist). Says nothing about the mailbox.' },
  inferred_unverified: { rank: 2, label: 'Inferred, unverified', tone: 'warn', help: 'Pattern guess (e.g. first.last@domain). Must be verified before any use.' },
  risky: { rank: 1, label: 'Risky / catch-all / unknown', tone: 'warn', help: 'Verifier could not confirm: catch-all domain, greylisting or an "unknown" result.' },
  unavailable: { rank: 0, label: 'Unavailable', tone: 'muted', help: 'No address found in permitted sources.' },
};

export const bestContact = (contacts) =>
  [...contacts].sort((a, b) => (EMAIL_STATUS[b.status]?.rank ?? -1) - (EMAIL_STATUS[a.status]?.rank ?? -1))[0] || null;

export function validateContact(c) {
  const errs = [];
  if (!EMAIL_STATUS[c.status]) errs.push(`unknown status "${c.status}"`);
  if (c.status !== 'unavailable' && !c.address) errs.push('address missing');
  if (['published_personal', 'published_generic'].includes(c.status) && !c.source_url) errs.push('published address needs source_url');
  if (c.status === 'unavailable' && c.address) errs.push('unavailable contact must not carry an address');
  return errs;
}
