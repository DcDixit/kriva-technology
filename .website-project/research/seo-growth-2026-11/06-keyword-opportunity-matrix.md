# 06 · Keyword opportunity matrix

Prepared 2026-11-29. Independent research, before Google data. **Provisional:** priorities are re-ranked once Search Console data shows which queries Kriva already gets impressions for.

**Labels:** [V] verified · [C] calculated · [A] assumption or judgement · [U] unavailable.

## What the evidence columns mean

- **Volume and KD = [U] for every row.** We have no keyword-tool access, so we haven't estimated either. To fill them you'd need:
  - **Google Ads Keyword Planner:** free with a Google Ads account, gives volume ranges for US/UK/DE.
  - **or** a paid trial of Semrush or Ahrefs (gives KD).
  - **and** Search Console *Queries*, which gives Kriva's *real* impressions. That beats any estimate for queries Kriva already appears on.
- **Autocomplete [V]:** Y means Google Autocomplete (US English) suggested the phrase on 2026-11-29, so real users type it often enough for Google to suggest it. N means no suggestion for the seed, which signals low demand. It is **not a volume number**. Raw data: [data/autocomplete-2026-11-29.json](data/autocomplete-2026-11-29.json).
- **Results held by [V]:** the type of site holding the top results in our searches (see 05).
- **Fit [A]:** how closely the person searching matches a Kriva buyer: an operator who will pay a studio for a website or custom software.

## Headline

1. **[V] Five of Kriva's existing articles target phrases Google doesn't even autocomplete:** `trucking company website cost`, `moving company website features`, `build vs buy tms`, `dispatch software cost`, `saas mvp development uk`. Also not autocompleted: `custom freight broker software`, `custom tms development`, `tms development cost`.
   - [A] That doesn't make them worthless. Long-tail searches still bring buyers, and Search Console will show any impressions. But they can't drive meaningful traffic on their own, and writing more like them won't help.
2. **[V] The searches buyers do type, which have weak results and fit Kriva's real experience, are website searches in four niches:** trucking, moving, **freight broker** and **car shipping / auto transport**. The last two have **no Kriva page** (Kriva's pages for them are about *software*).
3. **[V] "Examples" searches** (`trucking company website examples`, `best trucking website design`, `best moving company websites`, `freight broker website examples`) are typed and held by agency list posts. Kriva can answer them with its **own 7 live client sites**, which no competitor can copy.

## Matrix

