#!/usr/bin/env node
/**
 * Pulls a read-only Search Console + GA4 baseline for KRIVA and saves raw API
 * responses (JSON) plus flat CSVs. Nothing is estimated: every number in the
 * output comes straight from an API response; failed calls are recorded as
 * failures in manifest.json, never filled in.
 *
 * Run:   node seo/google/pull-baseline.cjs [--days=90] [--skip-inspection]
 * Output: seo/google/data/<YYYY-MM-DD>/   (seo/ is in .vercelignore; never deployed)
 *
 * Quotas (Google defaults): URL Inspection 2,000/day and 600/min per property
 * (we inspect ~75 URLs at 4/sec); Search Analytics 1,200 queries/min per site;
 * GA4 Data API tokens are reported back per call (manifest.ga4QuotaAfterLastCall).
 * 429 and 5xx responses are retried 3 times with back-off (google-auth.cjs);
 * anything still failing is listed in manifest.failures.
 *
 * Periods: "current" = the last N days ending 3 days ago (Search Console data
 * lag), "previous" = the N days before that. The same dates are used for GA4.
 */
"use strict";
const fs = require("fs");
const path = require("path");
const { api, explain, GA4_PROPERTY_ID, SITE_ORIGIN } = require("./google-auth.cjs");

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, v] = a.replace(/^--/, "").split("=");
    return [k, v === undefined ? true : v];
  })
);
const DAYS = Number(args.days || 90);
const RUN_DATE = new Date().toISOString().slice(0, 10);
const OUT = path.join(__dirname, "data", RUN_DATE);
fs.mkdirSync(OUT, { recursive: true });

const manifest = { runAt: new Date().toISOString(), days: DAYS, periods: {}, files: [], failures: [], notes: [] };

const iso = (d) => d.toISOString().slice(0, 10);
const shift = (d, n) => {
  const x = new Date(d);
  x.setUTCDate(x.getUTCDate() + n);
  return x;
};
const curEnd = shift(new Date(RUN_DATE), -3);
const curStart = shift(curEnd, -(DAYS - 1));
const prevEnd = shift(curStart, -1);
const prevStart = shift(prevEnd, -(DAYS - 1));
const PERIODS = {
  current: { startDate: iso(curStart), endDate: iso(curEnd) },
  previous: { startDate: iso(prevStart), endDate: iso(prevEnd) },
};
manifest.periods = PERIODS;

