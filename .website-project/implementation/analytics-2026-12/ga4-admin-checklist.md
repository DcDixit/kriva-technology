# GA4 Admin review checklist (Phase 2): ready for your screenshots (6 screens)

**Property:** 552202890 · **Stream:** G-FHG12KTF8C
**Where to put the screenshots:** `seo/google/data/ga4-admin/` (git-ignored, never deployed). Any file name is fine. Or paste them into chat.
**I will not change anything in GA4.** The output is a list of corrections for you to make, or to approve one by one.

| # | Screenshot (GA4 → Admin → …) | What "correct" looks like for KRIVA | What I'll check for |
|---|---|---|---|
| 1 | **Data display → Events** and **Key events** (show the full list with the "Mark as key event" toggles) | Only **`generate_lead`** is a key event | `form_submit`, `fit_call_submit`, `brief_submit`, `lead_magnet_submit`, `contact_click`, `email_click` or `cta_click` marked as key events, which counts one enquiry 2–3 times. Also: old events that no longer exist (`contact_form_submit`, removed 19 Nov) |
| 2 | **Data streams → Web → Configure tag settings → Define internal traffic** | One rule: `traffic_type = internal`, **IP address equals/in range** = the office's public IP(s) | No rule. A private IP (192.168.x / 10.x) instead of the public one. A stale IP if the office connection has a dynamic address |
| 3 | **Data collection and modification → Data filters** | "Internal traffic" filter **Active**. "Developer traffic" filter **Active** | A filter left in **Testing** (data still included), or set to Include instead of Exclude |
| 4 | **Data collection and modification → Data retention** | Event data retention **14 months**. "Reset on new activity" on | The default 2 months, which cuts explorations and year-on-year comparisons |
| 5 | **Data streams → Web → Configure tag settings → List unwanted referrals** | Empty, or only payment/booking domains KRIVA actually uses | `google.com`, `bing.com`, `chatgpt.com`, `linkedin.com` or `krivatechnologies.com` listed, which hides real sources. Own domain is handled automatically |

| 6 | **Data streams → Web → Redact data** | **Email redaction on** (Google's default for newer streams). Query-parameter redaction only if KRIVA ever puts personal data in URLs (it doesn't today) | Email redaction off. Context: GA4 receives full page URLs after Accept, so this is the safety net for PII that reaches a URL by accident ([attribution-privacy-review.md §3](attribution-privacy-review.md)) |

**Also helpful if easy:** **Enhanced measurement** (gear icon on the web stream: which toggles are on) and **Custom definitions**. The optional `entry_page` dimension for D2 would be registered there after D2 is approved, as an event-scoped custom dimension with parameter `entry_page`.

## How the two internal-traffic layers fit together (Phase 2 context)

| Layer | Where | Covers | Gap it leaves |
|---|---|---|---|
| **A. Staff browser flag** | Site code (live): `?kriva_internal=1` once per browser | GA4 + Clarity never load. Vercel too if D1 ships (same flag, checked separately) | A browser that never opened the link. Cleared site data |
| **B. GA4 IP filter** | GA4 Admin (screenshots 2–3) | Office network traffic that reaches GA4 despite A | Staff working from home or mobile data. **Vercel has no equivalent**, so for Vercel counts, layer A is the only staff exclusion |

Both layers are needed for GA4. For Vercel (D1), staff must use layer A on every browser and phone.
