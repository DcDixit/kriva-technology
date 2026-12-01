# 11 · Analytics measurement audit (GA4 drop of 24–30 Nov 2026)

**Date:** 2026-12-01 · **Live site:** commit 8b656ca · **Scope:** the owner's 5-part brief (Search Console comparison, GA4 implementation audit, Vercel Web Analytics, Consent Mode, recommendations).
**Nothing was changed on the live site, in git, in Vercel, in GA4 or in the consent behaviour.** No commits. Every test hit to Google and Microsoft was intercepted locally, and every form submit was stubbed, so no data or email was sent.

**Labels:** **[V]** verified · **[C]** calculated from verified data · **[A]** assumption or judgement · **[U]** unavailable, with the access needed.

---

## 0. The answer in five lines

1. **[C] The GA4 drop is mostly measurement, not demand.** The comparison week (17–23 Nov) was **75% India**: 24 of 32 users, the office plus our audit crawls. The current week is gated by the opt-in banner, so GA4 only sees people who click Accept.
2. **[U] Whether organic search actually declined is still unknown.** Search Console is the only consent-free source, and there is still no API key or export on this machine. A tool is ready that produces the full comparison in one command once either arrives (§1).
3. **[V] The consent gate works exactly as designed** on all 68 pages. Nothing loads before Accept, Reject and withdrawal work, bots and flagged staff browsers are excluded, and form key events fire correctly after Accept.
4. **[V] One real measurement flaw:** a visitor who accepts on their *second* page is recorded with the wrong landing page and loses the Google source (it shows as internal/direct). Fixing it needs a legal decision (§2, F2).
5. **[A] Recommended architecture:** Search Console for search, a cookieless counter (Vercel Web Analytics) for total visits once legally cleared, GA4 + Clarity behind the existing banner for consenting visitors' behaviour, and the hello@ mailbox as the lead count of record. **Stay on Basic Consent Mode.** Advanced mode gives KRIVA no reporting benefit at this volume, and it would make the banner text untrue.

---

## 1. Search Console: 17–23 Nov vs 24–30 Nov

### 1.1 Status: [U] blocked on access

- No service-account key exists at `C:\Users\Admin\.kriva\google-sa.json`, and `KRIVA_GOOGLE_SA_KEY` is not set (checked 2026-12-01). `seo/google/data/` is empty.
- Without it, clicks, impressions, CTR, position, country, page and query comparisons cannot be produced honestly. No figures are estimated here.

### 1.2 Two ways to unblock (either one is enough)

| Route | What the owner does | Then |
|---|---|---|
| **A · Export (fastest, no setup)** | Search Console → Performance → Search results → **Date → Compare → Custom**: 24 Nov–30 Nov 2026 *compared to* 17 Nov–23 Nov 2026 → **Export → Download CSV** → unzip into `seo/google/data/gsc-export-2026-11-30/` | `node seo/google/compare-weeks.cjs --export=seo/google/data/gsc-export-2026-11-30` |
| **B · API (repeatable)** | Save the service-account key at `C:\Users\Admin\.kriva\google-sa.json` (outside the repo). Add the service-account email as a user on the Search Console property and as Viewer on GA4 property 552202890 | `node seo/google/check-access.cjs` then `node seo/google/compare-weeks.cjs` (also pulls the GA4 week comparison by channel, country/city, landing page and event) |

`seo/google/compare-weeks.cjs` is new, read-only, and writes only to the git-ignored `seo/google/data/compare-<date>/`. It outputs totals, then date, country, device, page and query tables with change columns, plus a "notable movers" list. Both routes were tested: the export route on a synthetic export, and the API route, which stops with a clear message when there is no key.

**Data freshness:** Search Console's final data lags 2–3 days. By 3 Dec, 30 Nov is final. Route B with `--fresh` includes preliminary days, labelled as such.

### 1.3 What we can and cannot say without Search Console

- **[C] GA4 "Organic Search" sessions fell from about 17 to 10 (−41%).** This was the smallest drop of any channel. Direct fell from about 32 to 2. But GA4 organic is gated by consent, so it can't tell us whether Google traffic fell.
- **[A] How to read the Search Console result when it arrives:**
  - Flat or rising **impressions** mean Google visibility did not decline, whatever GA4 shows.
  - At 1–10 clicks a week, a change of ±3 clicks is noise. Judge trends over 4+ weeks.
  - Check whether **India** is a large share of clicks. If it is, part of "organic" is likely the team searching for the brand.

