#!/usr/bin/env node
/* Week-over-week comparison: Search Console (and GA4 when the API is available). READ-ONLY.

   Two input routes, same output:
     A) API (service account, see google-auth.cjs):
          node seo/google/compare-weeks.cjs
     B) Search Console UI export, no API key needed:
          GSC > Performance > Search results > Date > Compare > Custom:
            first range 2026-11-24..2026-11-30, compare to 2026-11-17..2026-11-23
          Export > Download CSV, unzip into a folder, then:
          node seo/google/compare-weeks.cjs --export=path/to/unzipped-folder

   Options: --cur=2026-11-24:2026-11-30 --prev=2026-11-17:2026-11-23 (defaults shown)
            --fresh  (API only: include not-yet-final data for the last 1-2 days)
   Output: seo/google/data/compare-<cur start>/ (git-ignored): raw JSON/CSV + summary.md */
"use strict";
const fs = require("fs");
const path = require("path");

const args = Object.fromEntries(process.argv.slice(2).map((a) => { const [k, v] = a.replace(/^--/, "").split("="); return [k, v === undefined ? true : v]; }));
const range = (s) => { const [startDate, endDate] = s.split(":"); return { startDate, endDate }; };
const CUR = range(args.cur || "2026-11-24:2026-11-30");
const PREV = range(args.prev || "2026-11-17:2026-11-23");
const OUT = path.join(__dirname, "data", "compare-" + CUR.startDate);
fs.mkdirSync(OUT, { recursive: true });
const save = (n, d) => fs.writeFileSync(path.join(OUT, n), typeof d === "string" ? d : JSON.stringify(d, null, 2));

/* ---------- normalised shape: { dim: { key: { cur:{clicks,impressions,ctr,position}, prev:{...} } } } ---------- */
const DIMS = ["query", "page", "country", "device", "date"];
const data = {};
const totals = { cur: null, prev: null };
const notes = [];

/* ---------- route B: UI export ---------- */
function parseCsv(text) {
  const rows = []; let row = [], cell = "", q = false;
  text = text.replace(/^﻿/, "");
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') q = false; else cell += c; }
    else if (c === '"') q = true; else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; row.push(cell); rows.push(row); row = []; cell = ""; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((x) => x !== ""));
}
const num = (v) => { if (v === undefined || v === "") return 0; const n = parseFloat(String(v).replace(/[%,\s]/g, "")); return isNaN(n) ? 0 : n; };

function readExport(dir) {
  const files = { query: /quer/i, page: /page/i, country: /countr/i, device: /device/i, date: /date|chart/i };
  const found = fs.readdirSync(dir).filter((f) => /\.csv$/i.test(f));
  for (const [dim, re] of Object.entries(files)) {
    const f = found.find((x) => re.test(x));
    if (!f) { notes.push(`export: no CSV for ${dim}`); continue; }
    const rows = parseCsv(fs.readFileSync(path.join(dir, f), "utf8"));
    const head = rows[0];
    /* Metric columns end in Clicks/Impressions/CTR/Position; the text before that names the period. */
    const cols = head.map((h, i) => { const m = /^(.*?)\s*(Clicks|Impressions|CTR|Position)$/i.exec(h.trim()); return m ? { i, period: m[1].trim(), metric: m[2].toLowerCase() } : null; }).filter(Boolean);
    const periods = [...new Set(cols.map((c) => c.period))];
    if (periods.length !== 2) throw new Error(`${f}: expected a two-period comparison export, found periods ${JSON.stringify(periods)}. Use Date > Compare in GSC before exporting.`);
    /* Which label is the earlier week? "Previous ..." wins; else the label containing the earlier date; else GSC's order (current first). */
    let prevLabel = periods.find((p) => /previous|prev/i.test(p));
    if (!prevLabel) {
      const firstDate = (p) => { const d = Date.parse((p.match(/\d{1,4}[\/-]\d{1,2}[\/-]\d{1,4}/) || [])[0]); return isNaN(d) ? null : d; };
      const [a, b] = periods.map(firstDate);
      prevLabel = a !== null && b !== null ? (a < b ? periods[0] : periods[1]) : periods[1];
    }
    notes.push(`export ${dim}: ${f}; previous = "${prevLabel}", current = "${periods.find((p) => p !== prevLabel)}"`);
    data[dim] = {};
    for (const r of rows.slice(1)) {
      const key = r[0];
      const rec = { cur: { clicks: 0, impressions: 0, ctr: 0, position: 0 }, prev: { clicks: 0, impressions: 0, ctr: 0, position: 0 } };
      for (const c of cols) rec[c.period === prevLabel ? "prev" : "cur"][c.metric] = num(r[c.i]);
      data[dim][key] = rec;
    }
  }
  /* Totals from the date table (every day, nothing anonymised away). */
  if (data.date) {
    for (const p of ["cur", "prev"]) {
      const v = Object.values(data.date).map((r) => r[p]);
      const clicks = v.reduce((s, x) => s + x.clicks, 0), impressions = v.reduce((s, x) => s + x.impressions, 0);
      const pos = impressions ? v.reduce((s, x) => s + x.position * x.impressions, 0) / impressions : 0;
      totals[p] = { clicks, impressions, ctr: impressions ? (clicks / impressions) * 100 : 0, position: pos, source: "date table (position impression-weighted)" };
    }
  }
}

