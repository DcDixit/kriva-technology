#!/usr/bin/env node
/* D1 behaviour test (Vercel Web Analytics block) on a staging folder with D1 applied.
   Vercel's real script is replaced by a stub that applies the documented beforeSend contract.
   Usage: node tests/test-d1.cjs --root=<staged folder with D1> [--reject=respect|ignore] */
"use strict";
const { launch, checker, wait } = require("./harness.cjs");
const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith("--" + k + "=")); return a ? a.split("=").slice(1).join("=") : d; };
const root = arg("root");
const rejectMode = arg("reject", "respect");
const va = (page) => page.evaluate(() => window.__vaResult || null);

(async () => {
  const { browser, tab } = await launch(root);
  const { check, done } = checker("D1-");
  try {
    { const { page, log } = await tab();
      await page.go("/");
      const r = await va(page);
      check("01", "no choice yet: Vercel script loads once and the page view is sent", log.va === 1 && r && r.hooks === 1 && r.sent === true, { va: log.va, r });
      check("02", "no choice yet: GA4/Clarity still not requested (unchanged)", log.gtagJs === 0 && log.clarity === 0, log);
      const storage = await page.evaluate(() => ({ cookie: document.cookie, ls: Object.keys(localStorage), ss: Object.keys(sessionStorage).filter((k) => k !== "kriva_entry") })); /* kriva_entry belongs to D2, not this block */
      check("03", "the block sets no cookie and writes no storage", storage.cookie === "" && storage.ls.length === 0 && storage.ss.length === 0, storage);
      await page.choose("accept"); await page.go("/pricing");
      check("04", "after Accept: page view sent, GA4 + Clarity load as today", (await va(page)).sent === true && log.gtagJs >= 1 && log.clarity >= 1, { r: await va(page), log });
      check("05", "no JS errors", log.errors.length === 0, log.errors); await page.close(); }

    { const { page } = await tab(); await page.go("/"); await page.choose("reject"); await page.go("/pricing");
      const r = await va(page);
      if (rejectMode === "respect") check("06", "after Reject (respect mode): page view dropped", r && r.sent === false, r);
      else check("06", "after Reject (ignore mode): page view still sent", r && r.sent === true, r); await page.close(); }

    { const { page } = await tab(); await page.go("/?kriva_internal=1");
      check("07", "?kriva_internal=1 browser: dropped", (await va(page)).sent === false, await va(page));
      await page.go("/pricing");
      check("08", "internal flag persists to the next page: dropped", (await va(page)).sent === false, await va(page)); await page.close(); }

    { const { page } = await tab(); await page.evaluateOnNewDocument(() => localStorage.setItem("va-disable", "1")); await page.go("/");
      check("09", "localStorage va-disable: dropped", (await va(page)).sent === false, await va(page)); await page.close(); }

    { const { page } = await tab({ gpc: true }); await page.go("/");
      check("10", "Global Privacy Control: dropped", (await va(page)).sent === false, await va(page)); await page.close(); }

    { const { page } = await tab({ bot: true }); await page.go("/"); await wait(300);
      check("11", "automated browser: dropped", (await va(page)).sent === false, await va(page)); await page.close(); }
  } catch (e) { check("XX", "test run", false, String(e.stack || e)); }
  await browser.close();
  process.exit(done().ok ? 0 : 1);
})();
