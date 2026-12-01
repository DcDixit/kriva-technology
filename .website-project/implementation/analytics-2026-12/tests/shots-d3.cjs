#!/usr/bin/env node
/* Screenshots of the banner with and without D3 (normal vs GPC browser), phone and desktop widths.
   Runs on a staging folder with D3 applied; nothing leaves the machine (harness aborts external requests).
   Usage: node tests/shots-d3.cjs --root=<staged folder with D3> --out=<folder> */
"use strict";
const fs = require("fs");
const path = require("path");
const { launch } = require("./harness.cjs");
const arg = (k) => (process.argv.find((x) => x.startsWith("--" + k + "=")) || "").split("=").slice(1).join("=");
const root = arg("root"), out = path.resolve(arg("out"));
fs.mkdirSync(out, { recursive: true });

(async () => {
  const { browser, tab } = await launch(root);
  const rows = [];
  for (const [w, h] of [[375, 812], [1280, 800]]) {
    for (const gpc of [false, true]) {
      const { page, ctx } = await tab({ gpc });
      await page.setViewport({ width: w, height: h });
      await page.go("/");
      const box = await page.evaluate(() => { const r = document.getElementById("kriva-consent").getBoundingClientRect(); return { top: Math.round(r.top), height: Math.round(r.height) }; });
      const file = `banner-${w}-${gpc ? "gpc" : "normal"}.png`;
      await page.screenshot({ path: path.join(out, file), clip: { x: 0, y: Math.max(0, box.top - 12), width: w, height: Math.min(h, box.height + 24) } });
      rows.push({ width: w, browser: gpc ? "GPC" : "normal", bannerHeightPx: box.height, viewportShare: Math.round((box.height / h) * 100) + "%", file });
      await ctx.close();
    }
  }
  await browser.close();
  fs.writeFileSync(path.join(out, "sizes.json"), JSON.stringify(rows, null, 1));
  console.table(rows);
})();
