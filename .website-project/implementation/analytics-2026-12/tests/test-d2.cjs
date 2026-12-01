#!/usr/bin/env node
/* D2 behaviour test on a staging folder that already has D2 applied.
   OFFLINE by default: gtag.js is stubbed (no request to Google at all). The test reads the exact gtag('config')
   settings our code passed (page_referrer / ignore_referrer / entry_page) plus document.referrer, which is what
   gtag sends as the referrer when nothing overrides it.
   WIRE mode (KRIVA_ALLOW_GTAG_FETCH=1, only with the owner's OK): downloads Google's real gtag.js and asserts on the
   actual hit parameters (dr, ir, ep.entry_page). Hits are still answered locally and never reach Google.
   Usage: node tests/test-d2.cjs --root=<staged folder with D2> [--scope=undecided|all] */
"use strict";
const { launch, checker, wait } = require("./harness.cjs");
const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith("--" + k + "=")); return a ? a.split("=").slice(1).join("=") : d; };
const root = arg("root");
const scope = arg("scope", "undecided");
const WIRE = process.env.KRIVA_ALLOW_GTAG_FETCH === "1";
const G = "https://www.google.com/";

/* What GA4 gets for the current page view: { dr, ir, entry, path, overrides }. */
async function view(page, log, pathRe) {
  if (WIRE) {
    await page.flush(); await wait(5000);
    const h = log.hits.filter((x) => x.en === "page_view" && (!pathRe || pathRe.test(x.dl || ""))).pop() || {};
    return { dr: h.dr || "", ir: h.ir === "1", entry: h["ep.entry_page"], path: (h.dl || "").replace(/^https?:\/\/[^/]+/, ""), overrides: [] };
  }
  return page.evaluate(() => {
    const cfg = (window.dataLayer || []).filter((a) => a && a[0] === "config").map((a) => a[2] || {}).pop() || {};
    return {
      dr: cfg.page_referrer !== undefined ? cfg.page_referrer : cfg.ignore_referrer ? "" : document.referrer,
      ir: cfg.ignore_referrer === true, entry: cfg.entry_page, path: location.pathname,
      overrides: Object.keys(cfg).filter((k) => /page_location|page_title/.test(k)),
    };
  });
}

