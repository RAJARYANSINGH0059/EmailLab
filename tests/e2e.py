"""End-to-end browser test. Run: python3 tests/e2e.py (server must be on :5173).
Exercises the real UI, records console errors and failed network requests,
and saves screenshots to docs/screens/."""
import json, os, sys
from playwright.sync_api import sync_playwright

BASE = os.environ.get("BASE", "http://localhost:5173")
OUT = os.path.join(os.path.dirname(__file__), "..", "docs", "screens")
os.makedirs(OUT, exist_ok=True)
results, console_errors, failed = [], [], []

def check(name, cond, detail=""):
    results.append((name, bool(cond), detail))
    print(("PASS" if cond else "FAIL"), name, detail)

with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={"width": 1280, "height": 900})
    pg = ctx.new_page()
    pg.on("console", lambda m: console_errors.append(m.text) if m.type == "error" else None)
    pg.on("pageerror", lambda e: console_errors.append("pageerror: " + str(e)))
    pg.on("requestfailed", lambda r: failed.append(r.url))
    pg.on("response", lambda r: failed.append(f"{r.status} {r.url}") if r.status >= 400 else None)
    pg.on("dialog", lambda d: d.accept())

    pg.goto(BASE)
    pg.wait_for_selector("text=Your profile")
    check("lands on profile with empty state", pg.locator("text=No profile yet").count() == 1)
    pg.screenshot(path=f"{OUT}/01-profile-empty.png")

    # short input -> error, no crash
    pg.fill("#cvtext", "hi"); pg.click("#parse")
    check("short CV shows an error", "too short" in pg.inner_text("#parse-msg"))

    # demo CV -> extraction
    pg.click("#demo")
    pg.wait_for_selector("text=Review & edit")
    check("name extracted", pg.input_value("#f-name") == "Raj Aryan Singh")
    check("skills extracted", pg.locator("text=ESP32").count() >= 1 and pg.locator("text=Raspberry Pi").count() >= 1)
    check("4 projects extracted", pg.locator("[data-proj-role]").count() == 4)
    check("project role defaults to not confirmed", pg.input_value("#role-0") == "unspecified")

    # manual edits persist
    pg.fill("#f-roles", "Full-stack intern, embedded engineer"); pg.press("#f-roles", "Tab")
    pg.fill("#f-loc", "Bengaluru, Delhi"); pg.press("#f-loc", "Tab")
    pg.select_option("#role-0", "individual")
    pg.fill("#f-email", "myself@gmail.com"); pg.press("#f-email", "Tab")
    pg.screenshot(path=f"{OUT}/02-profile-extracted.png", full_page=True)

    # discover
    pg.click("text=Find startups")
    pg.wait_for_selector(".company")
    n = pg.locator(".company").count()
    check("22 startups listed", n == 22, str(n))
    first = pg.locator(".company h3").first.inner_text()
    check("top result is an embedded/AI-dev startup", first in ("CraftifAI", "H2Loop AI", "Proxgy", "Aurassure"), first)
    scores = [int(x) for x in pg.locator(".score span").all_inner_texts()]
    check("sorted by score descending", scores == sorted(scores, reverse=True), str(scores[:5]))
    pg.screenshot(path=f"{OUT}/03-discover.png", full_page=True)

    # filters / search / empty state
    pg.fill("#q", "zzzz-nothing"); pg.wait_for_selector("text=No startups match")
    check("empty state on no match", True)
    pg.click("#reset-f"); pg.wait_for_selector(".company")
    pg.fill("#q", "fintech" );
    pg.fill("#q", "firmware"); pg.wait_for_timeout(200)
    check("search narrows results", 0 < pg.locator(".company").count() < 22, str(pg.locator(".company").count()))
    pg.fill("#q", ""); pg.select_option("#sec", "cybersecurity"); pg.wait_for_timeout(200)
    check("sector filter works", pg.locator(".company h3").all_inner_texts() == ["Zeron"], str(pg.locator(".company h3").all_inner_texts()))
    pg.select_option("#sec", ""); pg.select_option("#sort", "name"); pg.wait_for_timeout(200)
    names = pg.locator(".company h3").all_inner_texts()
    check("sort by name", names == sorted(names), str(names[:3]))
    pg.select_option("#sort", "score")

    # company
    pg.fill("#q", "CraftifAI"); pg.wait_for_timeout(200)
    pg.click(".company")
    pg.wait_for_selector("text=Why this match")
    check("company page shows founders w/ sources", pg.locator("text=Pratik Sharda").count() == 1 and pg.locator("a:has-text('Inc42')").count() >= 1)
    check("contact is Unavailable (no invented email)", pg.locator(".badge:has-text('Unavailable')").count() >= 1 and "@" not in pg.inner_text(".grid.g2"))
    check("score breakdown has 5 rows", pg.locator(".bar").count() == 5)
    check("disclaimer present", pg.locator("text=not a hiring or eligibility prediction").count() >= 1)
    pg.screenshot(path=f"{OUT}/04-company.png", full_page=True)

    # draft
    pg.click("a:has-text('Draft email') >> nth=0")
    pg.wait_for_selector("#d-body")
    body = pg.input_value("#d-body")
    check("draft greets founder by first name", body.startswith("Hi Pratik,"))
    check("draft uses user-confirmed individual role", "I built Trust-Tag" in body or "I built " in body, body[:200])
    check("draft cites a sourced company fact", "Google" in body or "Antler" in body or "embedded" in body.lower())
    check("provenance panel lists claims", pg.locator("text=Where each claim came from").count() == 1 and pg.locator(".ev .tag").count() >= 3)
    check("no lint warning on generated draft", pg.locator("#lint .callout").count() == 0)
    pg.screenshot(path=f"{OUT}/05-draft.png", full_page=True)

    # edit -> lint flags an invented number
    pg.fill("#d-body", body + "\nI increased revenue by 340% at a previous company.")
    pg.wait_for_selector("#lint .callout")
    check("lint flags invented claim numbers", "340%" in pg.inner_text("#lint"))
    pg.fill("#d-body", body + "\nHappy to share my GitHub.")
    check("lint clears when text is clean", pg.locator("#lint .callout").count() == 0)

    # test send: block startup domain, then allow self
    pg.evaluate("() => { const s=JSON.parse(localStorage.getItem('foundersignal.v1')); s.settings.selfEmail='ceo@craftifai.com'; localStorage.setItem('foundersignal.v1', JSON.stringify(s)); }")
    pg.reload(); pg.wait_for_selector("#d-body")
    pg.click("#d-test")
    check("test send blocked for a startup domain", pg.locator("#toast.show:has-text('startup domain')").count() == 1)
    pg.evaluate("() => { const s=JSON.parse(localStorage.getItem('foundersignal.v1')); s.settings.selfEmail='myself@gmail.com'; localStorage.setItem('foundersignal.v1', JSON.stringify(s)); }")
    pg.reload(); pg.wait_for_selector("#d-body")
    # the mailto: handoff is not a network request; the app records the test send before navigating
    pg.click("#d-save")
    pg.click("#d-test")
    pg.wait_for_timeout(500)
    pg.wait_for_selector("#d-body")

    # tracker
    pg.click("a[data-nav=tracker]")
    pg.wait_for_selector("table")
    check("tracker row exists", pg.locator("tbody tr").count() == 1, str(pg.locator("tbody tr").count()))
    check("tracker status test_sent", pg.input_value("select[data-st='0']") == "test_sent")
    pg.select_option("select[data-st='0']", "replied")
    pg.fill("input[data-note='0']", "Test note"); pg.press("input[data-note='0']", "Enter")
    pg.wait_for_selector("table")
    check("status + note update", pg.input_value("select[data-st='0']") == "replied" and "Test note" in pg.locator("table").text_content())
    pg.screenshot(path=f"{OUT}/06-tracker.png", full_page=True)

    # persistence across reload
    pg.reload(); pg.wait_for_selector("table")
    check("tracker persists after reload", pg.input_value("select[data-st='0']") == "replied")
    pg.click("a[data-nav=profile]"); pg.wait_for_selector("text=Review & edit")
    check("profile edits persist (roles, role=individual)", pg.input_value("#f-roles") == "Full-stack intern, embedded engineer" and pg.input_value("#role-0") == "individual")

    # export / import
    with pg.expect_download() as dl:
        pg.click("a[data-nav=tracker]"); pg.wait_for_selector("table"); pg.click("#x-json")
    path = dl.value.path(); data = json.load(open(path))
    check("JSON export has profile + tracker", data["profile"]["name"] == "Raj Aryan Singh" and len(data["tracker"]) == 1)
    with pg.expect_download() as dl2:
        pg.click("#x-csv")
    csv = open(dl2.value.path()).read()
    check("CSV export has header + row", csv.splitlines()[0].startswith('"company"') and "CraftifAI" in csv)
    open("/tmp/claude-0/export.json", "w").write(json.dumps(data))
    pg.evaluate("() => localStorage.clear()"); pg.reload(); pg.wait_for_selector("text=Nothing tracked yet")
    check("tracker empty state after clearing storage", True)
    pg.set_input_files("#x-imp", "/tmp/claude-0/export.json"); pg.wait_for_selector("table")
    check("import restores tracker", pg.locator("tbody tr").count() == 1)
    pg.set_input_files("#x-imp", files=[{"name": "bad.json", "mimeType": "application/json", "buffer": b"{nope"}])
    pg.wait_for_selector("#toast.show"); check("bad import rejected", "valid JSON" in pg.inner_text("#toast"))


    # email lab (DoH is mocked: the sandbox has no DNS; the app's own request shape is asserted)
    doh = []
    def fake(route):
        doh.append(route.request.url)
        route.fulfill(status=200, content_type="application/dns-json", body='{"Status":0,"Answer":[{"name":"x","type":15,"TTL":60,"data":"1 aspmx.l.google.com."}]}')
    pg.route("**/cloudflare-dns.com/**", fake)
    pg.click("a[data-nav=lab]"); pg.wait_for_selector("#lab-mx")
    check("lab lists inferred candidates only", pg.locator("#view .badge:has-text('Inferred, unverified')").count() >= 3)
    check("lab makes no network call until clicked", len(doh) == 0)
    pg.click("#lab-mx"); pg.wait_for_selector("text=Google Workspace")
    check("MX lookup sends only the domain", len(doh) == 1 and "name=craftifai.com" in doh[0] and "type=MX" in doh[0], str(doh))
    pg.screenshot(path=f"{OUT}/07a-email-lab.png", full_page=True)
    pg.fill("#ev-a", "x@y.com"); pg.fill("#ev-u", "http://insecure.example"); pg.click("#ev-add")
    check("evidence without https source rejected", "https" in pg.inner_text("#ev-msg"))
    pg.fill("#ev-u", "https://craftifai.com/contact"); pg.click("#ev-add"); pg.wait_for_selector("#lab-rm")
    check("evidence saved as Published only with source", pg.locator("#view .badge:has-text('Published personal email')").count() == 1)
    check("cost table has 5 approaches", pg.locator("#cm-out tbody tr").count() == 5)
    pg.fill("#cm-n", "100"); check("cost table recalculates", "$39" in pg.inner_text("#cm-out"))
    pg.evaluate("() => { const s=JSON.parse(localStorage.getItem('foundersignal.v1')); delete s.evidence; localStorage.setItem('foundersignal.v1', JSON.stringify(s)); }")

    # data page
    pg.click("a[data-nav=data]"); pg.wait_for_selector("text=Honest gap")
    check("data page shows counts", "22" in pg.inner_text("#view") and "49" in pg.inner_text("#view"))
    pg.screenshot(path=f"{OUT}/07-data-method.png", full_page=True)

    # mobile
    m = b.new_context(viewport={"width": 390, "height": 800}).new_page()
    m.goto(BASE + "/#/discover"); m.wait_for_selector(".company")
    check("mobile: no horizontal overflow", m.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1"))
    m.screenshot(path=f"{OUT}/08-mobile-discover.png")

    # xss safety: hostile CV text must not execute
    pg.click("a[data-nav=profile]")
    pg.fill("#cvtext", "<img src=x onerror=window.__xss=1> Evil Name\nEDUCATION\nB.Tech, Computing\nSKILLS\nPython <script>window.__xss=1</script>")
    pg.click("#parse"); pg.wait_for_timeout(300)
    check("hostile CV text is inert", pg.evaluate("window.__xss") is None)

    check("no console errors", not console_errors, "; ".join(console_errors[:3]))
    nf = [f for f in failed if "mailto" not in f]
    check("no failed network requests", not nf, "; ".join(nf[:3]))
    b.close()

failed_checks = [r for r in results if not r[1]]
print(f"\n{len(results)-len(failed_checks)}/{len(results)} checks passed")
json.dump([{"check": n, "pass": ok, "detail": d} for n, ok, d in results], open(os.path.join(OUT, "..", "e2e-results.json"), "w"), indent=2)
sys.exit(1 if failed_checks else 0)