---

## 2. GA4 and Clarity implementation audit

### 2.1 How it works today [V]

- **Head snippet** (inline, all 68 pages + 404):
  - Sets Consent Mode defaults to all-denied.
  - Reads the internal flag (`?kriva_internal=1` → `localStorage.kriva_internal`).
  - Defines `krivaLoadAnalytics()`, which injects gtag.js (G-FHG12KTF8C) and Clarity (yjj9g3gojt) **only when called**.
  - Google signals and ad personalisation are off.
- **`shared/consent.js`:**
  - Shows the banner until the visitor makes a choice, and stores it in `localStorage.kriva_consent`.
  - **Accept** calls the loader and sends Clarity `consentv2`.
  - **Reject** loads nothing.
  - **"Cookie settings"** in the footer reopens the banner. Withdrawal disables GA, deletes the `_ga*`/`_cl*` cookies and reloads.
  - Automated browsers and GPC never load.
- **`shared/analytics.js`:** every custom event also checks consent, GPC and the internal/bot flag before sending.
- **The live files match the repo exactly:** consent.js, consent.css, analytics.js, chrome.js, page-inquiry.js and contact-x.js are byte-identical apart from line endings.
- **[V] All 68 sitemap pages are consistent:** each has the snippet, consent.js, analytics.js, consent.css and the consent default. No third-party script, iframe, font or preconnect loads before consent. The Cal.com embed is dormant because no `data-cal-link` is set.

### 2.2 Browser test matrix [V]

Tool: [seo/audit/live-consent-audit.cjs](../../../seo/audit/live-consent-audit.cjs) runs against the live site with the real gtag.js and Clarity. All data hits were answered locally (204), and `/api/inquiry` was stubbed. Raw results: [data/consent-audit-2026-12-01.json](data/consent-audit-2026-12-01.json).

| # | Scenario | Result |
|---|---|---|
| A | Visitor ignores the banner, browses 2 pages | Banner stays on every page. **No gtag.js, no Clarity, no hits, no cookies.** ✅ as designed |
| B | Accept on the landing page (came from Google), click to /pricing, reload, open new tab | `page_view` carries `dr=google.com` and session start ✅. Next page, reload and new tab are all tracked with no banner ✅. Cookies are `_ga`, `_ga_FHG12KTF8C`, `_clck`. Consent signal `gcs=G101` (analytics granted, ads denied) ✅ |
| C | Came from Google, ignores the banner on page 1, **accepts on page 2** | The session starts on /pricing with `dr=krivatechnologies.com`. **The Google source and the real landing page are lost** ❌ (F2) |
| D | Reject, navigate, reopen via "Cookie settings", Accept | Reject persists across pages with nothing loaded ✅. Reopen works ✅. Accept then tracks ✅ |
| E | Accept, then withdraw (Reject in Cookie settings) | Page reloads, cookies are deleted, nothing reloads ✅. One `scroll` hit was sent *before* the withdrawal (a scroll caused by clicking the footer), which is correct |
| F1 | /contact fit-call form **after Accept** (API stubbed) | `form_start` → `fit_call_submit` → `generate_lead` → `form_submit`, each sent once with `dr=google.com` ✅ |
| F2 | Same form **without consent** | Visitor sees "Your inquiry was accepted"; **GA4 receives nothing** ⚠️ (by design, F3) |
| G | Browser with Global Privacy Control clicks Accept | Banner closes and "accept" is stored, **but nothing ever loads** ⚠️ (F4) |
| H | `?kriva_internal=1`, then Accept, then next page | Flag stored and URL cleaned. Nothing loads on any page ✅ |
| I | Automated browser (webdriver/headless) clicks Accept | Nothing loads ✅ |

### 2.3 Findings

