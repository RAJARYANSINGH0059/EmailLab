# FounderSignal: methodology

*Proofr Founding Full-Stack Tech Internship · Raj Aryan Singh · repo: https://github.com/RAJARYANSINGH0059/EmailLab · demo: [add hosted link]*
*Test status at submission: 35/35 unit tests, 47/47 browser checks, dataset audit OK. Details in `docs/test-report.md`.*

## Approach
**Problem as I framed it:** cold outreach to founders fails on two things, trust and relevance. Tools that blast templated emails to scraped addresses get ignored (or worse). So I optimised for *explainable relevance* and *honest data*, not volume.

**Core journey (built and tested end to end):** CV → editable profile → ranked startups with reasons → company page (sourced facts, founders, contact confidence) → traceable draft → test send to self → tracker.

**Product decisions that carry the design**
1. Every claim has a source or a CV line. If I can't trace it, it is not in the product.
2. A guessed email is a hypothesis, never a fact. It cannot be shown above "Inferred, unverified".
3. The app never contacts founders. Test sends go to your own address only; the guard blocks startup domains.
4. Deterministic, rule-based core. Same CV + same data = same output, so I can explain any score in an interview.

**Reference research (no sign-up, no payment).** The brief's reference tool (Mapped, mpped.com) is paywalled and I did not sign up or pay. I could not open its pages from my environment and **I have not watched its product video**, so my understanding of its workflow comes from the brief, not from the tool. I have not yet watched Mapped's product video, so my picture of its workflow comes from the brief and from public descriptions of similar tools, not from using it. I did read public descriptions of adjacent job-outreach tools (source: a comparison article published by one of them, Applier, so vendor-biased; plus a product page for DM the Boss):
| Tool | What it does (per public description) | What it does not tell you |
|---|---|---|
| Applier, Apply Ops, Warmada, Jobfinder AI, JAAP | find a contact, draft, send from your Gmail, follow-ups at ~3/7 days | how the email was found or how reliable it is |
| LoopCV | recruiter email + templates, sends from its own address unless you configure SMTP | email-finding method |
| JobCopilot, Jobright | credits to reveal manager contacts; you send | data provenance |
| DM the Boss | company + role + resume → likely decision-makers → AI draft → review → send via Gmail | where contact data comes from |
**Pattern:** every tool has a review-before-send step, and none documents its email-finding method or confidence. That is the gap I built into.

**If I built it as a company (beyond this assignment):** (a) data layer with per-field provenance and freshness, (b) a verification pipeline with explicit result states, (c) Gmail send via OAuth *only after* a user approves each message, with a daily cap, unsubscribe line and suppression list, (d) learn from reply outcomes to calibrate match score and pattern priors. I deliberately did not build (c): the brief says not to email real founders.

## Data sourcing
- **Sources used (4):** (a) Google India blog announcement of the Google for Startups Accelerator: India 2026 cohort (primary, 2026-07-08); (b) Inc42's write-up of that cohort (2026-07-09); (c) Inc42's list of Peak XV Surge 12 (plus Peak XV's Kello page and August AI's about page for two websites) (2026-09-29); (d) YourStory's Surge 12 article (2026-09-29), which corroborates six of the seven Surge companies kept. Accessed 2026-12-06. Also reviewed and *not* added: Accel Atoms AI cohort 2026 (5 startups; HQ not stated) and Antler India's cohort (6 named; no founders or HQ named).
- **Why this pool:** dated public programme announcements give an auditable base: 46 companies reviewed → 22 retained, 24 excluded, each exclusion with a stated reason in-app. Provenance over breadth.
- **Selection bias, stated plainly:** the Google-cohort exclusions (5) were filtered by the demo profile's interests; the Surge additions were filtered only by an India HQ (8 non-India HQs excluded). Rules differ by source and are documented in-app. Surge articles give no websites; two were found on a sourced page (Kello via Peak XV's portfolio page, August AI via its own site), the other five have none, so no Email Lab domain.
- **Record schema:** company facts and signals each carry `source_id`; founders carry `source_id`; titles not stated in a source are recorded as "title not stated", never guessed. Founder `background` is `null` everywhere because no source provides it.
- **Audit:** `scripts/validate-data.mjs` fails the build if any fact lacks a source, any `unavailable` contact has an address, or any published contact lacks a `source_url`.
- **Not done:** LinkedIn, mpped, paid databases, scraping behind logins. No mpped code, assets or data copied. Company websites were not fetchable from my environment, so no addresses were verified from them.
- **Growing it:** same pipeline over other public lists (accelerator cohorts, VC portfolio pages that permit access, government startup recognitions), each with `robots.txt`/terms checked and a dated source record. Realistic target with manual review: a few hundred records.