/* ---------- route A: API ---------- */
async function readApi() {
  const { api, GA4_PROPERTY_ID } = require("./google-auth.cjs");
  const { siteEntry = [] } = await api("GET", "https://www.googleapis.com/webmasters/v3/sites");
  const mine = siteEntry.filter((s) => /krivatechnologies\.com/.test(s.siteUrl) && s.permissionLevel !== "siteUnverifiedUser");
  if (!mine.length) throw new Error("No verified krivatechnologies.com Search Console property is shared with the service account.");
  const site = (mine.find((s) => s.siteUrl.startsWith("sc-domain:")) || mine[0]).siteUrl;
  notes.push("GSC property: " + site + (args.fresh ? " (dataState=all, includes fresh data)" : " (final data only)"));
  const url = `https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(site)}/searchAnalytics/query`;
  const q = async (r, dimensions) => {
    const body = { ...r, dimensions, rowLimit: 25000, ...(args.fresh ? { dataState: "all" } : {}) };
    return (await api("POST", url, body)).rows || [];
  };
  for (const [p, r] of [["cur", CUR], ["prev", PREV]]) {
    const t = (await q(r, []))[0] || { clicks: 0, impressions: 0, ctr: 0, position: 0 };
    totals[p] = { clicks: t.clicks, impressions: t.impressions, ctr: t.ctr * 100, position: t.position, source: "API totals" };
    save(`gsc-${p}-totals.json`, t);
    for (const dim of DIMS) {
      const rows = await q(r, [dim]);
      save(`gsc-${p}-${dim}.json`, rows);
      data[dim] = data[dim] || {};
      for (const row of rows) {
        const rec = (data[dim][row.keys[0]] = data[dim][row.keys[0]] || { cur: { clicks: 0, impressions: 0, ctr: 0, position: 0 }, prev: { clicks: 0, impressions: 0, ctr: 0, position: 0 } });
        rec[p] = { clicks: row.clicks, impressions: row.impressions, ctr: row.ctr * 100, position: row.position };
      }
    }
  }
  /* Page x query, to explain page movements. */
  for (const [p, r] of [["cur", CUR], ["prev", PREV]]) save(`gsc-${p}-page-query.json`, await q(r, ["page", "query"]));

  /* GA4, both weeks in one request per report (consent-gated: only visitors who clicked Accept). */
  const ga = async (name, dimensions, metrics) => {
    try {
      const res = await api("POST", `https://analyticsdata.googleapis.com/v1beta/properties/${GA4_PROPERTY_ID}:runReport`, {
        dateRanges: [{ ...CUR, name: "cur" }, { ...PREV, name: "prev" }], dimensions: dimensions.map((n) => ({ name: n })), metrics: metrics.map((n) => ({ name: n })), limit: 1000,
      });
      save(`ga4-${name}.json`, res);
      return res;
    } catch (e) { notes.push(`GA4 ${name} failed: ${e.message}`); return null; }
  };
  const S = ["activeUsers", "newUsers", "sessions", "screenPageViews", "keyEvents"];
  const ga4 = {};
  ga4.totals = await ga("totals", [], S);
  ga4.channel = await ga("channel", ["sessionDefaultChannelGroup"], S);
  ga4.country = await ga("country-city", ["country", "city"], S);
  ga4.landing = await ga("landing", ["landingPagePlusQueryString", "sessionSourceMedium"], ["sessions", "activeUsers"]);
  ga4.events = await ga("events", ["eventName"], ["eventCount", "totalUsers"]);
  return ga4;
}

/* ---------- report ---------- */
const f1 = (n) => (Math.round(n * 10) / 10).toString();
const pct = (a, b) => (b === 0 ? (a === 0 ? "0%" : "new") : ((a - b) / b * 100 >= 0 ? "+" : "") + Math.round((a - b) / b * 100) + "%");
const shortPage = (k) => k.replace(/^https?:\/\/(www\.)?krivatechnologies\.com/, "") || "/";

