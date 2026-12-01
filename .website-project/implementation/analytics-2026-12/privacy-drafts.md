# Privacy page drafts (for legal review, not legal advice)

**Page:** `kriva-privacy.html` (/privacy). None of this is applied. Each block names the change it belongs to and matches the code exactly as prepared, including the 1 Dec 2026 privacy safeguards. Wording is plain on purpose; the reviewer should adjust it. Questions are in [legal-review.md](legal-review.md).

## P0 · Describe what is ALREADY live (no code change; first priority)

The live site has run an opt-in banner with a "Cookie settings" footer control since 22 Nov 2026. The privacy page doesn't describe it. Proposed new section after "Information we collect":

> **Cookies and your choice**
> Google Analytics and Microsoft Clarity stay off until you choose. The banner at the bottom of the page offers Accept and Reject. If you accept, Google Analytics sets the cookies `_ga` and `_ga_*`, and Clarity sets `_clck` and `_clsk`. If you reject, or make no choice, neither tool loads and no analytics cookie is set.
> Your choice is saved in your browser's local storage (`kriva_consent`) so we don't ask on every page. *[If Q0-b sets a period: "We ask again after N months."]* You can change it at any time with **Cookie settings** at the bottom of every page. Withdrawing turns both tools off and deletes their cookies.
> If your browser sends a Global Privacy Control signal, neither tool loads, even after Accept.

## P1 · D1 Vercel Web Analytics (only if L1 is approved)

> **Visit counts without cookies**
> We use Vercel Web Analytics, provided by our host Vercel Inc., to count page visits. It sets no cookies and stores nothing in your browser. Vercel tells a returning visitor apart within one day using a short-lived value derived from the request, which resets daily, so it can't follow you across days or across websites. We see only totals: pages viewed, referring sites, country, and device type.
> *[If Reject is respected (proposed default):]* Choosing Reject in the banner or in Cookie settings also turns this counting off. It is also off if your browser sends Global Privacy Control.

## P2 · D2 Late-Accept attribution (only if L2a is approved)

> When you arrive, your browser keeps two items for the current tab only:
> - the address of the website you came from (for example `https://www.google.com`), never the page or your search terms;
> - the first page you opened on our site, with only the campaign tags `utm_source`, `utm_medium` and `utm_campaign` if the link had them.
>
> We don't keep other link parameters, advertising click identifiers, addresses of company-internal sites, or anything that looks like an email address or phone number. *[scope=undecided:]* This happens only while you haven't made a choice in the banner. If you then accept analytics, we pass these items to Google Analytics so the visit is counted under the right source. Otherwise they are never sent anywhere, and they're deleted when you close the tab.

## P3 · D4 Inquiry source (only if L2b is approved; needs D2 with scope=all)

> When you send us an inquiry, the message includes the first page you opened on our site during that visit and the address of the website you came from, if your browser kept them (see above). This applies whatever you chose in the cookie banner. We use it only to understand how people find us, and it's stored with your inquiry as described under Data retention.

## Banner text: no change proposed

D3 is the only exception, and it needs owner input: browsers that send GPC would see one extra sentence ([d3-review.md](d3-review.md)). "Analytics stays off until you choose. Accept allows Google Analytics and Clarity. Reject keeps them off." stays as it is.

**If D1 is approved with Reject respected**, the reviewer should decide whether the banner must also name Vercel Web Analytics. That would be a banner change and needs the owner's explicit approval.