## Email-finding method
**Principle:** climb an evidence ladder; never skip a rung.
| Rung | Meaning | How it is earned |
|---|---|---|
| published_personal | founder published it themselves | human pastes address + public https URL (Email Lab) |
| published_generic | hello@/contact@ on the official site | same |
| third_party_verified | vendor says deliverable | requires a vendor run (not built; costed below) |
| smtp_accepted | domain's own server accepted the recipient, control address refused | `scripts/smtp-probe.mjs`, run by you with `--confirm` |
| domain_mx_checked | domain accepts mail | DNS-over-HTTPS MX lookup, domain name only, on click |
| inferred_unverified | pattern guess | top patterns from name + domain (`first`, `first.last`, `firstlast`, `flast`, `firstl`) |
| risky | verifier said unknown / catch-all | verifier result |
| unavailable | nothing permitted found | default |

**Pipeline per founder:** 1) domain from the *sourced* website; 2) MX check (Google Workspace / Microsoft 365 / Zoho / forwarding, null-MX, dead domain); 3) ranked hypotheses; 4) *pattern inheritance*: if anyone at that domain has published their own address, the company's naming convention reorders the candidates; 5) look for a public source (below); 6) optional SMTP probe; 7) record the rung reached.

**Discovery beyond the listing page (ranked by yield vs. risk; all public, none LinkedIn):**
| Source | What it gives | Risk / limit |
|---|---|---|
| Company site: contact, press, careers, `security.txt`, `humans.txt` | generic or named addresses | usually generic; some sites block fetchers |
| Founder's own site, blog, talk bios, podcast notes | personal address they chose to publish | low volume, high confidence |
| Package registries (npm/PyPI maintainer pages), arXiv/paper author lines, patents | addresses founders published for their own work | only for technical founders; check each is still current |
| Press releases and conference speaker pages | contact lines, PR agency addresses | often an agency, not the founder |
| Public DNS: DMARC `rua`, SPF includes, MX | which provider runs mail, sometimes a monitored company inbox | domain-level only |
| Pattern inheritance from any published colleague address | company naming convention | a hypothesis, still unverified |
| Warm paths (mutual events, open-source threads, alumni) | no email needed | slow, not scalable |
Excluded on purpose: LinkedIn scraping, commit-email harvesting, breach data, buying lists. GitHub's terms bar using harvested data for unsolicited outreach.

**SMTP probe (built, tested, not run on any real domain):** `scripts/smtp-probe.mjs` asks the domain's own mail server whether it would accept a recipient (EHLO → MAIL FROM → RCPT TO → QUIT). It never sends DATA, so no email is delivered. A random control recipient detects catch-all domains: if the control is accepted the result is `risky`, never `accepted`. Greylisting, timeouts and blocks are `unknown`, not rejections. Result rung: `smtp_accepted` (above MX-checked, below any published source or vendor). It must be run from a machine with outbound port 25 and needs `--confirm`; the default is a dry run.