function save(name, data) {
  fs.writeFileSync(path.join(OUT, name), typeof data === "string" ? data : JSON.stringify(data, null, 2));
  manifest.files.push(name);
}
function csv(rows, cols) {
  const esc = (v) => {
    const s = v === undefined || v === null ? "" : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [cols.join(","), ...rows.map((r) => cols.map((c) => esc(r[c])).join(","))].join("\n") + "\n";
}
async function safe(label, fn) {
  try {
    return await fn();
  } catch (e) {
    manifest.failures.push({ label, error: e.message, hint: explain(e) });
    console.log(`  FAILED ${label}: ${e.message}`);
    return null;
  }
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------------- Search Console ----------------
async function pickProperty() {
  const { siteEntry = [] } = await api("GET", "https://www.googleapis.com/webmasters/v3/sites");
  const mine = siteEntry.filter((s) => /krivatechnologies\.com/.test(s.siteUrl) && s.permissionLevel !== "siteUnverifiedUser");
  if (!mine.length) throw new Error("No verified krivatechnologies.com property is shared with the service account.");
  save("gsc-sites.json", siteEntry);
  return (mine.find((s) => s.siteUrl.startsWith("sc-domain:")) || mine[0]).siteUrl;
}

async function gscQuery(site, period, dimensions, extra = {}) {
  const url = `https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(site)}/searchAnalytics/query`;
  const rows = [];
  for (let startRow = 0; ; startRow += 25000) {
    const body = { ...PERIODS[period], dimensions, rowLimit: 25000, startRow, ...extra };
    const res = await api("POST", url, body);
    const got = res.rows || [];
    rows.push(...got);
    if (got.length < 25000) return { request: { ...PERIODS[period], dimensions, ...extra }, responseAggregationType: res.responseAggregationType, rows };
  }
}
const flat = (dims, rows) =>
  rows.map((r) => {
    const o = {};
    dims.forEach((d, i) => (o[d] = r.keys[i]));
    return { ...o, clicks: r.clicks, impressions: r.impressions, ctr: +(r.ctr * 100).toFixed(2), position: +r.position.toFixed(1) };
  });

async function pullGsc(site) {
  const sets = [
    ["totals", []],
    ["date", ["date"]],
    ["query", ["query"]],
    ["page", ["page"]],
    ["country", ["country"]],
    ["device", ["device"]],
    ["page-query", ["page", "query"]],
    ["country-query", ["country", "query"]],
    ["country-page", ["country", "page"]],
  ];
  const pages = {};
  for (const period of Object.keys(PERIODS)) {
    for (const [name, dims] of sets) {
      console.log(`  GSC ${period} ${name}`);
      const res = await safe(`gsc ${period} ${name}`, () => gscQuery(site, period, dims));
      if (!res) continue;
      save(`gsc-${period}-${name}.json`, res);
      if (dims.length) save(`gsc-${period}-${name}.csv`, csv(flat(dims, res.rows), [...dims, "clicks", "impressions", "ctr", "position"]));
      if (name === "page") pages[period] = res.rows.map((r) => r.keys[0]);
    }
  }
  manifest.notes.push(
    "Search Console hides rare (anonymised) queries, so per-query rows add up to less than the totals file. Use gsc-*-totals.json for site totals."
  );
  const sm = await safe("gsc sitemaps", () => api("GET", `https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(site)}/sitemaps`));
  if (sm) save("gsc-sitemaps.json", sm);
  return pages;
}

// ---------------- URL Inspection ----------------
async function sitemapUrls() {
  const xml = await (await fetch(`${SITE_ORIGIN}/sitemap.xml`)).text();
  return [...xml.matchAll(/<loc>([^<]+)<\/loc>\s*(?:<lastmod>([^<]+)<\/lastmod>)?/g)].map((m) => ({ url: m[1].trim(), lastmod: m[2] || "" }));
}

// URLs that should NOT be indexed (redirected / merged) but may still be in Google's index.
const LEGACY = [
  "/services/ui-ux-design",
  "/kriva-technologies.html",
  "/index.html",
  "https://www.krivatechnologies.com/",
  "http://krivatechnologies.com/",
];

async function inspect(site, gscPages) {
  const sm = await sitemapUrls();
  const inSitemap = new Set(sm.map((s) => s.url));
  const extra = new Set();
  for (const l of LEGACY) extra.add(l.startsWith("http") ? l : SITE_ORIGIN + l);
  // Pages Google shows in search that are not in the sitemap (possible duplicates / old URLs).
  for (const u of [...(gscPages.current || []), ...(gscPages.previous || [])]) if (!inSitemap.has(u)) extra.add(u);
  const targets = [...sm.map((s) => ({ ...s, source: "sitemap" })), ...[...extra].filter((u) => !inSitemap.has(u)).slice(0, 60).map((u) => ({ url: u, lastmod: "", source: "not-in-sitemap" }))];
  console.log(`  URL Inspection: ${targets.length} URLs (${sm.length} from sitemap)`);
  const raw = [];
  const rows = [];
  for (const t of targets) {
    const res = await safe(`inspect ${t.url}`, () =>
      api("POST", "https://searchconsole.googleapis.com/v1/urlInspection/index:inspect", { inspectionUrl: t.url, siteUrl: site, languageCode: "en-GB" })
    );
    await sleep(250); // quota: 600/min, 2000/day per property
    if (!res) continue;
    raw.push({ url: t.url, source: t.source, result: res.inspectionResult });
    const ir = (res.inspectionResult && res.inspectionResult.indexStatusResult) || {};
    rows.push({
      url: t.url,
      source: t.source,
      sitemapLastmod: t.lastmod,
      verdict: ir.verdict,
      coverageState: ir.coverageState,
      indexingState: ir.indexingState,
      robotsTxtState: ir.robotsTxtState,
      pageFetchState: ir.pageFetchState,
      lastCrawlTime: ir.lastCrawlTime || "",
      crawledAs: ir.crawledAs || "",
      googleCanonical: ir.googleCanonical || "",
      userCanonical: ir.userCanonical || "",
      canonicalMismatch: ir.googleCanonical && ir.userCanonical && ir.googleCanonical !== ir.userCanonical ? "YES" : "",
      sitemapsKnown: (ir.sitemap || []).join(" "),
      referringUrls: (ir.referringUrls || []).length,
    });
  }
  save("url-inspection.json", raw);
  save("url-inspection.csv", csv(rows, Object.keys(rows[0] || { url: 1 })));
  manifest.notes.push(
    "URL Inspection gives Google's indexed-version status, last crawl time and canonicals per URL. It does NOT give: first-indexed date, the site-wide Page indexing (coverage) counts, crawl stats, or a live-test render. Those need the Search Console UI (Indexing > Pages, Settings > Crawl stats) or a manual Live Test."
  );
}

// ---------------- GA4 ----------------
async function ga(period, name, body) {
  const url = `https://analyticsdata.googleapis.com/v1beta/properties/${GA4_PROPERTY_ID}:runReport`;
  const full = { dateRanges: [PERIODS[period]], limit: 10000, keepEmptyRows: false, returnPropertyQuota: true, ...body };
  let res = await safe(`ga4 ${period} ${name}`, async () => {
    try {
      return await api("POST", url, full);
    } catch (e) {
      // Older properties: keyEvents may be rejected; retry without it rather than invent a value.
      if (/keyEvents/.test(e.message)) {
        manifest.notes.push(`ga4 ${name}: keyEvents metric rejected; pulled without it.`);
        return api("POST", url, { ...full, metrics: full.metrics.filter((m) => m.name !== "keyEvents") });
      }
      throw e;
    }
  });
  if (!res) return;
  if (res.propertyQuota) manifest.ga4QuotaAfterLastCall = res.propertyQuota; // tokensPerDay / tokensPerHour remaining
  if (res.rowCount > (res.rows || []).length) manifest.notes.push(`ga4 ${period} ${name}: ${res.rowCount} rows exist, ${res.rows.length} returned (limit).`);
  save(`ga4-${period}-${name}.json`, res);
  const dh = (res.dimensionHeaders || []).map((h) => h.name);
  const mh = (res.metricHeaders || []).map((h) => h.name);
  const rows = (res.rows || []).map((r) => {
    const o = {};
    dh.forEach((d, i) => (o[d] = r.dimensionValues[i].value));
    mh.forEach((m, i) => (o[m] = r.metricValues[i].value));
    return o;
  });
  save(`ga4-${period}-${name}.csv`, csv(rows, [...dh, ...mh]));
}

const M = (...n) => n.map((name) => ({ name }));
const D = (...n) => n.map((name) => ({ name }));
const SESSION_METRICS = M("totalUsers", "newUsers", "sessions", "engagedSessions", "engagementRate", "averageSessionDuration", "userEngagementDuration", "screenPageViews", "keyEvents");
const eq = (fieldName, value) => ({ filter: { fieldName, stringFilter: { matchType: "EXACT", value } } });

async function pullGa4() {
  const meta = await safe("ga4 metadata", () => api("GET", `https://analyticsdata.googleapis.com/v1beta/properties/${GA4_PROPERTY_ID}/metadata`));
  if (meta) {
    save("ga4-metadata-custom.json", {
      customDimensions: (meta.dimensions || []).filter((d) => d.customDefinition),
      customMetrics: (meta.metrics || []).filter((m) => m.customDefinition),
    });
  }
  for (const period of Object.keys(PERIODS)) {
    console.log(`  GA4 ${period}`);
    await ga(period, "totals", { metrics: SESSION_METRICS });
    await ga(period, "date", { dimensions: D("date"), metrics: M("totalUsers", "sessions", "engagedSessions", "keyEvents") });
    await ga(period, "channel", { dimensions: D("sessionDefaultChannelGroup"), metrics: SESSION_METRICS });
    await ga(period, "source-medium", { dimensions: D("sessionSourceMedium"), metrics: SESSION_METRICS });
    await ga(period, "country", { dimensions: D("country"), metrics: SESSION_METRICS });
    await ga(period, "country-city", { dimensions: D("country", "city"), metrics: M("totalUsers", "sessions", "engagementRate", "averageSessionDuration") });
    await ga(period, "landing-channel", { dimensions: D("landingPage", "sessionDefaultChannelGroup"), metrics: SESSION_METRICS });
    await ga(period, "landing-organic", { dimensions: D("landingPage"), metrics: SESSION_METRICS, dimensionFilter: eq("sessionDefaultChannelGroup", "Organic Search") });
    await ga(period, "landing-us", { dimensions: D("landingPage", "sessionDefaultChannelGroup"), metrics: SESSION_METRICS, dimensionFilter: eq("country", "United States") });
    await ga(period, "pages", { dimensions: D("pagePath"), metrics: M("screenPageViews", "totalUsers", "userEngagementDuration", "keyEvents") });
    await ga(period, "events", { dimensions: D("eventName"), metrics: M("eventCount", "totalUsers") });
    await ga(period, "events-page", { dimensions: D("eventName", "pagePath"), metrics: M("eventCount", "totalUsers") });
    await ga(period, "contact-referrer", {
      dimensions: D("pagePath", "pageReferrer"),
      metrics: M("screenPageViews", "totalUsers"),
      dimensionFilter: { filter: { fieldName: "pagePath", stringFilter: { matchType: "BEGINS_WITH", value: "/contact" } } },
    });
    await ga(period, "device", { dimensions: D("deviceCategory"), metrics: SESSION_METRICS });
  }
  manifest.notes.push(
    "GA4 loads only after a visitor clicks Accept on the consent banner (live since 2026-11-22), so GA4 counts after that date are a consenting subset, not all visitors. Do not compare the two periods as like-for-like across that date."
  );
}

(async () => {
  console.log(`Periods: current ${PERIODS.current.startDate}..${PERIODS.current.endDate}, previous ${PERIODS.previous.startDate}..${PERIODS.previous.endDate}`);
  console.log(`Output:  ${OUT}`);
  const site = await safe("gsc property", pickProperty);
  manifest.gscProperty = site;
  let gscPages = {};
  if (site) {
    gscPages = (await pullGsc(site)) || {};
    if (!args["skip-inspection"]) await inspect(site, gscPages);
  }
  await pullGa4();
  save("manifest.json", manifest);
  console.log(`\nSaved ${manifest.files.length} files. Failures: ${manifest.failures.length}`);
  for (const f of manifest.failures) console.log(`  - ${f.label}: ${f.hint || f.error}`);
  process.exit(manifest.failures.length ? 2 : 0);
})();
