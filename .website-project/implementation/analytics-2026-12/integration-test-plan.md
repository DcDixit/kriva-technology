# Controlled integration-testing plan (for approved changes only)

**Purpose:** prove on real infrastructure what the offline suite cannot ([pre-implementation-checks.md §4](pre-implementation-checks.md)). Each stage sends real requests to Vercel, Google, Microsoft and the mailbox, **so each stage needs your explicit go-ahead.** Your "no external transmission during testing" rule covers the offline suite. Integration stages are the controlled exception, one at a time.

## Ground rules

1. **One change per release**, in the agreed order: P0 text → D2 → D1 → D4. D3 ships with or after P0 once legal confirms. There are 48 hours of observation between releases.
2. **Privacy text first:** the matching privacy-page wording (P0–P3) goes live **in the same release or earlier** than the code it describes.
3. **Testers use a "test browser":** a browser **without** the internal mark (`?kriva_internal=0`), opening pages with `?ga_debug=1`.
   - GA4 then flags hits as debug traffic. They show in **DebugView**, and the *Developer traffic* filter keeps them out of reports, if Active (GA4 checklist item 3).
   - On previews, `?ga_debug=1` is also what lets GA4/Clarity/Vercel run at all.
4. **No real enquiries** except the single labelled D4 test, sent by you or with your OK.
5. **Rollback:**
   - **Vercel → Deployments → previous production deployment → Instant Rollback.** This takes seconds and needs no git.
   - Then revert the commit on a branch for the record.
   - The rollback deployment is noted **before** each release.

## Stages

| Stage | Where | What it proves | Data leaves the machine? | Approval |
|---|---|---|---|---|
| **S0** | Offline staging (done) | Code paths, consent unchanged, exclusions, privacy filters | No | — |
| **S1** | `vercel build` locally + `node verify-baseline.cjs` + `git diff` = patch | Production build includes the change exactly as reviewed | No. If `vercel build` first needs `vercel pull` (project settings), that contacts Vercel; skip it and use the offline staging serve instead unless you approve | Your OK to apply on a local branch |
| **S2** | **Vercel Preview** deployment of that branch (`*.vercel.app`) | Real CDN, headers, rewrites, caching, real browsers, real Vercel script (D1) | **Yes** (preview; analytics only with `?ga_debug=1`) | Your OK to **push the branch** (creates a preview only, not production) |
| **S3** | **Production release**, low-traffic window (early in the week, India daytime = US night) | Real referrers, GA4 processing, mailbox delivery | **Yes** | Your separate OK to merge/deploy |
| **S4** | 48 h observation | Reports, Vercel dashboard, no error spikes | Yes (normal operation) | — |

## Browser matrix (S2 and S3)

| Browser | Why | Must check |
|---|---|---|
| Chrome desktop | baseline | everything |
| Edge desktop | Chromium variant | banner, Accept/Reject, forms |
| Firefox desktop (Enhanced Tracking Protection) | blocks some trackers | site works when GA/Clarity are blocked. Consent unchanged |
| Safari iOS (ITP) | storage limits | D2 session storage, banner on a small screen |
| **Brave** (GPC on by default) | real GPC | D3 sentence (Option A), nothing loads after Accept |
| Chrome Android | real phone | banner layout, forms |

## Test cases per change

**Common to every release (S2 and S3):**
- **Banner and consent:** banner appears; Reject means nothing loads; Accept loads GA4 + Clarity; Cookie settings withdraw deletes cookies.
- **Errors and forms:** no console errors; the contact form validates.
- **Live audit:** `seo/audit/live-consent-audit.cjs` against the deployment. Hits are intercepted; this needs your OK because it contacts the live site.

| Change | S2 (preview) checks | S3 (production) checks | Pass criteria | Rollback triggers |
|---|---|---|---|---|
| **D2** | Land from a Google search result with `?ga_debug=1`, go to page 2, Accept → DebugView shows `page_view` with `page_referrer` google and `entry_page` | Same in production. After 24–48 h, Acquisition shows organic sessions landing on the right page. `entry_page` custom dimension (if registered) populated | Referrer and landing correct. No change for Accept-on-landing | Any GA hit before Accept. JS error. Banner missing |
| **D1** | Vercel Analytics enabled (after L1) → preview visit with `?ga_debug=1` → request to `/_vercel/insights/*`. **No cookies, no storage**. Staff-marked browser sends nothing. Reject sends nothing | Dashboard shows visits within minutes. Staff device check. Brave sends nothing | Counts appear. Exclusions hold | Cookie or storage set by the block. Errors. Counts implausible (>10× GSC clicks) |
| **D4** | Preview POST with `/api/inquiry` live → **one** labelled test enquiry from a test browser that arrived via a Google search | Same, once, in production. Check the hello@ email shows "First page this visit" and "Came from", and the auto-reply doesn't | Email rows correct. Form success unchanged | Form failure. Email layout broken. Rows in the auto-reply |
| **D3** | Brave: sentence shown; Chrome: banner text byte-identical | Same | Option A text exactly | Banner broken for anyone |

## Evidence kept per release

Deployment URL and ID, rollback target, screenshots of DebugView or the Vercel dashboard, live audit JSON, the test email (D4), and a short sign-off note. These go in `.website-project/implementation/analytics-2026-12/results/`.
