# KRIVA Technologies website: cookie banner and analytics, questions for legal review

**Prepared:** 1 December 2026 · **For:** KRIVA's legal/privacy reviewer · **Site:** https://krivatechnologies.com
**Status:** nothing described in §3 is live. The owner has asked for written legal answers before any of it is built into the site.
This document describes facts and options. It does not give legal conclusions.

---

## 1. Background

- KRIVA Technologies (Ahmedabad, India) sells design and software services, mainly to the **US**, **UK** and **Germany/EU**, plus Australia, Canada and the UAE.
- The website is a static site hosted by **Vercel Inc.** (US). Enquiry forms are emailed through **Google Workspace/Gmail**.
- Analytics tools: **Google Analytics 4** (Google LLC) and **Microsoft Clarity** (session recording). No advertising tags, no Google Ads, no remarketing.

## 2. What is live today (verified in a browser on 1 Dec 2026, all 68 public pages)

| Topic | Current behaviour |
|---|---|
| Banner scope | Shown to **every visitor worldwide** (opt-in everywhere, not only UK/EU) |
| Before a choice | GA4 and Clarity are **not loaded at all**. No analytics cookie is set and no request goes to Google or Microsoft. No other third-party script, font or embed loads |
| Banner text | "Analytics stays off until you choose. Accept allows Google Analytics and Clarity. Reject keeps them off. Privacy" |
| Buttons | **Reject** and **Accept**, identical in size, colour and weight. No pre-ticked options. The banner doesn't block the page |
| Accept | GA4 (Google signals and ad personalisation **off**) and Clarity load. Cookies: `_ga`, `_ga_<id>`, `_clck`, `_clsk` |
| Reject / no choice | Nothing loads on any page |
| Changing your mind | "Cookie settings" link in every page footer. Withdrawal switches both tools off, **deletes their cookies** and reloads the page |
| How the choice is stored | Browser local storage key `kriva_consent` = accept/reject. **No expiry** (see Q0-b) |
| Global Privacy Control | If the browser sends GPC, neither tool ever loads, even after Accept |
| Staff and automated traffic | Never loaded for staff browsers (opt-in flag) or automated browsers |
| Privacy page | Describes GA4 and Clarity, but **doesn't mention the banner, the choice, Cookie settings or withdrawal** (see Q0-a) |

## 3. Questions

### Q0 · The existing banner and privacy page (no change to how the site behaves)

- **a. Privacy text.** Approve or amend the new section "Cookies and your choice" ([privacy-drafts.md §P0](privacy-drafts.md)). It describes exactly the behaviour in §2.
- **b. Consent lifetime.** The choice never expires. Should the site ask again after a fixed period (e.g. 6, 12 or 13 months)? The GA4 cookies last up to about 13 months in current browsers. Clarity `_clck` lasts 1 year.
- **c. Global opt-in.** The banner applies everywhere, including the US. Is that the position KRIVA should keep, or may it be limited to UK/EEA/Swiss visitors? The owner has not asked to change this. It is listed so the decision is recorded.
- **d. Transfers.** Google, Microsoft and Vercel are US providers, and the team is in India. Is the current transfer wording on the privacy page sufficient?

### Q1 · Proposal D2: keep the original source when a visitor accepts on a later page (owner's 1st priority)

- **Problem:** analytics only starts after Accept. If someone arrives from Google, reads a page, and accepts on the *second* page, Google Analytics wrongly records the visit as having started there with no source.
- **Proposal:** on the first page of a browser tab, the browser keeps two items in **session storage**. Session storage is local to that tab and deleted when it closes, and is never a cookie.
  1. **The website the visitor came from**, as its address only, e.g. `https://www.google.com`. There is no page, path or search terms. It is dropped entirely for IP addresses and company-internal hostnames.
  2. **The first page opened on KRIVA's site**, plus only the `utm_source`, `utm_medium` and `utm_campaign` tags if present. No advertising click IDs or other URL parameters are kept. Anything that looks like an email address or phone number is removed.
