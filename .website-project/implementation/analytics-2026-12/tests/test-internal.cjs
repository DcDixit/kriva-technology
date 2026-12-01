#!/usr/bin/env node
/* Internal-traffic exclusion matrix: GA4 (existing) and Vercel Web Analytics (D1) must each exclude correctly
   AND independently (neither relies on the other loading). Run on a staging folder with D1 applied.
   GA4 "loads" = gtag.js requested after Accept (stubbed). VA "sent" = Vercel stub's beforeSend result.
   Usage: node tests/test-internal.cjs --root=<staged folder with D1> */
"use strict";
const fs = require("fs");
const path = require("path");
const { launch, checker } = require("./harness.cjs");
const root = path.resolve((process.argv.find((x) => x.startsWith("--root=")) || "").slice(7));
const LIGHTHOUSE_UA = "Mozilla/5.0 (Linux; Android 11; moto g power (2022)) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36 Chrome-Lighthouse";

(async () => {
  const { browser, tab } = await launch(root);
  const { check, done } = checker("INT-");
  /* Visit a page, Accept, go to a second page; report what each tool did on the second page. */
  async function visit(opts, first = "/", acceptFirst = true) {
    const { page, log, ctx } = await tab(opts);
    await page.go(first);
    const banner = await page.evaluate(() => { const b = document.getElementById("kriva-consent"); return !!b && !b.hidden; });
    if (acceptFirst && banner) await page.choose("accept");
    const gaBefore = log.gtagJs;
    await page.go("/pricing");
    const r = { ga: log.gtagJs - gaBefore > 0, va: !!(await page.evaluate(() => window.__vaResult && window.__vaResult.sent)), noTrack: await page.evaluate(() => !!window.__krivaNoTrack), errors: log.errors };
    return { r, page, log, ctx };
  }
  try {
    const block = fs.readFileSync(path.join(root, "kriva-pricing.html"), "utf8").split("<!-- KRIVA_VA_START -->")[1].split("<!-- KRIVA_VA_END -->")[0];
    check("01", "D1 block never reads GA4's runtime flags (__krivaNoTrack, __KRIVA_GA_LOADED): independent check", !/__krivaNoTrack|__KRIVA_GA_LOADED|gtag/.test(block));
    check("02", "both tools read the SAME staff switch (localStorage kriva_internal) set by ?kriva_internal=1", block.includes("localStorage.getItem('kriva_internal')==='1'"));

    { const { r, ctx } = await visit({});
      check("03", "normal visitor + Accept: GA4 loads, VA sent", r.ga && r.va, r); await ctx.close(); }
    { const { r, page, log, ctx } = await visit({}, "/?kriva_internal=1");
      check("04", "?kriva_internal=1: GA4 does not load, VA dropped", !r.ga && !r.va && r.noTrack, r);
      await page.go("/?kriva_internal=0"); const g0 = log.gtagJs; await page.go("/pricing");
      const va = await page.evaluate(() => !!(window.__vaResult && window.__vaResult.sent));
      check("05", "?kriva_internal=0 on the same browser: both resume (GA4 loads with the stored Accept, VA sent)", log.gtagJs > g0 && va, { ga: log.gtagJs - g0, va }); await ctx.close(); }
    { const { r, ctx } = await visit({ bot: true });
      check("06", "automated browser (webdriver): both excluded", !r.ga && !r.va, r); await ctx.close(); }
    { const { r, ctx } = await visit({ ua: LIGHTHOUSE_UA });
      check("07", "Lighthouse/PageSpeed user agent without webdriver: both excluded", !r.ga && !r.va, r); await ctx.close(); }
    { const { r, ctx } = await visit({ gpc: true });
      check("08", "Global Privacy Control: both excluded", !r.ga && !r.va, r); await ctx.close(); }
    { const { r, ctx } = await visit({ host: "kriva-git-preview.vercel.app" });
      check("09", "*.vercel.app preview: both excluded", !r.ga && !r.va, r); await ctx.close(); }
    { const { page, log, ctx } = await tab({ host: "kriva-git-preview.vercel.app" }); await page.go("/?ga_debug=1");
      const va = await page.evaluate(() => !!(window.__vaResult && window.__vaResult.sent));
      check("10", "preview + ?ga_debug=1: VA sent (deliberate test override, same as GA4)", va, { va, log: log.va }); await ctx.close(); }
    /* Independence: one tool failing to load must not change the other's exclusion. */
    { const { r, ctx } = await visit({ blockGtag: true });
      check("11", "GA4 blocked (ad blocker): VA still counts a normal visitor", r.va, r); await ctx.close(); }
    { const { r, ctx } = await visit({ blockGtag: true }, "/?kriva_internal=1");
      check("12", "GA4 blocked + internal flag: VA still excludes", !r.va, r); await ctx.close(); }
    { const { r, ctx } = await visit({ blockVa: true });
      check("13", "VA blocked: GA4 still loads for a normal visitor after Accept", r.ga && r.errors.length === 0, r); await ctx.close(); }
    { const { r, ctx } = await visit({ blockVa: true }, "/?kriva_internal=1");
      check("14", "VA blocked + internal flag: GA4 still excluded", !r.ga && r.noTrack, r); await ctx.close(); }
    { const { r, ctx } = await visit({}, "/", false);
      const { page } = await tab({ ctx }); await page.go("/"); await page.choose("reject"); await page.go("/pricing");
      const va = await page.evaluate(() => !!(window.__vaResult && window.__vaResult.sent));
      check("15", "no choice: VA counts, GA4 off; after Reject: VA dropped (respect mode), GA4 off", r.va && !r.ga && !va, { before: r, afterReject: va }); await ctx.close(); }
  } catch (e) { check("XX", "test run", false, String(e.stack || e)); }
  await browser.close();
  process.exit(done().ok ? 0 : 1);
})();
