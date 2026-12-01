# Final approval checklist (draft: completed when the inputs arrive)

**Status 2026-12-01:** waiting for the 4 owner inputs. Nothing is applied. Each change gets its **own** approval line, and nothing moves to the next gate without your separate OK.

## A. Inputs

| # | Input | Status | Used for |
|---|---|---|---|
| I1 | Search Console comparison export (24–30 Nov vs 17–23 Nov) | ☐ waiting | Phase 1 report (`compare-weeks.cjs`) |
| I2 | Six redacted GA4 Admin screenshots | ☐ waiting | Phase 2 review ([ga4-admin-checklist.md](ga4-admin-checklist.md)) |
| I3 | Confirmation: internal flag on all team devices | ☐ waiting | GA4 + Vercel data quality ([team-internal-traffic.md](team-internal-traffic.md)) |
| I4 | Legal reviewer feedback (Q0–Q3) | ☐ waiting | Gates below ([legal-review.md](legal-review.md)) |

## B. Owner decisions already recorded

| Decision | Recorded |
|---|---|
| Priority order: P0 privacy text → D2 → D1 → D4 | 2026-12-01 |
| D3: **Option A** wording, subject to final legal approval | 2026-12-01 |
| D2, D1, D4: keep ready, pending L2a / L1 / L2b | 2026-12-01 |
| No further code changes until inputs arrive. Isolated patches only | 2026-12-01 |

## C. Per-change gates (to be filled in once I4 arrives)

| Gate | P0 text | D2 | D1 | D4 | D3 |
|---|---|---|---|---|---|
| Legal answer | Q0-a ☐ | L2a ☐ | L1 ☐ (EU ☐ UK ☐ Reject ☐) | L2b ☐ | final OK ☐ |
| Wording changes from legal folded in and re-tested offline | ☐ | ☐ | ☐ | ☐ | ☐ |
| Queued refinements R-U8 / R-U11 added + tested | — | ☐ | — | ☐ | — |
| `verify-baseline.cjs` OK (no drift) | — | ☐ | ☐ | ☐ | ☐ |
| Prerequisites | — | — | Vercel Analytics enabled ☐ | D2 `scope=all` ☐ | — |
| **Owner OK: apply on a local branch (S1)** | ☐ | ☐ | ☐ | ☐ | ☐ |
| Diff shown = patch | ☐ | ☐ | ☐ | ☐ | ☐ |
| **Owner OK: commit locally** | ☐ | ☐ | ☐ | ☐ | ☐ |
| **Owner OK: push branch → preview (S2)** | ☐ | ☐ | ☐ | ☐ | ☐ |
| Preview checks passed ([integration-test-plan.md](integration-test-plan.md)) | ☐ | ☐ | ☐ | ☐ | ☐ |
| Rollback deployment noted | ☐ | ☐ | ☐ | ☐ | ☐ |
| **Owner OK: production release (S3)** | ☐ | ☐ | ☐ | ☐ | ☐ |
| 48 h observation passed (S4) | ☐ | ☐ | ☐ | ☐ | ☐ |

When the inputs arrive, I'll:
1. Run Phase 1 and Phase 2 and report the findings.
2. Update the README plan with the legal outcomes, re-ordering or dropping changes as needed.
3. Fill in this checklist and present it to you, one change at a time.