- **Use:** if, and only if, the visitor later clicks Accept, these two items are given to Google Analytics with that first page view. If the visitor rejects or makes no choice, they are never sent anywhere and vanish when the tab closes.
- **Not done:** no identifier, nothing for staff or automated browsers. **Option "undecided only":** the items are stored only while the visitor hasn't yet chosen. This is the proposed default.
- **Question L2a:** may the site store these two items in session storage **before** consent, for this purpose? If so, approve [privacy-drafts.md §P2](privacy-drafts.md).

### Q2 · Proposal D1: cookieless visit counting with Vercel Web Analytics (2nd priority)

- **Problem:** with opt-in, KRIVA cannot see how many people visit at all. Google Analytics only counts those who click Accept.
- **Proposal:** Vercel's own analytics.
  - **Vercel's description:** it sets **no cookies** and stores nothing in the browser. It tells visitors apart for one day using a value derived from the request, and that value resets daily. No tracking across days or websites. KRIVA sees totals only: pages, referring sites, country, device type.
  - **KRIVA's implementation:** the script is served from KRIVA's own domain. It is turned off for staff, automated browsers, GPC browsers and test sites. The proposed default also turns it off for visitors who click **Reject**.
- **Question L1:**
  - **a. EU/EEA:** may it run without prior consent? We understand ePrivacy Art. 5(3) can apply without cookies (EDPB Guidelines 2/2023).
  - **b. UK:** does it qualify for the statistics exemption added to PECR by the Data (Use and Access) Act 2025? Does Reject/Cookie settings count as the required simple way to object?
  - **c.** Must **Reject** switch it off (proposed default), or may it count everyone? If Reject covers it, should the banner text mention it? That would be a banner change needing the owner's approval.
  - **d.** Approve [privacy-drafts.md §P1](privacy-drafts.md).

### Q3 · Proposal D4: show the visit's source in KRIVA's internal enquiry email (3rd priority; depends on D2)

- **Problem:** many enquirers never click Accept, so KRIVA can't tell which channels produce enquiries.
- **Proposal:** when a visitor **sends an enquiry form**, the message to KRIVA's inbox also shows "First page this visit" and "Came from", using the same two items as Q1. The same filters are re-applied on the server. The visitor's own confirmation email is unchanged.
- **Implication:** for this to work for everyone, the two items must be kept for **all** visitors in that tab, **including those who clicked Reject**. They're only used if the visitor chooses to send an enquiry, and are stored with that enquiry under the existing retention wording.
- **Question L2b:** is this acceptable, given the Reject choice relates to "Google Analytics and Clarity"? Is a privacy-page notice enough ([§P3](privacy-drafts.md)), or should the form itself say so? An alternative is to limit it to visitors who did not reject.

### Q4 · For information only (owner decision, not legal)

- **D3:** browsers that send GPC would see one extra banner sentence explaining that analytics stays off even after Accept. No change for anyone else.

## 4. Decisions (to be completed by the reviewer)

| Item | Approve | Approve with changes | Reject | Notes / required wording |
|---|---|---|---|---|
| Q0-a privacy text P0 | ☐ | ☐ | ☐ | |
| Q0-b re-ask period | — | — | — | Period: |
| Q0-c banner scope (record only) | ☐ keep global | ☐ limit to UK/EEA/CH | | |
| Q0-d transfer wording | ☐ | ☐ | ☐ | |
| Q1 / L2a D2 (scope: undecided / all) | ☐ | ☐ | ☐ | |
| Q2 / L1 D1 (Reject: respected / not) | ☐ | ☐ | ☐ | EU: · UK: · US: |
| Q3 / L2b D4 | ☐ | ☐ | ☐ | |

*Technical evidence (browser tests, code diffs) is in the owner's workspace and is available on request.*
