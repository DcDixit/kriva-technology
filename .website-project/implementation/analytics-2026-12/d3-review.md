# D3 · GPC sentence in the cookie banner: for owner review (kept separate)

**Status:** prepared and tested on staging copies only. Not applied. Needs your explicit decision because it touches the banner. No legal dependency.

## 1. The situation today (verified on live, 1 Dec 2026)

- **What GPC is:** Global Privacy Control is a "do not sell/share" signal a browser sends automatically. Brave sends it by default; some privacy browsers and extensions (e.g. DuckDuckGo, Privacy Badger) send it as well. How many KRIVA visitors send it is unknown, because analytics can't see them; it's usually a small minority [A].
- **What happens for those visitors today:**
  1. They see the normal banner.
  2. If they click **Accept**, the banner closes and "accept" is stored, but GA4 and Clarity **never load**. The site correctly honours GPC.
  3. Nothing tells them, so the button looks broken. If they reopen Cookie settings, Accept shows as selected even though nothing runs.

## 2. Exact proposed wording

The banner stays exactly as it is for **every visitor whose browser does not send GPC** (verified byte-for-byte in test D3-01).

**Current text (everyone):**
> Analytics stays off until you choose. Accept allows Google Analytics and Clarity. Reject keeps them off. Privacy

**Option A, long (prepared default):** GPC browsers only.
> Analytics stays off until you choose. Accept allows Google Analytics and Clarity. Reject keeps them off. **Your browser sends a Global Privacy Control signal, so analytics stays off on this site even if you choose Accept.** Privacy

**Option B, short:** GPC browsers only.
> Analytics stays off until you choose. Accept allows Google Analytics and Clarity. Reject keeps them off. **Your browser’s privacy signal keeps analytics off here, even after Accept.** Privacy

Buttons (Reject, Accept), their styling, order and behaviour are unchanged in both options. The sentence is part of the banner's existing labelled paragraph, so screen readers announce it with the rest of the banner text.

## 3. Impact on visitor experience (measured on staging, `d3-evidence/`)

| Width | Normal visitor (unchanged) | GPC visitor, A (long) | GPC visitor, B (short) |
|---|---|---|---|
| Phone 375 px | 157 px tall · 19% of screen | 201 px · 25% (+2 lines) | 201 px · 25% (+2 lines: "Privacy" wraps) |
| Desktop 1280 px | 76 px · 10% | 97 px · 12% (+1 line) | 76 px · 10% (no change) |

Screenshots: `d3-evidence/banner-375-normal.png`, `banner-375-gpc.png` (A), `banner-375-gpc-short.png` (B), and the same at 1280.

- **For GPC visitors:**
  - They get an honest explanation.
  - No more "dead" Accept button.
  - On phones the banner gets two lines taller until they choose. It is still dismissable with either button, as today.
- **For everyone else:** nothing changes.
- **For measurement:** nothing changes. GPC visitors were never tracked and still aren't.
- **For legal exposure:** the sentence only *discloses* existing behaviour. It doesn't change what is collected.

## 4. Recommendation

**Option A.** It names the signal precisely, so a visitor can look it up. On phones it costs the same as B, and on desktop it adds only one line.

Option C (not prepared): hide the banner entirely for GPC browsers, since there's nothing to choose. This changes *when* the banner appears and so is a bigger banner change. Not recommended without legal input.

## 5. If approved

- **Build:** `node d3-gpc-notice.cjs --root=. --wording=long --write --i-have-owner-approval=D3` on a local branch (§5 of README). One file changes: `shared/consent.js` (see [patches/D3.patch](patches/D3.patch); the patch is built with Option A).
- **Tests:** `tests/test-d3.cjs` (6 checks) plus the existing 25 consent checks.
- **Rollback:** revert that one file.