| # | Keyword (US English) | Intent | Vol | KD | Autocomplete | Results held by | Fit | Existing Kriva page | Recommendation | Priority |
|---|---|---|---|---|---|---|---|---|---|---|
| **A. Industry website design** | | | | | | | | | | |
| A1 | trucking company website design | Commercial | U | U | Y | National agencies | High | /solutions/trucking-company-websites | Keep as main target. Strengthen with the real client examples (EliteOne, Schwarz Logistics) and the internal links from T-03. No retitle | **High** |
| A2 | trucking company website examples · best trucking website design | Commercial investigation | U | U | Y | Agency list posts (CyberOptik, Azuro, Fireart) | High | none | Build an examples section from **real** client sites (needs client permission), as a real-client case study per site plus a short examples hub. This replaces the plan to write more articles | **High** |
| A3 | freight broker website design · freight broker website examples / builder | Commercial | U | U | Y | Fiverr, templates, Contra | High | none (freight-broker-**software** is about software) | **New landing page:** freight broker website design (quote form, carrier packet, TMS/load-board hooks). Link it from freight-broker-software | **High** |
| A4 | car shipping broker website · car transport website · car shipping quote website | Commercial | U | U | Y | Freelancer portfolios | High | /solutions/car-transportation (software) | Add a "website" section to car-transportation **or** a new page, decided by whether Xmile Auto Transport can be named | **High** |
| A5 | moving company website design | Commercial | U | U | Y | National agencies | High | /solutions/moving-company-websites (907 words, the thinnest solution page) | Deepen with the Keep Moving / Extra Mile Movers examples, quote-flow detail and FAQ | **High** |
| A6 | best moving company websites · moving company website ideas | Commercial investigation | U | U | Y | List posts (CyberOptik, Colorlib) | Medium-High | none | Covered by the A2 examples hub (moving section); no separate page | Medium |
| A7 | logistics website design · transport website design | Commercial | U | U | Y (many India-local variants) | Templates, India agencies | Medium | /services/web-development | Use it as the hub linking A1/A3/A4/A5; no new page | Medium |
| A8 | trucking company website template (free) | DIY | U | U | Y | Wix, template stores | Low | — | Don't target | Low |
| A9 | trucking company website cost | Commercial investigation | U | U | **N** | Startup-cost posts; one dev-shop page | Medium | /insights/trucking-company-website-cost | Keep and link it (T-03); no rewrite until Search Console shows impressions | Low |
| A10 | moving company website features | Informational | U | U | **N** | — | Medium | /insights/moving-company-website-features | Same as A9 | Low |
| **B. Custom logistics software** | | | | | | | | | | |
| B1 | auto transport dispatch software | Commercial (mostly product buyers) | U | U | Y | Super Dispatch-style products | Medium | /solutions/car-transportation | Add a "custom vs off-the-shelf" comparison section | Medium |
| B2 | freight broker software cost | Commercial investigation | U | U | Y | Vendor blogs | Medium | /solutions/freight-broker-software, /insights/dispatch-software-cost | Add a cost section/FAQ to the solution page, using the published starting price | Medium |
| B3 | truck dispatch crm | Commercial | U | U | Y | Products, dev shops | Medium | /insights/trucking-dispatch-crm-guide, /services/crm-development | Keep; already the strongest article (2,197 words, 12 contextual links) | Medium |
| B4 | fleet management software development (cost / company) | Commercial | U | U | Y | Large dev shops (N-iX, MindInventory, Chetu…) | Medium | /solutions/fleet-management-software | Keep. No new content until authority exists | Low |
| B5 | custom logistics software development company (in USA) | Commercial | U | U | Y | Large dev shops | Medium | /solutions/trucking-logistics | Keep; unwinnable near term | Low |
| B6 | moving company crm software · best moving company crm | Commercial (product buyers) | U | U | Y | Pipedrive, Capsule, ClickUp listicles | Low-Medium | /services/crm-development | One section: "when movers outgrow SmartMoving/Supermove". No new page | Low |
| B7 | freight broker tms software · best freight broker tms | Product comparison | U | U | Y | Product review sites | Low | — | Don't target | Low |
| B8 | build vs buy tms · custom tms development · tms development cost · custom dispatch software | Commercial investigation | U | U | **N** | — | High | /insights/build-vs-buy-tms, /insights/dispatch-software-cost | Keep; check Search Console; no new content | Low |
| **C. Accounting integrations** | | | | | | | | | | |
| C1 | quickbooks for trucking companies · quickbooks online for trucking company | Informational → commercial | U | U | Y | Intuit and accounting blogs | Medium | /insights/quickbooks-xero-integration-guide (SaaS angle) | One article tying TMS → QuickBooks sync to trucking. It bridges A/B and C | Medium |
| C2 | quickbooks api integration | Developer | U | U | Y | Intuit docs, dev blogs | Low-Medium | /services/api-integrations | Don't target directly | Low |
| C3 | quickbooks to xero · does xero integrate with quickbooks | Migration info | U | U | Y | Zapier, Skyvia, Integrately | Low | — | Don't target | Low |
| **D. Brand** | | | | | | | | | | |
| D1 | kriva technologies · kriva | Navigational | U | U | — | **Other companies** (Kriva Tech, Kritva, KriVa Inc., Kriva CBDA) [V] | High | / | Entity work (see 07): LinkedIn, Clutch, GBP, consistent NAP, `sameAs` | **High** |

## What this matrix deliberately doesn't recommend

- **New pages for every autocomplete variant.** A3 and A4 are the only new landing pages proposed. A2's examples hub only works if clients give permission.
- **More cost and feature articles in market B.** Competitors out-publish Kriva there (see 05).
- **Retitling existing pages before we have Search Console data.** That would break the 19 Nov title freeze and reset the measurement baseline.
- **German-language keywords.** /markets/de is English only. A German version needs a native reviewer (recorded 23 Nov), so it stays out until then.

## To finish once Google data arrives

1. Add a "Search Console impressions / position (90 days)" column for each row, from `gsc-current-query.csv` and `gsc-current-page-query.csv`.
2. Mark any query where Kriva already sits at positions 8–30. These "striking distance" queries go to the top of the list whatever the table above says.
3. Fill Volume from Keyword Planner if you can provide access.