| ID | Finding | Severity | Evidence |
|---|---|---|---|
| **F1** | The consent gate (Basic mode) works as designed on all pages; there is no pre-consent leakage. | ✅ | §2.1, tests A/D/E |
| **F2** | **Late Accept loses attribution.** gtag.js reads `document.referrer` and the URL only when it loads. If a visitor accepts on page 2+, GA4 records the session as starting on that page with an internal referrer, so a Google visit becomes direct or self-referral and the landing-page report is wrong. Some of the high "Direct" share before 22 Nov was office traffic, but from 22 Nov this flaw adds to Direct too. | **Medium** | Test C |
| **F3** | **GA4 cannot be the lead count.** A visitor who never accepts and sends a form gets the success screen, and the email is sent, but GA4 records nothing. GA4 `generate_lead` is a *consenting-leads* metric only. | **High (for reporting)** | Test F2 |
| **F4** | **GPC visitors who click Accept get no feedback.** The banner closes and "accept" is stored, but GPC (correctly) keeps analytics off. This is privacy-correct; only the UX is unclear. | Low | Test G |
| **F5** | **Internal traffic is only excluded per browser.** `?kriva_internal=1` works and persists, but every staff browser and phone must visit it once, and it is lost if site data is cleared. Last week 3 of the 4 GA4 users were in Ahmedabad: either flagged browsers are missing or these were genuine visitors. GA4's own IP filter state is unknown. | **Medium** | Test H, GA4 screenshot, [U] GA4 Admin |
| **F6** | **The consent rate itself is unmeasured.** There is no way to know how many visitors see the banner vs accept, so the gap between GA4 and real traffic can't be sized. | Medium | design |
| **F7** | **[U] GA4 Admin configuration is unverified:** which events are marked as key events (should be **only** `generate_lead`, or `form_submit` and `fit_call_submit` double-count), internal-traffic filter (Testing vs Active), data retention, unwanted referrals, enhanced-measurement settings. Previous-period key events (now −100%) were probably QA submissions [A]. | Unknown | needs GA4 Admin screenshots or Viewer access |
| **F8** | Clarity loads only after Accept and receives `consentv2` (analytics granted, ads denied). It is removed on withdrawal. | ✅ | tests B/E |

### 2.4 Reading last week's GA4 screen with this in mind [C]

Previous-week values are worked out from the % changes on the owner's screenshots, so they are approximate (±1 from rounding).

| Metric | 17–23 Nov | 24–30 Nov | Note |
|---|---|---|---|
| Active users | ~32 | 4 | |
| …of which India | ~24 (75%) | 3 (Ahmedabad) | Office + audit crawl (18 Nov ≈ 125 views) + QA (20 Nov) |
| Views | ~254 | 18 | Home page alone ~115 → 6 |
| Sessions | ~61 | 14 | 14 sessions from 4 users means a few repeat visitors (likely team) [A] |
| Direct sessions | ~32 | 2 | Biggest fall, consistent with office/bot traffic disappearing |
| Organic search sessions | ~17 | 10 | Smallest fall. See §1.3 |
| AI assistant (chatgpt.com) | ~9 | 2 | |

The banner went live on 22 Nov, so the **previous** week was itself partly gated: 22–23 Nov already ran under the banner. Clean GA4 comparisons need **4 full post-banner weeks**, from 22 Nov to 20 Dec.

---

## 3. Vercel Web Analytics evaluation

### 3.1 Compatibility [V]

- **Stack correction:** the site is **not Astro**. It is static HTML deployed on Vercel (no framework, no bundler; `package.json` has only nodemailer plus dev tools). Vercel's plain-HTML setup applies: a small inline queue snippet plus `<script defer src="/_vercel/insights/script.js">`. No npm package is needed. [Vercel quickstart]
- It must be **enabled in the Vercel project (Analytics tab) first**, then the site redeployed.
- The script and its data endpoint are first-party (same domain). `vercel.json` has **no Content-Security-Policy**, so no header change is needed.
- Plain HTML gets **no route grouping**, which is fine because every page has its own clean URL.
- **Hobby plan:** 50,000 events/month (page views + custom events, pooled across projects). The reporting window is **1 month**. **Custom events are not available on Hobby** (Pro only). Over the limit, collection pauses after a grace period with no charge. [Vercel pricing] At KRIVA's volume, likely a few hundred to a few thousand page views a month, it fits comfortably [A].

### 3.2 Privacy and legal (for your reviewer, not conclusions)

- **What Vercel says it does:**
  - No cookies.
  - Visitors are identified by a hash of request data that is valid for one day, then reset.
  - No cross-site or cross-day tracking.
  - It claims to store nothing that could identify an individual. [Vercel privacy page]
