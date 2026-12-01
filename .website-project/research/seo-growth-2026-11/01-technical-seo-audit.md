# 01 · Technical SEO audit

Crawled 2026-11-29, live production = commit 8b656ca. Read-only, nothing changed.

**Labels:** **[V]** verified · **[C]** calculated from verified data · **[A]** assumption/judgement · **[U]** unavailable (needs Google data).

**Method.**
- **Raw HTML crawl** (what Googlebot fetches before rendering): [seo/audit/crawl-site.cjs](../../../seo/audit/crawl-site.cjs), starting from `sitemap.xml` and `/` and following every internal link. Data: [data/crawl-2026-11-29.csv](data/crawl-2026-11-29.csv), with the summary in `data/crawl-summary-2026-11-29.json`.
- **Lighthouse 12.8.2**, mobile lab profile, on the 9 commercial pages. Reports are in `data/lighthouse/`.
- **External link check:** 24 unique external URLs.
- **Previous audits**, not repeated: 18 Nov (`../site-audit-2026-11-18.md`), 23 Nov (`../international-seo-audit-2026-11-23.md`), 27 Nov (`../site-review-2026-11-27.md`).

---

## Verdict

**[V] The site is technically sound, and technical SEO is not why you're getting so few enquiries.**
- Every crawlability, indexability and on-page check passes on all 68 URLs.
- Mobile lab performance is 98–100.

The real technical problems are two broken signals about **who Kriva is** (LinkedIn and `sameAs`) and **when pages changed** (`lastmod`), plus internal links that point weight away from the pages that can actually win. Changes made only to raise an audit score are excluded on purpose (see "Not recommended").

## What passes [V]

| Check | Result |
|---|---|
| Sitemap URLs that return 200 with no redirect | **68 / 68** |
| Internal pages reachable by crawl but missing from the sitemap | **0** |
| Self-referencing canonical | **68 / 68** |
| `noindex` (meta or X-Robots-Tag) | **0** |
| robots.txt | Allows everything except `/api/`; declares the sitemap; the AI crawlers are allowed |
| Exactly one H1 | **68 / 68**; heading levels never skip |
| Duplicate titles / descriptions / H1s | **0 / 0 / 0** |
| Near-duplicate main content (5-word shingle overlap ≥ 25%) | **0 pairs** (the CA/AU 91% overlap found in Nov is gone) |
| Thin pages (< 300 words of main content) | **0**. Lowest: /terms 414; median 1,146; highest 2,796 [C] |
| JSON-LD | Parses on 68/68; Organization includes `logo` (added 28 Nov) |
| Images without `alt` | **0** |
| Click depth from home | Every page within 2 clicks |
| hreflang (6 market pages) | 7 tags each, reciprocal, x-default → /markets |
| Redirects | http→https, www→apex, `/x/`→`/x`, `.html`→clean, all 308; unknown URL → real 404 |
| Server response (raw HTML) | All under 331 ms from the crawl machine |

**Lighthouse (mobile lab) [V]**

| Page | Perf | SEO | A11y | LCP | CLS | TBT |
|---|---|---|---|---|---|---|
| / | 98 | 100 | 94 | 2.0 s | 0 | 100 ms |
| /contact | 100 | 100 | 97 | 1.5 s | 0 | 0 ms |
| /pricing | 100 | 100 | 97 | 1.4 s | 0 | 0 ms |
| /solutions/trucking-company-websites | 100 | 100 | 97 | 1.5 s | 0 | 0 ms |
| /solutions/moving-company-websites | 100 | 100 | 97 | 1.5 s | 0 | 80 ms |
| /solutions/trucking-logistics | 100 | 100 | 93 | 1.5 s | 0 | 10 ms |
| /services/crm-development | 100 | 100 | 96 | 1.5 s | 0 | 70 ms |
| /markets/us | 100 | 100 | 93 | 1.5 s | 0 | 0 ms |
| /insights/trucking-company-website-cost | 100 | 100 | 97 | 1.5 s | 0 | 0 ms |

