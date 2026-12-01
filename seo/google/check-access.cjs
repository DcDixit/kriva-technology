#!/usr/bin/env node
/**
 * Verifies read access to Search Console and GA4 for KRIVA. Read-only.
 * Run: node seo/google/check-access.cjs
 * Prints which Search Console property to use; exits 1 if either connection fails.
 */
"use strict";
const { api, loadKey, keyPath, explain, GA4_PROPERTY_ID, SITE_ORIGIN } = require("./google-auth.cjs");

(async () => {
  let ok = true;
  let key;
  try {
    key = loadKey();
    console.log(`Key:              ${keyPath()}`);
    console.log(`Service account:  ${key.client_email}`);
  } catch (e) {
    console.error(`KEY: ${e.message}`);
    process.exit(1);
  }

  // Search Console
  try {
    const { siteEntry = [] } = await api("GET", "https://www.googleapis.com/webmasters/v3/sites");
    const mine = siteEntry.filter((s) => /krivatechnologies\.com/.test(s.siteUrl));
    if (!mine.length) {
      ok = false;
      console.log(`\nSearch Console:   CONNECTED, but no krivatechnologies.com property is shared with ${key.client_email}.`);
      console.log(`                  Add that email as a user in Search Console > Settings > Users and permissions.`);
    } else {
      console.log(`\nSearch Console:   OK`);
      for (const s of mine) console.log(`  ${s.siteUrl.padEnd(45)} ${s.permissionLevel}`);
      const prop = mine.find((s) => s.siteUrl.startsWith("sc-domain:")) || mine[0];
      if (prop.permissionLevel === "siteUnverifiedUser") {
        ok = false;
        console.log("  Permission is 'unverified': the API will not return data.");
      }
      const enc = encodeURIComponent(prop.siteUrl);
      const probe = await api("POST", `https://www.googleapis.com/webmasters/v3/sites/${enc}/searchAnalytics/query`, {
        startDate: isoDaysAgo(30),
        endDate: isoDaysAgo(3),
        rowLimit: 1,
      });
      const r = (probe.rows || [])[0];
      console.log(`  Probe (last ~28d totals): ${r ? `${r.clicks} clicks, ${r.impressions} impressions` : "no rows returned"}`);
      const insp = await api("POST", "https://searchconsole.googleapis.com/v1/urlInspection/index:inspect", {
        inspectionUrl: `${SITE_ORIGIN}/`,
        siteUrl: prop.siteUrl,
      });
      const ir = insp.inspectionResult && insp.inspectionResult.indexStatusResult;
      console.log(`  URL Inspection (/): ${ir ? `${ir.coverageState}; last crawl ${ir.lastCrawlTime || "n/a"}` : "no result"}`);
      console.log(`  Property used by pull-baseline: ${prop.siteUrl}`);
    }
  } catch (e) {
    ok = false;
    console.log(`\nSearch Console:   FAILED\n  ${e.message}\n  ${explain(e)}`);
  }

  // GA4
  try {
    const rep = await api("POST", `https://analyticsdata.googleapis.com/v1beta/properties/${GA4_PROPERTY_ID}:runReport`, {
      dateRanges: [{ startDate: "28daysAgo", endDate: "yesterday" }],
      metrics: [{ name: "totalUsers" }, { name: "sessions" }],
    });
    const v = rep.rows && rep.rows[0] ? rep.rows[0].metricValues.map((m) => m.value) : ["0", "0"];
    console.log(`\nGA4 (${GA4_PROPERTY_ID}):  OK  last 28 days: ${v[0]} users, ${v[1]} sessions`);
  } catch (e) {
    ok = false;
    console.log(`\nGA4 (${GA4_PROPERTY_ID}):  FAILED\n  ${e.message}\n  ${explain(e)}`);
  }

  console.log(ok ? "\nBoth connections work. Next: node seo/google/pull-baseline.cjs" : "\nFix the item(s) above, then re-run.");
  process.exit(ok ? 0 : 1);
})();

function isoDaysAgo(n) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - n);
  return d.toISOString().slice(0, 10);
}
