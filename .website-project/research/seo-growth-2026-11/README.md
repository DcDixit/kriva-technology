# KRIVA SEO recovery & growth investigation (Nov 2026)

One folder for the whole investigation. Started 2026-11-29. Live site = commit 8b656ca. **Nothing on the live site, in git history or in Vercel has been changed.** The only repo change is the approved `.gitignore` line `seo/google/data/`.

**Labels used in every file:** **[V]** verified · **[C]** calculated from verified data · **[A]** assumption or judgement · **[U]** unavailable, with the access needed.

## Deliverables

| # | Deliverable | Status |
|---|---|---|
| 01 | [Technical SEO audit](01-technical-seo-audit.md) | **Done** (independent part). Search Console items marked [U] |
| 02 | Search Console performance report | Waiting for the service account |
| 03 | GA4 traffic and conversion report | Waiting for the service account. Will split pre- and post-22 Nov (consent banner) |
| 04 | Page-level indexing report | Waiting for the service account (URL Inspection) + 2 UI screenshots: *Indexing → Pages* and *Settings → Crawl stats* |
| 05 | [Competitor analysis](05-competitor-analysis.md) | **Done** |
| 06 | [Keyword opportunity matrix](06-keyword-opportunity-matrix.md) | **Done, provisional.** Re-ranked once Search Console query data arrives |
| 07 | [External authority](07-external-authority.md) | **Done.** 6 owner confirmations listed in §4 |
| 08 | Prioritised recommendations | After 02–04 (provisional list below) |
| 09 | 30/60/90-day roadmap | After 02–04 |
| 10 | KPI framework | After 02–04 (the baseline comes from real data) |
| 11 | [Analytics measurement audit](11-analytics-measurement-audit.md) (GA4 drop 24–30 Nov, consent, Vercel WA, Consent Mode) | **Done 2026-12-01.** Search Console week comparison waits for an export or the key (`seo/google/compare-weeks.cjs` ready) |

## Scripts (all read-only; `seo/` is never deployed)

- [seo/google/check-access.cjs](../../../seo/google/check-access.cjs): checks Search Console and GA4 access.
- [seo/google/pull-baseline.cjs](../../../seo/google/pull-baseline.cjs):
  - **Search Console:** two 90-day periods, plus URL Inspection and sitemaps.
  - **GA4:** the same two periods.
  - **Writes to** `seo/google/data/<date>/`, which is git-ignored.
  - **Handles errors:** retries on 429/5xx and lists every failed call; it never fills in a missing value.
- [seo/audit/crawl-site.cjs](../../../seo/audit/crawl-site.cjs): crawls the live raw HTML into `data/crawl-*.{json,csv}`.
- [seo/audit/autocomplete.cjs](../../../seo/audit/autocomplete.cjs): pulls Google Autocomplete evidence into `data/autocomplete-*.json`.

## What the independent research shows (summary)

1. **[V] Technical SEO isn't the bottleneck.**
   - 68/68 pages are indexable, with self-canonicals, no duplicates and no thin pages.
   - Mobile Lighthouse scores 98–100, with LCP of 1.4–2.0 s and CLS of 0.
   - More technical polishing won't create enquiries.
2. **[V] Two broken signals about the business.**
   - The LinkedIn link on every page and in the schema returns 404. It was re-added on 22 Nov after being removed on 5 Nov.
   - All 68 sitemap `lastmod` dates are stale, and the date-from-git-commit method would make them wrong again.
3. **[V] No outside confirmation that Kriva exists.**
   - No LinkedIn, Clutch, GoodFirms or Crunchbase profile was found.
   - 0 of 6 client websites link back.
   - Brand searches return 6 other "Kriva" businesses.
4. **[V]/[A] Kriva is targeting the wrong battles.**
   - The custom-software head terms belong to big dev shops (Chetu, Matellio, Stfalcon…).
   - The website-design head terms belong to national agencies (WebFX, Thrive…).
   - The realistic opening is **long-tail industry website searches** (freight broker websites, car shipping websites, trucking/moving website examples), where results are weak and Kriva has **7 real client sites** to show.
   - Today those pages get the *fewest* internal links (8 vs 26–38).
5. **[V] Several existing articles target phrases Google doesn't even autocomplete.** Writing more of the same won't help.
6. **Conversion items so far (full report in 03/08):**
   - The only contact routes are email and the forms. There's no phone number and no calendar link, although the /contact H1 says "Book a fit call".
   - Form delivery is still unproven: Vercel keeps no logs, so the owner's own test enquiry is outstanding.
   - The 8 detailed case studies are "representative", while the real client work appears only as link-out cards.

## Provisional priorities (to be confirmed with Search Console / GA4 data)

| Priority | Item | Who |
|---|---|---|
| Critical | Confirm form delivery with one labelled test enquiry | Owner, 5 min |
| Critical | Connect Search Console + GA4, then run the page-level indexing report | Owner setup, then us |
| High | Fix T-01: create the LinkedIn page (or remove the link) | Owner, 1 h |
| High | Ask website clients for a brand credit link and a Clutch review; get permission for 2–3 real case studies | Owner |
| High | Internal links to the website-design pages (T-03) | Us, about 3 h, after approval |
| High | New pages: freight broker website design; car shipping / auto transport website (A3/A4) | Us, after approval |
| Medium | Accurate `lastmod` (T-02) | Us, about 2 h |
| Medium | Phone number and/or booking link on /contact | Owner decision |
| Low | T-04, T-05, T-06 | Us, in the next approved front-end pass |
