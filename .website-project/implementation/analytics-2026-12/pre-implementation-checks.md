# Pre-implementation checks (owner's list, 2026-12-01)

**No code was changed for these checks.** They ran from a throwaway scratch script against the staged copies already built by `run-all.cjs` (ALL = D1+D2(all)+D3+D4; D2 = D2 undecided). Everything ran offline (`NETWORK outbound=0`). Raw results: [results/precheck-2026-12-01.json](results/precheck-2026-12-01.json).

## 1. GPC behaviour across navigation and consent interactions: ✅ consistent

| # | Scenario (browser sends Global Privacy Control) | Result |
|---|---|---|
| G1 | First page, no choice | Banner shown **with the D3 sentence (Option A)**. GA4, Clarity and Vercel all off |
| G2 | 3 more pages, still no choice | Same on every page. Nothing loads |
| G3 | Accept, then 2 more pages | Banner closes. Nothing loads. **No cookies.** Vercel dropped |
| G4 | Reopen "Cookie settings" | Banner shows the sentence again, with Accept marked |
| G5 | Switch to Reject there | Stored as reject. Nothing loads. No reload loop. No errors |
| G6 | Accept made in another tab | This tab still loads nothing |
| G7 | Late Accept with D2 | GA4 never loads, so the D2 entry is **never sent to Google**. It stays in the tab |

Already covered by the regular suites: C23 (existing consent test), D3-04…06 and INT-08.

**For the legal reviewer (Q3/L2b):**
- D2 still *stores* its tab-local entry in GPC browsers. That's harmless for GA4 (G7).
- With D4, though, it would appear in an inquiry email the GPC visitor sends.
- GPC signals "do not sell/share", and D4 is first-party use. The reviewer may still prefer D4 to skip GPC browsers. That would be a one-condition change, made only if requested.

**Note on design:** if a visitor clicks Accept while GPC is on and later turns GPC off, the stored "accept" applies from then on without asking again. This is current live behaviour, not changed by D1–D4. It is listed for Q0-b (consent lifetime).

## 2. UTM sanitisation, length limits and PII checks: ✅ with 2 refinements queued (not applied)

**Rules in the prepared D2 patch (browser), re-applied by D4 on the server:**
- Only `utm_source`, `utm_medium` and `utm_campaign` are kept.
- Each value is ≤60 characters, from a safe character set.
- A value is dropped if, decoded, it contains `@`/`%40` or 6+ consecutive digits.
- Paths are cut at 200 characters, and redacted if they match the same PII patterns.

| # | Input | Stored as | |
|---|---|---|---|
| U1 | normal source/medium/campaign | kept | ✅ |
| U2/U3 | 60-char value / 61-char value | kept / **dropped** | ✅ |
| U4–U6 | `jane@corp.com`, `jane%40corp.com`, double-encoded `%2540` | **dropped** | ✅ |
| U7 | `tel-447700900123` | **dropped** | ✅ |
| U8 | `+44-7700-900-123` (digits split by separators) | **kept** | ⚠️ gap |
| U9 | `bf-2026`, `x12345` (≤5 digits) | kept (intended; the check's expected order was wrong, not the behaviour) | ✅ |
| U10 | `<script>…` | **dropped** | ✅ |
| U11 | `a%0Ab` (encoded line break) | **kept as the literal text `%0A`** | ⚠️ minor |
| U12–U13 | `spring+sale`, `caf%C3%A9` | kept, encoded | ✅ |
| U14/U15 | malformed `%`, empty value | **dropped** | ✅ |
| U16 | duplicate `utm_source` | both kept | acceptable |
| U17/U18 | `UTM_SOURCE`, `utm_id/term/content` | **dropped** | ✅ |
| U19 | `john-smith-referral` | kept | known limit (names can't be detected by pattern) |
| U20 | 250-char path | truncated to 200 | ✅ |

**Queued refinements.** Not applied, per your "no further code changes". I'll fold them into D2/D4 at implementation time, with your OK, and add them as tests:

- **R-U8:** drop a value when it has **7+ digits in total** after removing spaces, `+`, `-`, `.`, `(` and `)`. That catches formatted phone numbers.
- **R-U11:** drop a value whose decoded form contains control characters (`%00`–`%1F`, `%7F`).

## 3. Vercel bot filtering and *unidentified* bots: ⚠️ limitation documented, no code

**What D1 does:** it drops automated browsers (webdriver flag), the same user-agent list GA4 uses (Lighthouse/PageSpeed, GTmetrix, Pingdom, PTST, HeadlessChrome, Googlebot, bingbot, AdsBot, Google-InspectionTool), GPC, staff and previews.

**What no browser-side rule can do:** detect a bot that runs JavaScript, hides the webdriver flag and uses a normal browser user agent.

| Bot type | GA4 today | Vercel (D1) |
|---|---|---|
| Doesn't run JavaScript (most crawlers, uptime pings, scrapers) | not counted | **not counted** (script never runs) |
| Declares itself (Lighthouse, Googlebot…) | not counted | not counted |
| Stealth headless browser, normal UA | not counted **unless it clicks Accept** (rare) | **counted** (no click needed) |

**Consequence:** Vercel visit totals should be read as an **upper bound**, while GA4 is a lower bound.

**Mitigations needing no code:**
1. Sanity-check Vercel weekly against Search Console clicks and GA4, looking for spikes from data-centre countries or cities and zero-referrer bursts.
2. Vercel's own bot handling: Vercel says little in public about Web Analytics bot filtering, so it is **[U] to confirm with Vercel**. Its Firewall offers managed bot rules; availability depends on plan **[U]**.
3. After 2–4 weeks of data, decide whether a code option is worth it. One example: count a page view only after a first human interaction or 3 seconds of visible time. That would cut stealth bots but **undercount quick visits**, so it's a trade-off for you to decide later, not now.

## 4. Offline testing limitation: what the offline suite can and cannot prove

| Proven offline | **Not** provable offline: needs controlled integration testing ([integration-test-plan.md](integration-test-plan.md)) |
|---|---|
| Our code passes the exact settings to gtag (`page_referrer`, `ignore_referrer`, `entry_page`). Wire-level parameters (`dr`, `ir=1`) were also observed once on 1 Dec with the real script, before offline mode | How **GA4 reports** these: session source/medium and landing page in Acquisition reports after processing (24–48 h) |
| Vercel `beforeSend` logic, against a stub that follows Vercel's documented contract | The **real Vercel script**, its data endpoint, dashboard counts and its own bot filtering |
| Consent behaviour (25 checks), banner text, storage, exclusions, form payloads, email rendering with a **fake mailer** | Real **email delivery**, Gmail rendering, spam filtering |
| Chrome (desktop engine) only | **Safari/iOS (ITP), Firefox (ETP), Brave (real GPC)**, Samsung Internet, real phones |
| Files served locally with the repo's rewrites | Vercel CDN caching (old cached pages next to new JS), headers, redirects, preview vs production hosts |
| Synthetic referrers set by the test browser | Real referrer policies of Google, Bing, LinkedIn and ChatGPT (most send origin only) |

## 5. Internal traffic instructions

For the team: [team-internal-traffic.md](team-internal-traffic.md). Your confirmation that every device has been flagged is one of the outstanding inputs.