function table(dim, limit = 25) {
  const rows = Object.entries(data[dim] || {}).map(([k, r]) => ({ k: dim === "page" ? shortPage(k) : k, ...r }));
  rows.sort((a, b) => (b.cur.impressions + b.prev.impressions) - (a.cur.impressions + a.prev.impressions));
  const lines = [`| ${dim} | clicks prev → cur | impr. prev → cur | Δ impr. | CTR prev → cur | pos. prev → cur |`, "|---|---|---|---|---|---|"];
  for (const r of rows.slice(0, limit)) {
    lines.push(`| ${r.k.replace(/\|/g, "/")} | ${r.prev.clicks} → ${r.cur.clicks} | ${r.prev.impressions} → ${r.cur.impressions} | ${pct(r.cur.impressions, r.prev.impressions)} | ${f1(r.prev.ctr)}% → ${f1(r.cur.ctr)}% | ${r.prev.position ? f1(r.prev.position) : "–"} → ${r.cur.position ? f1(r.cur.position) : "–"} |`);
  }
  if (rows.length > limit) lines.push(`| … ${rows.length - limit} more rows in the raw files | | | | | |`);
  return { md: lines.join("\n"), rows };
}

/* "Significant" at this volume: at least 2 clicks of movement, or impressions moving by 20+ and 50%+,
   or a 3+ position move on a row with 10+ impressions in both weeks. Small numbers: treat as signals, not trends. */
function movers(dim) {
  return Object.entries(data[dim] || {}).map(([k, r]) => ({ k: dim === "page" ? shortPage(k) : k, ...r })).filter((r) => {
    const dc = r.cur.clicks - r.prev.clicks, di = r.cur.impressions - r.prev.impressions;
    const both = r.cur.impressions >= 10 && r.prev.impressions >= 10;
    return Math.abs(dc) >= 2 || (Math.abs(di) >= 20 && Math.abs(di) >= 0.5 * Math.max(r.prev.impressions, 1)) || (both && Math.abs(r.cur.position - r.prev.position) >= 3);
  }).sort((a, b) => Math.abs(b.cur.impressions - b.prev.impressions) - Math.abs(a.cur.impressions - a.prev.impressions));
}

(async () => {
  let ga4 = null;
  if (args.export) readExport(path.resolve(String(args.export)));
  else ga4 = await readApi();
  save("normalised.json", { CUR, PREV, totals, data, notes });

  const t = totals;
  const md = [`# Search Console: ${CUR.startDate}..${CUR.endDate} vs ${PREV.startDate}..${PREV.endDate}`, "", `Source: ${args.export ? "GSC UI export (" + args.export + ")" : "Search Console API"}. Generated ${new Date().toISOString()}.`, ""];
  if (t.cur && t.prev) {
    md.push("## Totals", "", "| metric | previous | current | change |", "|---|---|---|---|");
    md.push(`| Clicks | ${t.prev.clicks} | ${t.cur.clicks} | ${pct(t.cur.clicks, t.prev.clicks)} |`);
    md.push(`| Impressions | ${t.prev.impressions} | ${t.cur.impressions} | ${pct(t.cur.impressions, t.prev.impressions)} |`);
    md.push(`| CTR | ${f1(t.prev.ctr)}% | ${f1(t.cur.ctr)}% | ${f1(t.cur.ctr - t.prev.ctr)} pts |`);
    md.push(`| Avg. position | ${f1(t.prev.position)} | ${f1(t.cur.position)} | ${f1(t.cur.position - t.prev.position)} (lower is better) |`, "", `Totals source: ${t.cur.source}.`, "");
  }
  for (const dim of ["date", "country", "device", "page", "query"]) {
    if (!data[dim]) continue;
    md.push(`## By ${dim}`, "", table(dim, dim === "date" ? 14 : 25).md, "");
    if (dim === "page" || dim === "query" || dim === "country") {
      const m = movers(dim);
      md.push(`**Notable movers (${dim})**: ` + (m.length ? m.slice(0, 15).map((r) => `${r.k} (clicks ${r.prev.clicks}→${r.cur.clicks}, impr. ${r.prev.impressions}→${r.cur.impressions}, pos. ${f1(r.prev.position)}→${f1(r.cur.position)})`).join("; ") : "none above the threshold") + "", "");
    }
  }
  if (ga4 && ga4.totals) {
    md.push("## GA4 (consent-gated: Accept-clickers only, both weeks)", "", "Raw reports saved as ga4-*.json. Read country-city for office (Ahmedabad) and data-centre cities before quoting.", "");
    const rows = (ga4.totals.rows || []).map((r) => r.dimensionValues.map((d) => d.value).join(" ") + ": " + ga4.totals.metricHeaders.map((h, i) => h.name + "=" + r.metricValues[i].value).join(", "));
    md.push(...rows.map((r) => "- " + r), "");
  }
  md.push("## Notes", "", ...notes.map((n) => "- " + n), "- Search Console hides anonymised queries, so query rows sum to less than the totals.", "- Weekly figures this small (single-digit clicks) move a lot on one or two visits. Read direction across 4+ weeks before calling a trend.", "");
  save("summary.md", md.join("\n"));
  console.log(md.join("\n"));
  console.log("\nSaved to " + OUT);
})().catch((e) => {
  console.error("FAILED: " + e.message);
  if (/key|credential|ENOENT|service account/i.test(e.message)) console.error("No API access yet. Use the --export route (see the header of this file).");
  process.exit(1);
});