[U] **Field Core Web Vitals** (real-user CrUX data) are almost certainly unavailable: the site has too little traffic for Chrome to publish them. Search Console's *Core Web Vitals* report will confirm. Lab data can't show the Ahmedabad → US round-trip that real US visitors experience, but Vercel serves from edge locations (the response header shows `bom1` from India), so [A] it's low risk.

---

## Findings

### T-01 · LinkedIn company page is linked from all 68 pages and from schema, but returns 404 — **High**
- **Problem.** Every page's footer and the Organization JSON-LD `sameAs` point to `https://www.linkedin.com/company/kriva-technologies`. That URL returns **HTTP 404** [V] (checked with a browser user agent; the `/krivatechnologies` and `/kriva-technology` slugs also 404).
- **Evidence.**
  - Commit 6157f72 (5 Nov, "Stop linking to social profiles that do not exist") removed these links.
  - Commit e52f35f (22 Nov, the Cursor migration) **put them back** [V, `git log -S`].
  - The Business Profile Kit (6 Nov) also says the page doesn't exist.
- **Business impact.**
  - [A] A B2B buyer checking out a new agency often clicks LinkedIn first. A dead link right after "book a fit call" hurts trust at the moment of decision.
  - For Google, `sameAs` is how it ties an organization to its profiles. A dead `sameAs` gives it no confirming signal, on a brand that already gets confused with Kriva Tech, Kritva and KriVa Inc. ([C] 6 lookalike companies turned up in brand searches; see 07).
- **Fix.**
  - Preferred: create the LinkedIn company page at exactly that slug, using the Business Profile Kit text. No website change is then needed.
  - Otherwise: remove the footer link and the `sameAs` entry until the page exists.
- **Effort.** Owner: 1 h to create the page. Code: about 30 min if removing.
- **Success criteria.** The URL returns 200. A crawl shows 0 broken external links (other than sites that block bots). The URL Inspection "rich results / structured data" view shows no errors.

### T-02 · Sitemap `lastmod` is wrong on 68/68 URLs, and the generator's method would make it wrong again — **Medium**
- **Problem.** `sitemap.xml` is a committed file that was last regenerated on 24 Nov. Since then, 68 of 68 page files have changed, so every `lastmod` is out of date [V].
  - Example: `/` says 2026-11-19, `/pricing` says 2026-11-19 (prices changed 28 Nov), and `/contact` says 2026-11-14.
