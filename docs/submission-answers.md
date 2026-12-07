# Tally answers (copy-paste). Fill the [brackets] yourself. NOT submitted.

**Link to your tool:** https://foundersignal-wmt4.onrender.com  (first load may take a few seconds; setup steps are in the README)

**GitHub repository link:** https://github.com/RAJARYANSINGH0059/EmailLab

**Methodology Doc (open to anyone with the link):** [paste Google Doc link: create a Google Doc, paste `docs/methodology.md`, Share → Anyone with the link → Viewer]

**Startup database: how many, how sourced, how did you decide you'd want to work at them?**
22 India-headquartered startups and 49 founders, from 46 companies reviewed across two public accelerator cohorts: Google for Startups Accelerator India 2026 (official announcement plus Inc42) and Peak XV Surge 12 (Inc42 plus YourStory). Every company fact, signal and founder name links to a dated source; a script fails the build if any fact lacks one. 24 companies are excluded with a visible reason (non-India HQ, or required fields missing from the source). Honest limits: still a small sample from two programmes; zero published founder emails exist in those sources; the Google cohort was filtered by my interests (AI, dev-tools, fintech, IoT/embedded) while the Surge additions were filtered only by India HQ. "Want to work at" is not a score I can verify, so the app ranks networking relevance (sector, skills/projects, funding or programme signals, location) with evidence per point, not hiring probability.

**How would you find founder emails, check them, and what per 1,000 founders?**
Climb an evidence ladder and never skip a rung. (1) Public sources: company contact/press pages, the founder's own site or talks, package-registry and paper author lines. (2) Pattern inheritance: if anyone at the domain published their own address, that company's naming convention reorders the guesses. (3) MX check over DNS-over-HTTPS (provider, dead or null-MX domains). (4) SMTP RCPT probe against the domain's own server with a random control address to expose catch-alls; it never sends DATA, so nothing is delivered. Guesses stay "Inferred, unverified" until a public source or a probe result raises them; accepted never means delivered. Cost per 1,000 founders (vendor prices read 6 Dec 2026, assumptions labelled in-app): $0 for public sources and DNS; about $6/month for a self-hosted verifier (assumed VPS with port 25 open); Bouncer about $35, ZeroBounce about $58.50, Hunter about $49 for the vendor route. I have not verified any real founder address: my build environment had no DNS or port 25 and I did not contact third-party servers. The probe is tested against a local mock mail server. [Add your own measured sample if you ran one.]

**Which AI tools did you use, and how?**
Claude (Anthropic) as a coding and writing assistant: scaffolding the app, writing tests, drafting docs, and researching sources and vendor pricing. The product itself uses no AI model and no API key: CV parsing, ranking and drafting are rules and templates, and the draft metadata says so. [Add what you personally decided, reviewed and can explain: scoring weights, the confidence ladder, the safety rules.]

**What tech stack?**
Vanilla JavaScript ES modules, no framework or build step, no backend; localStorage (CV never leaves the browser); strict CSP; Node test runner (35 unit tests) and Python Playwright (47 browser checks); node `net`/`dns` for the SMTP probe; DNS-over-HTTPS for MX lookups; hosted as a static site on Render, source on GitHub.

**Optional: beyond this product, what would you add, and how would you shape the direction as a founder?**
Close the loop with outcomes: log replies in the tracker and fit the match weights and pattern priors on real results. Publish the dataset schema and validator so contributors can add records only with sources. Add a founder opt-out registry so outreach is respectful by default. Rank "warm paths" (shared events, open-source threads, alumni pages) ahead of cold email. Add Gmail sending only with per-message approval, daily caps and a suppression list. Direction: trust is the moat in cold outreach, so be the tool that can show where every address and claim came from.

**Portfolio:** [paste 3–5 links from your resume you can defend; state individual vs team. Resume-stated: Payment Truth, SemiRestore, ClaimTrail (team), PulseMesh. GitHub: github.com/RAJARYANSINGH0059]

**Approximately how many hours did you spend?** [your honest number]

**A bit about you**
- A show you like: [yours]
- Favourite protagonist and why: [yours]
- Top three shows: [yours]
- Anything else: [yours. Suggested only if true: "I'd rather ship a smaller thing I can fully explain than a bigger thing I can't. Every limitation of this build is written down in the repo."]
