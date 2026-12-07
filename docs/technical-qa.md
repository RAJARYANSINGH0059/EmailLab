# Anticipated technical Q&A (answer in your own words; know where each lives)
1. **Why no backend?** Zero cost/secrets, CV stays local, trivial deploy. Backend needed for OAuth sending, verifier queue, shared data refresh. *(README, Tech stack)*
2. **How is the score computed?** `matching.js`: sector 35 (stated 1.0 / inferred 0.5, `min(1,sum/1.5)`), skills 30 (direct 1.0 / related 0.6, ×0.8 unbacked, `min(1,total/4)`), signals 15, location 10, background 10 (literal overlap only). Deterministic; ties by name.
3. **Why those weights?** Judgement, not fitted. Sector and skills carry relevance; signals are weak proxies. Fix by logging reply outcomes and fitting.
4. **Is it AI?** No. Rules + templates; metadata says so. An LLM would be an optional layer behind the same fact list.
5. **How do you stop hallucinated claims?** Drafts only use fact ids from the profile/company; user edits go through `lintDraft` (numbers/URLs/emails not in known facts). Linter can't prove prose true.
6. **How do you find founder emails?** Ladder: published (human-attached source) > vendor-verified > MX-checked > inferred > risky > unavailable. Guesses never leave "inferred".
7. **Why not just verify with SMTP?** Port 25 often blocked on clouds, catch-all domains return unknown, greylisting, IP reputation; "valid" ≠ delivered. Reacher is MIT-licensed and self-hostable; vendors cost money.
8. **Cost per 1,000 founders?** $0 zero-key; ~$6/mo self-host (assumed); Bouncer $35; ZeroBounce ~$58.50; Hunter $49. Prices from official pages on 2026-12-06; hit/catch-all rates are assumptions.
9. **What's the DoH call exactly?** `GET cloudflare-dns.com/dns-query?name=<domain>&type=MX` (fallback `dns.google/resolve`), only on click, CSP allows only those hosts.
10. **Security?** CSP, escape-by-default templating (hostile CV test in e2e), allowlisted static server, no secrets.
11. **Legal/ethical?** Only public sources, no LinkedIn scraping, DPDP considerations for founder personal data, test-send only, opt-out idea. Not legal advice.
12. **Why only 22 startups?** Dated public programme lists with a source per field beat a big unsourced list; the build script is repeatable. Say the number; don't inflate. Know the rule difference: Google cohort filtered by demo interests, Surge by India HQ only.
13. **What would you do with another week?** More sources; verifier integration; reply-outcome logging; Gmail OAuth with per-message approval and caps.
14. **What did you not build?** Real sending, SMTP verification, hosted multi-user data, LLM drafts.
15. **What did the AI assistant do vs you?** [Fill honestly.] Be ready to explain parser, scorer, linter, and ladder line by line.
16. **What's wrong with the product?** Tiny sample; lexicon misses skills; score weights unfitted; template prose; localStorage only.
17. **How did you use the reference tool?** I didn't: paywalled; I didn't sign up or pay. I compared public descriptions of adjacent tools.
18. **You couldn't find emails. What now?** Layered: public-source discovery table, pattern inheritance from any published colleague address, MX provider check, then the SMTP RCPT probe (no DATA, catch-all control, greylist-aware). Real founder addresses are unverified because my build environment had no DNS/port 25 and I did not contact third-party servers; the probe is tested against a mock server and ready to run.
19. **Why not just buy a list?** Provenance and consent: purchased data can't be audited, and the brief is about method. Costs are in the Costs table.
20. **Why does the probe have a control address?** A catch-all domain accepts any recipient, so a random never-existing address tells us whether "accepted" means anything.
