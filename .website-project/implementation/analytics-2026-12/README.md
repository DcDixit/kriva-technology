# Analytics implementation plan (Dec 2026): D1–D4

**Updated:** 2026-12-01 (second pass, after the owner's review). **Repo HEAD:** 8b656ca (= live).
**Status:** all four changes are held as reviewed, tested **patches**. **Nothing is applied to the repo. Nothing is committed, pushed or deployed. Consent behaviour is unchanged.**
This folder is excluded from deploys (`.vercelignore`: `.website-project`, `*.patch`).

## Documents in this folder

| File | For | What it is |
|---|---|---|
| [legal-review.md](legal-review.md) | Legal reviewer | **Concise review pack:** the live banner (facts), questions Q0–Q3, decision table |
| [privacy-drafts.md](privacy-drafts.md) | Legal reviewer | Privacy-page wording P0 (live banner, **first priority**) and P1–P3 (per change) |
| [attribution-privacy-review.md](attribution-privacy-review.md) | Owner + reviewer | D2/D4 review of URL params, referrers and PII: 5 risks found and fixed, residual risks |
| [d3-review.md](d3-review.md) | Owner | D3 kept separate: exact wording (2 options), screenshots, visitor-experience impact |
| [ga4-admin-checklist.md](ga4-admin-checklist.md) | Owner (Phase 2) | The 6 GA4 Admin screens to capture and what "correct" looks like |
| [approval-checklist.md](approval-checklist.md) | Owner | **Final approval checklist:** inputs, recorded decisions, per-change gates. Completed when the inputs arrive |
| [pre-implementation-checks.md](pre-implementation-checks.md) | Owner | GPC consistency (G1–G7), UTM fuzz (U1–U20, 2 refinements queued), unidentified bots, **offline-testing limits** |
| [integration-test-plan.md](integration-test-plan.md) | Owner | Controlled stages S0–S4, browser matrix, per-change pass and rollback criteria |
| [team-internal-traffic.md](team-internal-traffic.md) | **KRIVA team** | How to mark every browser and phone (`?kriva_internal=1`), when to redo it, how to check |
| `patches/D1–D4.patch` + `patches/BASELINE.json` | Owner review | Exact diffs + fingerprints of the files they touch |
| `results/run-2026-12-01.json` | Evidence | Latest full verification run |
| `d3-evidence/` | Owner | Banner screenshots: normal vs GPC, phone and desktop |

---

## 1. Phase status

| Phase | Status | Ready to run when inputs arrive |
|---|---|---|
| 1 · Search Console 17–23 vs 24–30 Nov | **Waiting for the export or key** (none on this machine as of 2026-12-01) | Export: GSC → Performance → Date → Compare → custom ranges → Export → unzip to `seo/google/data/gsc-export-2026-11-30/` → `node seo/google/compare-weeks.cjs --export=seo/google/data/gsc-export-2026-11-30`. Key: save to `C:\Users\Admin\.kriva\google-sa.json` → `node seo/google/check-access.cjs` → `node seo/google/compare-weeks.cjs`. Output is git-ignored |
| 2 · GA4 configuration | **Waiting for screenshots** | Drop them in `seo/google/data/ga4-admin/` (git-ignored) or paste them in chat. Checklist: [ga4-admin-checklist.md](ga4-admin-checklist.md) |
| 3 · Change reviews | Done | §3 |
| 4 · Implementation prepared | Done. Re-verified offline after the privacy review | §4 |

---

## Owner decisions (2026-12-01, third review)

- **D3:** Option A wording, subject to final legal approval.
- **D2, D1, D4:** keep ready, pending L2a, L1 and L2b respectively.
- **Privacy text:** legal review first.
- **Code freeze:** no further code changes until the inputs arrive. Changes stay as isolated patches. Nothing is applied, committed, pushed or deployed without a separate approval.
- **Pre-implementation checks:** done without code changes; see [pre-implementation-checks.md](pre-implementation-checks.md).
- **Queued for implementation time:** two UTM refinements (R-U8 formatted phone numbers, R-U11 control characters). They need your OK because they change the D2/D4 patches.
- **Outstanding inputs:** I1 Search Console export · I2 six GA4 screenshots · I3 team-device confirmation · I4 legal feedback.

## 2. Prioritised plan (agreed order)

### 2.1 Awaiting legal approval, in this order

| Order | Item | Legal question ([legal-review.md](legal-review.md)) | Code |
|---|---|---|---|
| **0** | **P0 privacy text** for the live banner | Q0-a (also Q0-b consent lifetime, Q0-c scope, Q0-d transfers) | None. Text only |
| **1** | **D2** late-Accept attribution (`--scope=undecided`) | Q1 / L2a | `patches/D2.patch` |
| **2** | **D1** Vercel Web Analytics (`--reject=respect`) | Q2 / L1 (EU, UK, Reject, banner mention) | `patches/D1.patch`. Also needs Analytics enabled in Vercel *after* approval |
| **3** | **D4** inquiry source (needs D2 `--scope=all`) | Q3 / L2b | `patches/D4.patch` (includes D2 `scope=all`) |

### 2.2 Awaiting owner input

| Item | Decision | Recommendation |
|---|---|---|
| **D3** GPC sentence (kept separate) | Apply or not; wording A (long) or B (short) | A. See [d3-review.md](d3-review.md) |
| GA4 Admin | Send the 6 screenshots | — |
| Staff browsers | Everyone opens `https://krivatechnologies.com/?kriva_internal=1` on every browser and phone | Now. Needed for GA4, and the *only* staff exclusion Vercel would have |
| Search Console | Export or key | — |

### 2.3 Ready (internal tooling only, never deployed)

The change kit and tests in this folder, `seo/google/compare-weeks.cjs`, and `seo/audit/live-consent-audit.cjs`.

The live audit tool loads the **live** site and real Google/Microsoft scripts; its data hits are intercepted. Under the "no external transmission" rule it is **not run** without your OK.

### 2.4 Postponed

Advanced Consent Mode (your instruction) · geo-scoped banner (legal first) · consent-rate counter · campaign override on late Accept · lead-magnet form source (not live).

---

## 3. Change reviews (updated)

The full rationale, benefits, risks, dependencies, tests and rollback for each change were given in the first pass and still apply. **This pass changed the following:**

- **D2 (priority 1): privacy hardening.** Full detail in [attribution-privacy-review.md](attribution-privacy-review.md).
  - **Referrer:** scheme + hostname only. IP addresses, single-label hosts and intranet hosts are dropped.
  - **Landing page:** path + `utm_source`/`utm_medium`/`utm_campaign` only. Ad click IDs, `utm_term` and `utm_content` are removed.
  - **Personal data:** values containing `@`, `%40` or 6+ digits are dropped or redacted.
  - **Tests:** 17 → **24**.
- **D1 (priority 2): bot parity.** The Vercel hook now excludes the **same user-agent list GA4 uses** (Lighthouse/PageSpeed, GTmetrix, Pingdom, PTST, HeadlessChrome, Googlebot, bingbot, AdsBot, Google-InspectionTool). Previously it only checked the webdriver flag, so PageSpeed runs would have counted as visits. A new independence matrix (`tests/test-internal.cjs`, **15 checks**) proves the two tools exclude correctly and separately (§5).
- **D4 (priority 3): server enforcement.** `api/inquiry.js` re-applies every D2 rule, so a modified browser or direct POST can't bypass them. Tests 14 → **17**.
- **D3 (separate):** two wordings (`--wording=long|short`) with a guard against quotes and HTML. Testing caught that a plain apostrophe in "browser's" broke the banner script; it is now encoded. Screenshots and impact are in [d3-review.md](d3-review.md).

---

## 4. Verification results (offline, staging copies, latest run 2026-12-01)

`node run-all.cjs --work=<scratch folder>` builds each variant on a fresh staging copy. It applies the change and runs three checks: the **existing** consent regression (`_qa_consent_runtime.cjs`, 25 checks), the generator check (`_qa_consent_chrome.cjs`) and the change's own tests.

| Variant | Consent regression | Generator | Change tests | Outbound requests |
|---|---|---|---|---|
| BASE (live code) | 25/25 | PASS | — | — |
| **D1** | 25/25 | PASS | D1 **11/11** · internal matrix **15/15** | **0** |
| **D2** (undecided) | 25/25 | PASS | **24/24** | **0** |
| **D3** (long) | 25/25 | PASS | **6/6** (short wording also 6/6 + 25/25) | **0** |
| **D4** (D2 all + D4) | 25/25 | PASS | D2 **24/24** · D4 **17/17** | **0** |
| **ALL** together | 25/25 | PASS | 11 · 15 · 24 · 6 · 17, all pass | **0** |

`node verify-baseline.cjs` → **OK**: all files the patches touch are unchanged since the build (HEAD 8b656ca).

**Disclosure about earlier runs today:** before this pass, the D2 tests downloaded Google's real **gtag.js script**, i.e. download requests to googletagmanager.com carrying our IP and a krivatechnologies.com referrer. No analytics hit ever left the machine (all were answered locally). Since the owner's "no external data transmission during testing" instruction, tests are **offline by default** and the harness fails any run that makes an outbound request (§5, S6).

---

## 5. Safeguards (all identified so far)

| # | Safeguard | Where |
|---|---|---|
| S1 | **No repo writes by accident.** Every script is a dry run by default. Writing into the repo requires `--write --i-have-owner-approval=<ID>`. Staging must be outside the repo | `lib.cjs` `target()`, `stage.cjs` |
| S2 | **Exact, once-only edits.** Each anchor must occur exactly once per file, or the run stops before writing anything half-patched | `lib.cjs` `patchText()` |
| S3 | **Generator kept in step.** Head changes also patch `apply_chrome.cjs` JS_TAG, and `_qa_consent_chrome.cjs` proves page and generator match. `apply_chrome.cjs` is never run on its own | every head change |
| S4 | **Consent behaviour proven unchanged.** The existing 25-check consent regression runs on every variant | `run-all.cjs` |
| S5 | **Drift guard.** Fingerprints of every file each patch touches. If the repo changes (e.g. a Cursor commit), `verify-baseline.cjs` stops the apply until the patch is rebuilt and re-reviewed | `patches/BASELINE.json`, `verify-baseline.cjs` |
| S6 | **Offline tests.** The site is served locally; GA4, Clarity, Vercel, `/api` and the mailer are stubbed; every other request is blocked; Chrome background networking is off. Each test prints `NETWORK outbound=N`, and `run-all` fails if N > 0. Real gtag.js only with `KRIVA_ALLOW_GTAG_FETCH=1` (your OK needed) | `tests/harness.cjs`, `run-all.cjs` |
| S7 | **Privacy minimisation (D2/D4).** Origin-only referrers, no IP/intranet hosts, 3 utm params only, no click IDs, PII patterns dropped, server re-validation, auto-reply untouched | [attribution-privacy-review.md](attribution-privacy-review.md) |
| S8 | **Independent internal-traffic exclusion.** GA4 and Vercel each read the staff switch (`kriva_internal`) and the same bot list themselves. Neither depends on the other loading. GA4 additionally has its own IP filter (Admin). Vercel has none, so staff browsers must carry the flag | `tests/test-internal.cjs` (15 checks), [ga4-admin-checklist.md](ga4-admin-checklist.md) |
| S9 | **Safe banner text.** D3 wording is rejected if it contains quotes, backslashes or HTML; non-GPC banner text is verified byte-identical | `d3-gpc-notice.cjs`, `tests/test-d3.cjs` |
| S10 | **Test inputs match production routing.** The harness serves `404.html` for unknown page paths, as Vercel does. Real URL is `/solutions/trucking-logistics`; `/solutions/trucking` is a 404 | `tests/harness.cjs` |
| S11 | **Timing-aware assertions.** gtag batches hits; wire-mode tests wait and flush, and offline mode asserts on the exact `gtag('config')` arguments | `tests/test-d2.cjs` |

---

## 6. When inputs and approvals arrive (item 8): one change at a time

1. **Inputs (Phase 1/2):**
   - Run `compare-weeks.cjs`, or review the screenshots against the checklist.
   - Report the findings. GA4 corrections are listed for you to make, never changed by me.
2. **For each approved change, separately, in the agreed order:**
   1. `node .website-project/implementation/analytics-2026-12/verify-baseline.cjs <ID>`. It must say OK; on drift, rebuild with `run-all.cjs` and re-review.
   2. Apply any wording changes from the legal decision to the change script, then rebuild and retest (`run-all.cjs --only=<ID>`).
   3. Create a local branch `analytics/<id>` from `main`. **No push.**
   4. `node …/<script>.cjs --root=. --write --i-have-owner-approval=<ID>` (D4: D2 `--scope=all` first, only if L2b is approved).
   5. `node _qa_consent_runtime.cjs && node _qa_consent_chrome.cjs` must pass. `git diff` must equal `patches/<ID>.patch`.
   6. **Show you the diff.** Commit locally only on your OK. Push/deploy only on a further, separate OK, with the rollback commit recorded first.
   7. Post-deploy checks per change (first-pass §3), plus the live consent audit with your OK (it contacts the live site and real scripts; hits are intercepted).
