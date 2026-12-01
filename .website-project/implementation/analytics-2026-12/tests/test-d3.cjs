#!/usr/bin/env node
/* D3 behaviour test (GPC sentence in the banner) on a staging folder with D3 applied.
   Usage: node tests/test-d3.cjs --root=<staged folder with D3> */
"use strict";
const { launch, checker } = require("./harness.cjs");
const root = (process.argv.find((x) => x.startsWith("--root=")) || "").slice(7);
const BASE = "Analytics stays off until you choose. Accept allows Google Analytics and Clarity. Reject keeps them off. Privacy";
const WORDING = (process.argv.find((x) => x.startsWith("--wording=")) || "--wording=long").slice(10);
const NOTE = WORDING === "short"
  ? "Your browser’s privacy signal keeps analytics off here, even after Accept."
  : "Your browser sends a Global Privacy Control signal, so analytics stays off on this site even if you choose Accept.";
const text = (page) => page.evaluate(() => document.getElementById("kriva-consent-title").textContent.replace(/\s+/g, " ").trim());
const html = (page) => page.evaluate(() => document.getElementById("kriva-consent").innerHTML);

(async () => {
  const { browser, tab } = await launch(root);
  const { check, done } = checker("D3-");
  try {
    { const { page, log } = await tab(); await page.go("/");
      check("01", "normal browser: banner text unchanged, word for word", (await text(page)) === BASE, await text(page));
      check("02", "normal browser: no GPC sentence in the markup", !(await html(page)).includes("Global Privacy Control"));
      check("03", "no JS errors", log.errors.length === 0, log.errors); await page.close(); }
    { const { page, log } = await tab({ gpc: true }); await page.go("/");
      check("04", "GPC browser: sentence shown inside the banner text", (await text(page)) === BASE.replace("Reject keeps them off.", "Reject keeps them off. " + NOTE), await text(page));
      check("05", "GPC browser: buttons unchanged (Reject, Accept)", (await page.evaluate(() => [...document.querySelectorAll("#kriva-consent button")].map((b) => b.textContent).join(","))) === "Reject,Accept");
      await page.choose("accept"); await page.go("/pricing");
      check("06", "GPC browser: Accept still loads nothing (unchanged)", log.gtagJs === 0 && log.clarity === 0, log); await page.close(); }
  } catch (e) { check("XX", "test run", false, String(e.stack || e)); }
  await browser.close();
  process.exit(done().ok ? 0 : 1);
})();
