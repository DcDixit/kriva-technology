#!/usr/bin/env node
/**
 * Pulls Google Autocomplete suggestions (US English) for seed keywords.
 * Evidence that people type a phrase; it is NOT search volume. Read-only.
 * Run: node seo/audit/autocomplete.cjs > out.json
 */
"use strict";
const SEEDS = process.argv.slice(2).length ? process.argv.slice(2) : [
  "trucking company website", "trucking website design", "trucking company website cost", "trucking website builder",
  "moving company website", "moving company website design", "moving company website features", "movers website",
  "freight broker software", "freight broker tms", "freight broker website", "custom freight broker software",
  "truck dispatch software", "custom dispatch software", "dispatch software development", "trucking dispatch crm",
  "car hauler dispatch software", "auto transport software", "auto transport broker software", "car shipping website",
  "fleet management software development", "custom tms development", "build vs buy tms", "tms development cost",
  "quickbooks xero integration", "quickbooks api integration", "xero api integration developer", "quickbooks integration for trucking",
  "moving company crm", "moving company software", "logistics website design", "logistics software development company",
  "saas mvp development uk", "dispatch software cost", "trucking software development company",
];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const out = {};
  for (const q of SEEDS) {
    const u = `https://suggestqueries.google.com/complete/search?client=firefox&hl=en&gl=us&q=${encodeURIComponent(q)}`;
    try {
      const r = await fetch(u, { headers: { "user-agent": "Mozilla/5.0" } });
      const j = JSON.parse(Buffer.from(await r.arrayBuffer()).toString("latin1"));
      out[q] = j[1];
    } catch (e) {
      out[q] = { error: e.message };
    }
    await sleep(400);
  }
  console.log(JSON.stringify({ pulledAt: new Date().toISOString(), source: "Google Autocomplete, hl=en gl=us", note: "Suggestions show a phrase is typed often enough to be suggested; they carry no volume.", suggestions: out }, null, 2));
})();
