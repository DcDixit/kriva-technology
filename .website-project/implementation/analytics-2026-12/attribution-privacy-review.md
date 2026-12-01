# Attribution privacy review: D2 (late-Accept attribution) and D4 (inquiry source)

**Reviewed:** 2026-12-01 · **Scope:** URL parameters, referrer information, personally identifiable information (PII), storage and onward sending.
**Result:** five risks found in the first draft, all mitigated in the prepared code and covered by tests. Residual risks are listed in §4 for the legal reviewer.

## 1. What is collected (after this review)

| Item | Taken from | Kept | Stored where / how long | Sent to | When |
|---|---|---|---|---|---|
| `r` referrer | `document.referrer` on the first page of a tab | **Scheme + hostname only**, e.g. `https://www.google.com/`. No path, query, port or user info. **Dropped** for IP addresses, single-label hosts (`intranet`) and internal suffixes (`.local .internal .intranet .lan .corp .home .test .example .invalid`) | `sessionStorage` of that tab; gone when the tab closes | GA4 (`page_referrer`), **only after Accept** and only on a late Accept. D4: the inquiry email | D2: after Accept. D4: when the visitor sends a form |
| `l` landing | `location.pathname` + query | Path (≤200 chars) + **only** `utm_source`, `utm_medium`, `utm_campaign` (≤60 chars each, safe characters only). **Dropped:** all other params, including `gclid`, `msclkid`, `gbraid`, `wbraid`, `utm_term`, `utm_content`. **Redacted:** any path or value containing `@`, `%40` or 6+ consecutive digits | same | GA4 (`entry_page` event parameter), only after a late Accept. D4: inquiry email | same |
| `g` flag | set by the code | "already applied", so the override is used once | same | nobody | — |

Not collected: no identifier, no timestamp, nothing for `?kriva_internal=1` or automated browsers. With D2 `--scope=undecided` (the default), nothing is stored once a consent choice exists.

## 2. Risks found and fixed

| # | Risk in the first draft | Why it matters | Fix | Proven by |
|---|---|---|---|---|
| 1 | **Ad click IDs kept** (`gclid`, `msclkid`, `gbraid`, `wbraid`) | Unique per-click identifiers that link a visit to an ad-platform record. KRIVA runs no ads, so they're pure risk | Removed from the allow-list | D2-09, D4-17 |
| 2 | **`utm_term` / `utm_content` kept; utm values unchecked** | `utm_term` can hold search keywords. Badly built email campaigns put addresses or names into utm values | Only source/medium/campaign kept; values with `@`/`%40` or 6+ digits dropped; safe-character set; ≤60 chars | D2-09, D2-18, D2-19 |
| 3 | **Referrer kept as an origin incl. port; IP and intranet hosts allowed** | `https://jira.acme.corp` or `http://10.0.0.5:8080` reveals an employer or private network | Hostname only; IP, single-label and internal-suffix hosts dropped | D2-21…24, D4-15, D4-16 |
| 4 | **Landing path unfiltered** | Anyone can open `/anything/john@example.com` (it serves the 404 page, which carries the snippet) | Paths with `@`/`%40`/6+ digits replaced by `/(redacted)` | D2-20, D4-15 |
| 5 | **Server trusted the browser's values** | A modified browser or a direct POST could put arbitrary text into the email | `api/inquiry.js` re-applies the same rules: strict URL shape, no IP/internal hosts, path + 3 utm params only, PII patterns dropped, HTML escaped | D4-11, D4-12, D4-15, D4-16, D4-17 |

**Already sound in the first draft:**
- Values are never written into the page (no XSS path). Email HTML is escaped.
- Nothing is sent anywhere without Accept (D2) or the visitor sending a form (D4).
- Storage failures are silently ignored.
- The visitor's auto-reply never includes the fields (D4-10).

## 3. Comparison with what GA4 already does after Accept (context, not a change)

After Accept, GA4 itself receives the **full** referrer URL and the **full** page URL with **every** query parameter on every page. That is standard gtag behaviour and is live today. D2 sends *less* than that: origin only and filtered params.

**Recommendation, no code:** check GA4 Admin → Data streams → Web → **Redact data**, with email redaction on, plus a query-parameter list if ever needed. Added as item 6 of the GA4 checklist.

## 4. Residual risks (for the legal reviewer)

| Residual | Likelihood / impact | Note |
|---|---|---|
| A referrer **hostname** can still say something about the visitor (e.g. a job board, a specific forum, a competitor's site) | Low / low | The same hostname reaches GA4 after Accept anyway. In D4 it sits next to details the enquirer gave voluntarily |
| A utm value or path can still contain non-pattern personal text (e.g. `utm_campaign=johns-party`, `/jane-smith`) | Very low / low | Only if a link-maker or the visitor typed it. Filters catch emails and phone-like numbers, not names |
| **"Tab only" is approximate:** browsers that restore sessions ("continue where you left off") or duplicate a tab can keep `sessionStorage` longer | Low / low | Privacy text says "for the current tab". The reviewer may prefer "for your current visit" |
| D2 `--scope=all` (needed by D4) stores the two items **for visitors who clicked Reject** | Depends on legal view / medium | That's question L2b. The alternative is D4 only for visitors who did not reject |
| D4 values are kept with the enquiry in the mailbox **without a separate expiry** | Low / low | Covered by the existing "Data retention" wording, if the reviewer agrees |

## 5. Tests that enforce these rules

- **Browser:** `tests/test-d2.cjs` (24 checks, incl. D2-18…24 added in this review).
- **Server:** `tests/test-d4.cjs` (17 checks, incl. D4-15…17 added), run offline with a fake mailer.
- Both run inside `run-all.cjs` on every rebuild, alongside the 25 existing consent checks.