**About a verified sample (honest):** my build environment had no DNS and no outbound port 25, and I did not contact any founder's mail server, so **no real founder address is verified yet**. What *is* verified: the probe logic against a local mock mail server (accept, reject, catch-all, greylist, unreachable, and "DATA is never sent"), the MX classifier against mocked DNS responses, and the evidence-upgrade rules. The next step is to run the probe on 5–10 domains whose owners publish addresses on their own sites, compare against those published addresses, and report the hit rate and unknown rate here. Until then, every contact in the product honestly reads Unavailable or Inferred, unverified.

**Verification limits:** SMTP verification cannot confirm catch-all domains, is often blocked on cloud hosts, can be greylisted, and "accepted" never means "delivered" or "read". Candidate order is a heuristic until calibrated on probe outcomes. **What I did not do:** no probing from the web app, no guess stored as fact, no vendor key in the repo. **Privacy:** founder names and addresses are personal data (India's DPDP Act applies); use public-source data only, minimise storage, honour opt-outs. Not legal advice.

## Matching and personalisation
Score (0–100) = sector 35 + skills/projects 30 + opportunity signals 15 + location 10 + shared background 10.
- **Sector:** stated interest = 1.0, inferred from your skills = 0.5; `min(1, sum/1.5)`.
- **Skills/projects:** a skill alias in the company's *sourced* description = 1.0; lexicon-related term = 0.6; ×0.8 if no project backs the skill; `min(1, total/4)`.
- **Signals:** funded +0.4, programme/incubated +0.3, founded ≥2021 +0.3 (only from sourced facts).
- **Location:** HQ matches stated preference 1.0; open to remote/any 0.5.
- **Shared background:** only a literal word-boundary overlap with a *verified* fact. Today this is usually 0, by design.
- Ties broken by name. The score is **networking relevance, not hiring probability**; target role isn't scored because I have no verified hiring data.

**Personalisation = constrained templates.** Each sentence is generated from a named fact (your education, a project that drove the match, a sourced company fact). Wording says "I built" only if you marked the project individual, "I worked with a team on" if team, else "I worked on". The provenance panel shows each claim's source. If you edit the text, a linter flags numbers, URLs and emails that appear in none of your facts. I cannot prove edited prose is true; I say so in the UI.

## Tools and AI used
- **In the product: no AI model, no paid API, no API key.** CV parsing, ranking and drafting are rules + templates. The draft metadata says `template-engine (rule-based, no LLM)`.
- **Free services:** Cloudflare and Google DNS-over-HTTPS (MX lookup, on click); pdf.js from jsDelivr (only if you upload a PDF).
- **AI used to build it:** Claude (Anthropic) as a coding and research assistant. Split of work, stated plainly:
  - **What I decided:** the assignment scope and priority order (working core journey, then auditable data, then the email method, then architecture and tests, then UI, then docs); the hard rules (never email real founders, no fabricated companies, emails or bios, guessed addresses never treated as verified, test sends only to myself, no LinkedIn or proprietary-database scraping, nothing copied from the reference tool, claims limited to what I can defend, individual versus team work kept distinct); not to sign up for or pay for the paywalled reference tool; to push on creative email discovery; and the approvals to publish the repo and the hosted site.
  - **What Claude generated, under those rules:** the code (parser, matching, draft engine, email lab, SMTP probe, tracker), the tests, the data research and extraction from the cited sources, the cost calculations from vendor pricing pages, and the first drafts of these documents.
  - **What this means for review:** I treat everything Claude produced as a draft I answer for. The scoring weights are judgement calls proposed during the build, not fitted values; the limitations section lists what is unproven.
- **Why not an LLM for drafts:** an LLM needs a key/cost, can invent commonalities, and makes provenance harder. A free local model or user-supplied key is a clean future extension behind the same fact-constrained interface.

## Tech stack and architecture
Static SPA: vanilla JS ES modules, no framework, no build step, no backend. `localStorage` persistence. Strict CSP meta tag. Node `--test` for units; Playwright (Python) for browser tests. Diagram: `docs/architecture.svg`.
**Why this shape:** zero cost, zero secrets to leak, the CV never leaves the browser (privacy by construction), deployable on any static host in seconds, and every behaviour is testable. **Trade-off:** no multi-device sync, no server-side sending/verification, no shared dataset updates. **When I'd add a backend:** Gmail OAuth sending, verifier queue, shared dataset refresh, accounts. Choice then: small Node/Postgres service; keep the same pure modules.

## Costs
**Now: $0.** Static hosting free tier; no keys; DNS lookups free.
**Founder-email discovery at 1,000 founders** (computed in-app, `src/emaillab.js`, prices from official pages on 2026-12-06; USD):
| Approach | ≈ Cost / 1,000 founders | Notes |
|---|---|---|
| Zero-key (this app) | $0 | only sourced addresses (assumed ~100 of 1,000); guesses stay unverified |
| Self-hosted Reacher | ~$6/month infra (**assumption**) | needs port 25; proxies at volume; catch-alls unknown |
| Guess top-3 + Bouncer | $35 (5,000-credit pack for 3,000 checks; $7/1k at that tier) | $8/1k at smallest pack |
| Guess top-3 + ZeroBounce PAYG | ~$58.50 | $39 for 2,000 listed; linear extrapolation is my inference |
| Hunter finder | $49 (Starter, 2,000 credits/month; 1 credit per found email, 0.5 per verification) | vendor database; provenance not auditable |
**Assumptions (not measured, adjustable in-app):** 10% published, 60% finder hit rate, 25% catch-all domains, top-3 patterns cover 70% of real addresses. Under those, guess+verify yields ≈ 525 confirmable + 100 published per 1,000 founders. Prices change; re-check before relying on them.

## Limitations and trade-offs
1. **Dataset is still small:** 22 startups, 49 founders, 4 articles from 2 programmes, 0 published emails. Founder titles/backgrounds unknown.
2. **Every contact starts Unavailable.** That is truthful, but the demo shows the *method*, not a full contact list.
3. **Filter bias:** exclusions reflect the demo profile's interests.
4. **Lexicon matching** misses skills it doesn't list; related-term weights (0.6, ×0.8) are judgement, not fitted.
5. **Score ≠ hiring chance.** No data on open roles or founder responsiveness.
6. **Template drafts** are traceable but less fluent than an LLM's.
7. **DNS ≠ mailbox.** MX confirms a domain accepts mail only.
8. **Cost model rests on labelled assumptions** and re-checkable vendor pages.
9. **Client-only:** data in one browser; clearing storage loses it (export JSON available).
10. **Test send** relies on your mail client via `mailto:`; the app cannot confirm it was sent.
11. **Reference tool not used:** I did not use Mapped; my comparison is from public descriptions.

## Beyond the product (brownie points)
- **Email Lab** with an evidence ladder and cost simulator (built).
- **Provenance panel + draft linter** to make personalisation auditable (built).
- **Reply-learning loop (idea):** log outcomes in the tracker, then fit match weights and pattern priors on real replies.
- **Open dataset contract (idea):** publish the schema + validator so contributors add records only with sources.
- **"Warm path" finder (idea):** rank by *public* shared contexts (event speakers, open-source repos, alumni pages) rather than guessed commonalities.
- **Founder opt-out registry (idea):** one-click suppression to make outreach respectful by default.

---
### Short note: database & founder-email approach (for the form)
Own DB: 22 India-HQ startups and 49 founders from two accelerator cohorts (Google India 2026, Peak XV Surge 12), every field source-linked and machine-audited; 24 exclusions disclosed with reasons. Founder emails: none published in sources, so all are Unavailable by default; the Email Lab checks MX over DNS, ranks pattern hypotheses labelled *inferred, unverified*, and upgrades an address only when a human attaches a public source URL. Verification via self-hosted Reacher or a paid verifier costs roughly $0–$59 per 1,000 founders under stated assumptions; no guess is ever presented as verified.