- **The deeper issue.** [shared/site.js](../../../shared/site.js) `lastmodFor()` uses the file's **last git commit date**. The most recent commit to every page is 8b656ca, the site-wide logo-schema change. Regenerating now would therefore stamp **all 68 pages as changed on 2026-11-28**, although none of their visible content changed [V/C].
  - Google says it uses `lastmod` only when it is "consistently and verifiably accurate". Sitewide false updates teach it to ignore the field [A, per Google's sitemap documentation].
- **Business impact.**
  - [A] On a new, low-authority domain, Google crawls sparingly. Accurate `lastmod` is one of the few levers that get changed commercial pages (pricing, solutions) recrawled sooner.
  - [U] Whether this has actually delayed recrawls shows up in URL Inspection `lastCrawlTime` compared with commit dates, once access is granted.
- **Fix.**
  - Base `lastmod` on a hash of each page's **main visible content**, not on the commit date. Keep a small `content/lastmod.json` map.
  - Run the generator as part of the pre-deploy check (the existing `_seo_guard.cjs` is the natural place) so the sitemap can't go stale.
- **Effort.** About 2 h, plus tests.
- **Success criteria.**
  - Search Console *Sitemaps* shows a "Last read" date after deploy.
  - Changed pages show a `lastCrawlTime` within about 7–14 days of their real change date ([A] that's a target to measure against, not a promise).

### T-03 · Internal links favour the pages least likely to win — **High (strategic)**
- **Problem.** "Contextual inlinks" means links from inside other pages' main content, not the header or footer [C]:

| Page | Contextual inlinks |
|---|---|
| /solutions/trucking-company-websites | 8 |
| /solutions/moving-company-websites | 8 |
| /insights/trucking-company-website-cost | 3 |
| /insights/moving-company-website-features | **2** |
| /solutions/accounting-integrations | 33 |
| /services/crm-development | 30 |
| /solutions/saas | 26 |
| /solutions/trucking-logistics | 38 |

- **Business impact.** [A] Internal links are the main ranking signal a site with no backlinks controls. Today they push weight towards markets B and C (custom software and SaaS), where Kriva can't win yet (see 05), and away from market A (industry websites), where it can.
- **Fix.** After the keyword matrix is approved, add 10–20 relevant in-content links to the website-design pages from:
  - /work (the real client website cards),
  - /pricing (the website tier),
  - /services/web-development,
  - /solutions/trucking-logistics and car-transportation,
  - the trucking and moving articles.

  No new pages are needed for this step.
- **Effort.** About 3 h.
- **Success criteria.** Contextual inlinks reach ≥ 20 for the 2 solution pages and ≥ 8 for the 2 articles (re-crawl). Within 8–12 weeks, Search Console impressions for their queries rise against the baseline.

### T-04 · JavaScript string on /contact read as a link — **Low**
- **Problem.** Line 901 of [kriva-contact.html](../../../kriva-contact.html) builds a mailto link inside an inline script: `'…href="' + inquiryMailto(payload) + '"…'`. A raw-HTML parser reads this as a link to `/'%20+%20inquiryMailto(payload)%20+%20'`, which returns 404 [V].
- **Business impact.** [A] None for users. Google sometimes requests URL-like strings from scripts, so it may show up as a "Not found (404)" entry in Search Console. [U] We'll check this once we have access.
- **Fix.** Build the element with `document.createElement` / `setAttribute` rather than concatenating HTML. Effort: 15 min.
- **Success.** The crawler no longer reports it, and Search Console shows no such URL.

### T-05 · `http://www` takes two redirect hops — **Low**
`http://www.krivatechnologies.com/pricing` → `https://www.…/pricing` → `https://krivatechnologies.com/pricing` [V]. Google follows chains up to 10 hops, so the only impact is a little wasted crawl. Fix it with a single Vercel domain redirect rule when deployment changes are next approved.

### T-06 · Minor accessibility items flagged by Lighthouse — **Low**
- `link-in-text-block` on 9/9 pages: links inside text are distinguished by colour alone.
- `color-contrast` on /, /markets/us and /solutions/trucking-logistics.
- `aria-allowed-role` on /contact and /services/crm-development.

These aren't ranking factors. They're worth fixing together in one pass with the other approved front-end changes. Effort: about 2 h.

### T-07 · hreflang across market pages that aren't translations — **Watch**
- **What we see.** The six /markets/* pages carry a reciprocal en-us / en-gb / en-de / … cluster [V]. hreflang is meant for *equivalent* pages in different locales, while these pages have deliberately different content.
- **Why it's only a watch item.** [A] This isn't harmful by itself, but Google may treat the pages as alternates and show one in place of another.
- **What to check.** [U] Once we have access, query the country-by-page data in Search Console. If /markets/uk earns impressions in the US, or the reverse, consider removing the cluster. No action until then.

## Not recommended (would only raise audit scores)

- **Shortening the 4 titles that run 61–63 characters** (/markets/de, freight-broker-software, accounting-integrations, dispatch-software-cost). Google cuts titles by pixel width, not character count, and changing titles now would also break the "title freeze" agreed on 19 Nov.
- **Pushing Lighthouse from 93–97 to 100.**
- **Adding more schema types.**
- **Adding `width`/`height` to images.** CLS is already 0.

## Needs Google data to finish [U]

- Index status, last crawl date and Google's chosen canonical for each URL. This goes in 04-page-level-indexing (`seo/google/pull-baseline.cjs`).
- Page indexing report counts, crawl stats, and any 404s Google has found, including T-04. These are screenshots from the Search Console UI.
- Field Core Web Vitals.
- Whether hreflang causes the wrong country page to show (T-07).