- **EU/EEA (ePrivacy Art. 5(3)):** consent rules cover any storing of, or access to, information on the visitor's device, not just cookies. The EDPB's adopted Guidelines 2/2023 (v2, Oct 2024) take a broad technical view of this, including pixel- and URL-based tracking. **"Cookieless" does not automatically mean "no consent needed" in the EU.** Some regulators (e.g. France's CNIL) exempt audience measurement that meets strict conditions. **Reviewer question 1:** may Vercel Web Analytics run for EU/EEA visitors without consent?
- **UK:** the Data (Use and Access) Act 2025 added a PECR exemption for analytics used **solely for statistical purposes** to improve the site. Visitors must get clear information and a simple way to object. Secondary sources say it commenced in early 2026, but the dates differ. It may not cover providers that use the data for their own purposes. **Reviewer question 2:** does Vercel Web Analytics qualify, and does the current "Cookie settings" Reject satisfy the "simple means to object"?
- **US:** generally no consent requirement for first-party aggregate analytics. Disclose it in the privacy notice.
- **In every case:** the privacy page must name Vercel Web Analytics, and Vercel acts as a processor under its DPA.

### 3.3 Separating internal from genuine traffic

Reuse the **same** flag that GA4 already uses, so staff set it once for both tools:

```html
<script>
window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments); };
window.va('beforeSend', function (ev) {
  try {
    if (localStorage.getItem('kriva_internal') === '1') return null;   // staff browsers (?kriva_internal=1)
    if (localStorage.getItem('va-disable')) return null;               // Vercel's documented opt-out
    /* Only if the reviewer requires Reject to cover this tool too: */
    if (window.__KRIVA_VA_RESPECTS_REJECT && localStorage.getItem('kriva_consent') === 'reject') return null;
  } catch (e) {}
  if (navigator.webdriver === true || navigator.globalPrivacyControl === true) return null; // automation, GPC
  return ev;
});
</script>
<script defer src="/_vercel/insights/script.js"></script>
```

- Vercel's `beforeSend` hook returning `null` drops the event. This is documented for plain HTML via `window.va('beforeSend', fn)`. [Vercel package docs]
- **Preview deployments** (`*.vercel.app`): filter the dashboard to the Production environment [A].
- **Vercel's own bot filtering:** [U] not documented in what was checked. Confirm after a week of data.

### 3.4 Recommended approach

1. **Get the legal answers (Q1, Q2) first.** Until then, do not deploy Vercel Web Analytics for all visitors.
2. If both answers are yes: deploy the snippet above with Reject respected, and update the privacy page and banner wording in the **same** release.
3. If the EU answer is no: either keep Vercel Web Analytics behind the banner (it then adds nothing GA4 doesn't already give), or rely on Search Console + the mailbox until the geo-banner decision is made.
4. **Never** let it set cookies or storage of its own. Verify this in testing (§5.4).

---

## 4. Consent Mode: Basic vs Advanced

| | **Basic** (KRIVA today) | **Advanced** |
|---|---|---|
| Google tag before consent | **Not loaded** | Loaded on every page view, with consent states defaulted to denied |
| Data sent before / without consent | None | **"Cookieless pings"** to Google: page, referrer, timestamp, user agent, consent state (the request also exposes the IP) |
| What GA4 reports for non-consenters | Nothing | Nothing directly. Only **modelled** users/sessions, and only if the property is eligible |
| Modelling eligibility | n/a | ≥1,000 events/day with analytics denied for 7+ days **and** ≥1,000 daily users with analytics granted on 7 of 28 days, plus further undisclosed criteria. Applies to users/sessions, not to event counts [Google help] |
| KRIVA's position | — | Roughly **1,000× below** both thresholds [C], so **no reporting benefit** |
| Privacy | Strongest, and matches the banner text "Analytics stays off until you choose" | Data goes to Google before any choice. EU regulators commonly treat that as needing consent. **The current banner text would become untrue** |
| Required for KRIVA? | — | No. Google requires Consent Mode v2 signals mainly for ads features with EEA users, and KRIVA runs no Google Ads |

**Compatibility with the global banner [V/A]:** technically easy, because the head snippet already sets the denied defaults. The change would be to load gtag.js outside `krivaLoadAnalytics()`. But it contradicts the banner's promise and the 22 Nov owner decision. **Recommendation: stay on Basic.** Revisit only if traffic ever exceeds ~1,000 users a day and a reviewer approves pre-consent pings. **No change has been made to the consent decision.**

---

## 5. Recommendations

### 5.1 Recommended analytics architecture [A]

| Layer | Tool | Answers | Consent |
|---|---|---|---|
| 1 · Search demand | **Search Console** | Did Google visibility and clicks change? Which queries, pages, countries? | None needed (Google-side data) |
| 2 · Total visits | **Vercel Web Analytics** (after legal sign-off) | How many people actually visit, which pages, which referrers. Also lets us estimate the consent rate (GA4 users ÷ Vercel visitors) | Per reviewer (Q1/Q2) |
| 3 · Behaviour of consenting visitors | **GA4 + Clarity** (unchanged, Basic mode) | Journeys, CTA clicks, form starts, session recordings | Opt-in banner (as now) |
| 4 · Leads (count of record) | **hello@ mailbox** (each /api/inquiry email) | How many real inquiries, from which page/form | n/a (the visitor submitted it) |

### 5.2 Prioritised action plan

**A. Immediate: no code, no legal question (owner actions)**

| # | Action | Why | Effort |
|---|---|---|---|
| A1 | Export the Search Console week comparison (§1.2 route A), or install the service-account key (route B). Then run `compare-weeks.cjs` | Answers "did organic actually decline" | 10 min |
| A2 | Send screenshots of GA4 Admin → **Events/Key events**, **Data streams → Configure tag settings → Define internal traffic**, **Data filters**, **Data retention**, **List unwanted referrals** | Closes F7 (double-counted key events, internal filter state) | 10 min |
| A3 | Every team member opens `https://krivatechnologies.com/?kriva_internal=1` once on **each** browser and phone they use | Closes most of F5 | 5 min |
| A4 | Add a GA4 annotation "22 Nov 2026: opt-in banner live" and stop reading GA4 week-on-week until **20 Dec** (4 clean weeks) | Prevents false alarms like this one | 2 min |
| A5 | Count inquiries weekly in the hello@ mailbox (date, form, page). This is the lead KPI | F3 | 5 min/week |
| A6 | Do the outstanding self-submitted live form test (one labelled enquiry) | Delivery is still not proven end-to-end | 5 min |

**B. Legal-review items (do not build or deploy until answered)**

| # | Question for the reviewer | Unlocks |
|---|---|---|
| L1 | May Vercel Web Analytics (cookieless, daily hash) run without consent for EU/EEA visitors? For UK visitors under the DUAA statistics exemption? Must Reject also switch it off? | §3 deployment, Layer 2 |
| L2 | May the site keep the **first referrer and landing page in `sessionStorage` before consent** (no identifier, same tab only, deleted on tab close), and hand them to GA4 only if the visitor later accepts? | Fix for F2 (late-Accept attribution) |
| L3 | The open banner-scope decision (global vs UK/EEA-only). Note that the UK statistics exemption may change the UK side | US measurement in GA4 |
| L4 | Privacy page wording for whichever tools are approved | Required with L1/L3 |

**C. Development changes (proposed, not made; each needs approval before build and before deploy)**

| # | Change | Depends on | Files |
|---|---|---|---|
| D1 | Add the Vercel Web Analytics snippet (§3.3) to all 68 pages + 404, plus the privacy page text | L1, L4, Vercel Analytics enabled | head of every page, `kriva-privacy.html` |
| D2 | Late-Accept attribution: store `{referrer, landing}` on first page view in `sessionStorage`; on Accept, pass `page_referrer` and a `landing_page` event parameter to `gtag('config')` | L2 | head snippet, `shared/consent.js` |
| D3 | GPC feedback: if GPC is on, replace the Accept button text with "Your browser's privacy signal keeps analytics off" | none (UI wording only, but it's consent UI, so owner approval) | `shared/consent.js` |
| D4 | Hidden `landing_page` field in inquiry emails (from D2's stored value, sent only with the form the visitor submits) | L2 | form scripts, `api/inquiry.js` |

**Edit the head snippet safely.** `apply_chrome.cjs` must **not** be regenerated, because it would strip the consent code and other page changes (known trap). Use a targeted script that inserts one marked block and verifies a 68/68 + 404 diff.

**D. Future improvements**

- Measure the consent rate itself: a cookieless count of banner choices. Vercel custom events need Pro; an alternative is a tiny count-only endpoint.
- A GA4 Admin API read scope for the service account, so F7-type configuration checks become a script.
- Revisit Advanced Consent Mode only above ~1,000 users/day and with reviewer approval.

### 5.3 What to expect after A1–A6 [A]

Within a week: a definitive organic answer (A1), clean key-event configuration (A2), and an office-free GA4 (A3). GA4 numbers will still be low, because they count consenting visitors only, by design. Total-visit numbers arrive only with Layer 2 (L1 → D1).

### 5.4 Testing and deployment checklist (for D1–D4 when approved)

**Before deploy (local/preview)**
- [ ] Work on a branch from `main` (8b656ca). Never run `apply_chrome.cjs`.
- [ ] `node _qa_consent_runtime.cjs`: all checks pass (consent regression).
- [ ] `node seo/audit/live-consent-audit.cjs` adapted to the preview URL: scenarios A–I unchanged, plus for D2 scenario C now shows `page_referrer=google.com` and the true landing page.
- [ ] D1: `/_vercel/insights/script.js` returns 200. A page view posts to `/_vercel/insights/*`. **`document.cookie` and storage are unchanged by the script.** With `kriva_internal=1`, nothing is sent. With Reject (if L1 requires it), nothing is sent. With webdriver, nothing is sent.
- [ ] 68/68 sitemap pages + 404 contain the new block exactly once (crawl check as in §2.1).
- [ ] Privacy page text matches what actually runs.
- [ ] Lighthouse mobile stays 98–100 on /, /contact, /solutions/trucking-logistics.

> **Correction (2026-12-01, later):** test B's landing URL `/solutions/trucking` does not exist (the page is `/solutions/trucking-logistics`), so that scenario ran on the 404 page. The 404 page carries the identical analytics block, so the result stands. `seo/audit/live-consent-audit.cjs` now uses the real URL.

**Deploy**
- [ ] Owner's written approval of the exact diff.
- [ ] Rollback point recorded (current live commit).
- [ ] After deploy: rerun the live audit and the 68-page crawl. Check Vercel Analytics shows the first visits, and GA4 DebugView with `?ga_debug=1`.

**After deploy (7 days)**
- [ ] Compare Vercel visitors against GA4 users to get the first consent-rate estimate.
- [ ] Confirm no unexpected cookies (browser devtools on a fresh profile).

---

## Sources (external)

- Vercel: [Web Analytics overview](https://vercel.com/docs/analytics) · [Privacy and compliance](https://vercel.com/docs/analytics/privacy-policy) · [Quickstart (plain HTML)](https://vercel.com/docs/analytics/quickstart.md) · [Package config / beforeSend](https://vercel.com/docs/analytics/package) · [Redacting data](https://vercel.com/docs/analytics/redacting-sensitive-data) · [Limits and pricing](https://vercel.com/docs/analytics/limits-and-pricing) · [Hobby plan](https://vercel.com/docs/plans/hobby)
- Google: [Behavioral modeling for consent mode](https://support.google.com/analytics/answer/11161109?hl=en-GB) · [Consent mode overview](https://developers.google.com/tag-platform/security/concepts/consent-mode) · [Consent mode reference](https://support.google.com/analytics/answer/13802165?hl=en)
- EU: [EDPB Guidelines 2/2023 on the technical scope of Art. 5(3) ePrivacy, v2 adopted 7 Oct 2024](https://edpb.europa.eu:443/system/files/2024-10/edpb_guidelines_202302_technical_scope_art_53_eprivacydirective_v2_en_0.pdf)
- UK: [GOV.UK: DUAA 2025 data protection and privacy changes](https://www.gov.uk/guidance/data-use-and-access-act-2025-data-protection-and-privacy-changes) · [Kennedys: DUAA commencement dates 2026](https://www.kennedyslaw.com/en/thought-leadership/article/2026/the-data-use-and-access-act-2025-commencement-dates-and-planned-guidance-for-2026) · [Lewis Silkin: UK data reform becomes reality (Feb 2026)](https://www.lewissilkin.com/insights/2026/02/09/uk-data-reform-becomes-reality-what-this-means-for-you-and-what-you-need-to-do-n-102mh5x)

## Files added in this phase (all untracked, nothing committed)

- `seo/google/compare-weeks.cjs`: week comparison (Search Console + GA4); API or UI-export route
- `seo/audit/live-consent-audit.cjs`: live consent/tracking scenario test (hits intercepted, forms stubbed)
- `.website-project/research/seo-growth-2026-11/data/consent-audit-2026-12-01.json`: raw test results
- this report
