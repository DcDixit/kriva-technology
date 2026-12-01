# 07 · External authority and presence

Checked 2026-11-29. **Labels:** [V] verified · [C] calculated · [A] assumption/judgement · [U] unavailable.

**Starting point:** [docs/BUSINESS-PROFILES-KIT.md](../../../docs/BUSINESS-PROFILES-KIT.md) (6 Nov) has ready-to-paste text for Google Business Profile, Clutch, GoodFirms, LinkedIn and Crunchbase. Three items in it are still marked **[CONFIRM]**: street address and postcode, minimum project size or hourly rate, and others in §1.

## 1. Profile status

| Platform | What we checked | Status | Confidence |
|---|---|---|---|
| **LinkedIn company page** | `linkedin.com/company/kriva-technologies`, `/krivatechnologies`, `/kriva-technology` with a browser user agent; LinkedIn-only search | **Missing.** All three slugs return 404. Search finds only other companies (Kriva Tech Hyderabad, Kriva CBDA, Kritva) | [V] that these URLs don't exist. **Owner to confirm** there's no page under another slug |
| **Instagram** | `instagram.com/kriva_technology/` | **Exists** (HTTP 200). Linked from the footer and `sameAs` | [V] exists; content not reviewed |
| **Clutch** | Direct URL (Cloudflare blocked it); search limited to clutch.co | **Not found** | [A] probably missing. Owner to confirm |
| **GoodFirms** | `goodfirms.co/company/kriva-technologies` | **Missing.** Redirects to the GoodFirms homepage | [V] |
| **Crunchbase** | Search limited to crunchbase.com (direct URL blocked) | **Not found.** Only KriVa Inc. (Redmond fashion tech) and Kritva | [A] probably missing |
| **TechBehemoths** | Appeared in a domain search: `techbehemoths.com/company/kriva`, "managed by a user at a Gmail address" (the search engine's summary) | **Unknown: possibly an unclaimed duplicate or someone else's** | [U] Owner: is this yours? If not, ignore it. If it is, complete it or remove it |
| **Google Business Profile** | Can't be checked from outside | **Unknown** | [U] Owner to confirm. See eligibility below |
| **Product Hunt "Kriva"** | Brand search | A **different product** (an AI CFO) | [V]. Brand collision, not yours |
| **Backlinks from client websites** | Fetched the homepages of elite-one.us, keepmovingus.com, xtramilemovers.com, xmileautotransport.com, schwarzlogistics.com, fitnesskeepmoving.com (cascadiacollection.com blocks bots) | **0 of 6 mention or link to Kriva** | [V] for homepages. Inner pages not checked |

[U] **The overall backlink profile** (referring domains and their quality) needs Search Console → *Links*, or a backlink tool. It goes in report 02 once we have access.

## 2. Why this matters more than any on-page change [A]

- Google has **no outside confirmation that Kriva Technologies exists.** The brand searches return 6 other businesses with similar names [V].
- For a new domain, that missing outside confirmation, more than anything on the pages, keeps Kriva at the ~39–54 average positions found earlier.
- It also hurts conversion. The buyers in market B (custom software) check Clutch and LinkedIn before they get in touch, and right now one of those links is broken and the other doesn't exist.

## 3. Authority plan (genuine signals only, in order of value)

| # | Action | Why it's legitimate and valuable | Owner effort | Success measure |
|---|---|---|---|---|
| 1 | **Ask each real website client for a brand credit link** ("Website by KRIVA Technologies") in the footer or on a credits page, with plain brand text as the link, not keywords | These are **US trucking, moving and auto-transport domains**, the most relevant links Kriva could earn. A designer credit is a normal, editorial practice. Brand-name links avoid looking manipulative | 6–7 emails | Number of client domains linking (now 0 [V]). Search Console *Links* → top linking sites |
| 2 | **Create the LinkedIn company page** at `/company/kriva-technologies` (Kit §4), and link the founder's and team's profiles to it | Fixes T-01 without a code change. It's also the profile prospects check first | 1 h | URL returns 200. Followers. Referral sessions in GA4 |
| 3 | **Clutch profile + 3–5 verified reviews** from the same real clients | Clutch reviews rank in commercial results on their own (e.g. Rootquotient's freight brokerage review, see 05) and are what market-B buyers look for. Clutch verifies reviewers, so they're credible | Profile 2 h; each review needs a 15-minute client interview | Profile live; number of reviews; Clutch referral sessions |
| 4 | **Real case studies** for 2–3 of those client websites (scope, what was built, what you're *permitted* to say) | Replaces the trust gap left by the 8 "representative" case studies (C-01, still open). Doubles as content for keyword A2 (see 06) | Client approval, then about 3 h each to write | Pages indexed; impressions for "examples" searches; /work → /contact clicks |
| 5 | **Google Business Profile**, but only if eligible | GBP needs an address customers can visit, or a service-area business with a verifiable address. A profile in Ahmedabad helps Indian local search (not a target market), but it does confirm the entity and can hold reviews. **Don't use a virtual US address. It breaks GBP rules** | 1 h + postcard or video verification | Profile verified; brand searches show the knowledge panel |
| 6 | **GoodFirms** (one directory, with real content) | One reviewed directory adds confirmation. More than two or three directories adds nothing but noise | 1 h | Profile live |
| 7 | **Industry memberships**, after checking cost: for example, supplier or allied membership of a moving association (AMSA) or a state trucking association | Real industry listings and events. These are **paid memberships, not paid links**: the value is access to buyers, and any link is a side effect | Cost / ROI check first | Listing live; enquiries attributed |
| 8 | **Expert content in trade media** (e.g. a guest article in a trucking or moving publication about dispatch or quoting UX) | Earned editorial links plus reach with the exact buyers | 4–6 h per piece, plus pitching | Referring domains; referral sessions |

**Deliberately excluded:** bulk directory submissions, "top agencies" lists you pay to be on, link exchanges, PBNs, buying links, and fake or incentivised reviews.

## 4. Information only you can supply (needed for 2, 3, 5, 6)

1. Street address and postcode, or a decision not to publish one.
2. A phone number you're willing to publish (also relevant to conversion, see 08).
3. Founding year, team size range, minimum project size and hourly-rate band (Clutch and GoodFirms require these).
4. Which website clients you can name and contact, and the client contact for each.
5. Whether a LinkedIn page, Clutch profile or GBP already exists that we couldn't see.
6. Whether the TechBehemoths "kriva" profile is yours.
