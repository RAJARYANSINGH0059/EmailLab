# Test report
Run on 2026-12-06 in a Linux sandbox (Node 22, Python 3.13, Chromium via Playwright). Reproduce: `npm test`, `npm run validate-data`, `python3 tests/e2e.py` (server on :5173).

| Layer | Result |
|---|---|
| Unit (`node --test`) | 35/35 pass: weights sum, parser, evidence, determinism, ranking sanity, score breakdown, shared-background, empty profile, draft traceability, no invented commonalities, role wording, lint, email ladder, dataset audit (multi-source, nullable website, no invented emails), store, CSV, name normalisation, pattern candidates, MX classification, DoH lookup (success / NXDOMAIN / fallback / failure), evidence rules, cost model, pattern inheritance, SMTP probe against a local mock server (accept / reject / catch-all / greylist / unreachable / never DATA) |
| Dataset audit | OK: 22 startups, 49 founders, 0 published emails, 6 sources |
| Browser e2e | 47/47 pass (table below) |

**Not tested / limits of this evidence:** the SMTP probe against any real mail server (no port 25 here; by design no real founder domain was contacted), real DNS (sandbox has none; DoH is mocked at the network layer and the request URL is asserted), real mail-client handoff for `mailto:`, PDF CV upload via pdf.js (CDN not reachable in sandbox), browsers other than Chromium, accessibility audit beyond labels/aria-live, load testing (static app). No automated lint/type check is configured.

## Browser checks
| Result | Check |
|---|---|
| PASS | lands on profile with empty state |
| PASS | short CV shows an error |
| PASS | name extracted |
| PASS | skills extracted |
| PASS | 4 projects extracted |
| PASS | project role defaults to not confirmed |
| PASS | 22 startups listed |
| PASS | top result is an embedded/AI-dev startup |
| PASS | sorted by score descending |
| PASS | empty state on no match |
| PASS | search narrows results |
| PASS | sector filter works |
| PASS | sort by name |
| PASS | company page shows founders w/ sources |
| PASS | contact is Unavailable (no invented email) |
| PASS | score breakdown has 5 rows |
| PASS | disclaimer present |
| PASS | draft greets founder by first name |
| PASS | draft uses user-confirmed individual role |
| PASS | draft cites a sourced company fact |
| PASS | provenance panel lists claims |
| PASS | no lint warning on generated draft |
| PASS | lint flags invented claim numbers |
| PASS | lint clears when text is clean |
| PASS | test send blocked for a startup domain |
| PASS | tracker row exists |
| PASS | tracker status test_sent |
| PASS | status + note update |
| PASS | tracker persists after reload |
| PASS | profile edits persist (roles, role=individual) |
| PASS | JSON export has profile + tracker |
| PASS | CSV export has header + row |
| PASS | tracker empty state after clearing storage |
| PASS | import restores tracker |
| PASS | bad import rejected |
| PASS | lab lists inferred candidates only |
| PASS | lab makes no network call until clicked |
| PASS | MX lookup sends only the domain |
| PASS | evidence without https source rejected |
| PASS | evidence saved as Published only with source |
| PASS | cost table has 5 approaches |
| PASS | cost table recalculates |
| PASS | data page shows counts |
| PASS | mobile: no horizontal overflow |
| PASS | hostile CV text is inert |
| PASS | no console errors |
| PASS | no failed network requests |
Screenshots: `docs/screens/`.