(async () => {
  const { browser, tab } = await launch(root);
  const { check, done } = checker("D2-");
  console.log("mode: " + (WIRE ? "WIRE (real gtag.js downloaded; hits answered locally)" : "OFFLINE (gtag.js stubbed; nothing requested from Google)"));
  const gaTab = (o = {}) => tab({ ...o, realGtag: WIRE });
  try {
    /* 1. Google visitor ignores the banner on page 1, accepts on page 2 (the broken case today). */
    { const { page, log } = await gaTab();
      await page.go("/", G); await page.click2("/pricing"); await page.choose("accept");
      const v = await view(page, log, /\/pricing$/);
      check("01", "late Accept: GA4 gets the Google referrer", v.dr === G, v);
      check("02", "late Accept: entry_page=/ passed as an event parameter", v.entry === "/", v);
      check("03", "late Accept: page location untouched (/pricing, no page_location override)", v.path === "/pricing" && v.overrides.length === 0, v);
      await page.click2("/about");
      const later = await view(page, log, /\/about$/);
      check("04", "next page after Accept: no override repeated (internal referrer, no entry_page)", !later.entry && !later.ir && /krivatechnologies\.com\/pricing/.test(later.dr), later);
      check("05", "no JS errors", log.errors.length === 0, log.errors); await page.close(); }

    /* 2. Accept on the landing page: identical to today (no override). */
    { const { page, log } = await gaTab();
      await page.go("/solutions/trucking-logistics", G); await page.choose("accept");
      const v = await view(page, log);
      check("06", "Accept on landing: Google referrer, no entry_page, no ignore_referrer", v.dr === G && !v.entry && !v.ir, v); await page.close(); }

    /* 3. Direct visit (no referrer), Accept on page 2: the internal referrer must not be reported as a source. */
    { const { page, log } = await gaTab();
      await page.go("/"); await page.click2("/pricing"); await page.choose("accept");
      const v = await view(page, log, /\/pricing$/);
      check("07", "direct visit + late Accept: ignore_referrer and entry_page=/", v.ir && v.entry === "/", v); await page.close(); }

    /* 4. What is stored: referrer origin only; landing path + campaign params only. */
    { const { page } = await tab();
      await page.go("/?utm_source=news&utm_medium=email&utm_term=secret&utm_content=x&email=a%40b.com&gclid=XYZ&msclkid=Q&q=private", "https://www.google.com/search?q=secret+words");
      const e = JSON.parse((await page.entry()) || "null");
      check("08", "stored referrer is the origin only (no path, no search terms)", e && e.r === G, e);
      check("09", "stored landing keeps only utm_source/medium/campaign (drops utm_term, utm_content, gclid, msclkid, email, q)", e && e.l === "/?utm_source=news&utm_medium=email", e);
      check("10", "stored object has only r and l", e && Object.keys(e).sort().join(",") === "l,r", e);
      await page.click2("/pricing");
      check("11", "entry is written once per tab (not overwritten on page 2)", JSON.parse(await page.entry()).l === e.l, await page.entry()); await page.close(); }

    /* 5. Own domain (www.) referrers are not stored as a source. */
    { const { page } = await tab();
      await page.go("/pricing", "https://www.krivatechnologies.com/");
      const e = JSON.parse((await page.entry()) || "null");
      check("12", "www.krivatechnologies.com referrer counts as internal (r empty)", e && e.r === "", e); await page.close(); }

    /* 6. Exclusions: internal flag, automated browser. */
    { const { page } = await tab(); await page.go("/?kriva_internal=1", G);
      check("13", "?kriva_internal=1 browser: nothing stored", (await page.entry()) === null, await page.entry()); await page.close(); }
    { const { page } = await tab({ bot: true }); await page.go("/", G);
      check("14", "automated browser: nothing stored", (await page.entry()) === null, await page.entry()); await page.close(); }

    /* 7. Scope: after Reject, a new tab stores nothing (undecided) or stores (all). */
    { const { page, ctx } = await tab(); await page.go("/", G); await page.choose("reject");
      const t2 = await tab({ ctx }); await t2.page.go("/pricing", G);
      const e = await t2.page.entry();
      if (scope === "undecided") check("15", "scope=undecided: visitor who rejected gets nothing stored", e === null, e);
      else check("15", "scope=all: visitor who rejected gets the entry stored (for D4)", !!e, e);
      check("16", "Reject: GA4 never requested", t2.log.gtagJs === 0, t2.log.gtagJs); await ctx.close(); }

    /* 8. Returning visitor who accepted earlier lands on page 2 from Google: normal, no override. */
    { const { page, ctx } = await gaTab(); await page.go("/", G); await page.choose("accept");
      const t2 = await gaTab({ ctx }); await t2.page.bringToFront(); await t2.page.go("/pricing", G);
      const v = await view(t2.page, t2.log);
      check("17", "returning accepted visitor: Google referrer, no override", v.dr === G && !v.entry && !v.ir, v); await ctx.close(); }

    /* 9. Privacy filters (2026-12-01 review): PII-looking values, IP/intranet/port referrers, crafted paths. */
    const stored = async (p, ref) => { const { page } = await tab(); await page.go(p, ref); const e = JSON.parse((await page.entry()) || "null"); await page.close(); return e; };
    { const e = await stored("/?utm_source=john%40example.com&utm_campaign=winter", G);
      check("18", "utm value containing an email address is dropped, others kept", e && e.l === "/?utm_campaign=winter", e); }
    { const e = await stored("/?utm_campaign=call9876543210&utm_medium=sms", G);
      check("19", "utm value with 6+ digits (phone-like) is dropped", e && e.l === "/?utm_medium=sms", e); }
    { const e = await stored("/contact/john@example.com", G);
      check("20", "path that looks like personal data is redacted (404 page)", e && e.l === "/(redacted)", e); }
    { const e = await stored("/", "http://192.168.1.5:8080/admin");
      check("21", "IP-address referrer is not stored", e && e.r === "", e); }
    { const e = await stored("/", "https://jira.acme.corp/browse/SALES-1");
      check("22", "intranet referrer (.corp) is not stored", e && e.r === "", e); }
    { const e = await stored("/", "https://news.example.org:8443/a/b?c=d");
      check("23", "referrer is reduced to scheme + hostname (no port, path, query)", e && e.r === "https://news.example.org/", e); }
    { const e = await stored("/", "https://intranet/home");
      check("24", "single-label referrer host is not stored", e && e.r === "", e); }
  } catch (e) { check("XX", "test run", false, String(e.stack || e)); }
  await browser.close();
  process.exit(done().ok ? 0 : 1);
})();
