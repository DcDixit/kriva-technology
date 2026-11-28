#!/usr/bin/env node
/** Fail before deploy when public SEO signals drift.
    Run: npm run seo:check */
const fs = require("fs");
const path = require("path");

const root = __dirname;
const ORIGIN = "https://krivatechnologies.com";
const errors = [];

function fail(msg) {
  errors.push(msg);
}

function grab(html, re) {
  const m = html.match(re);
  return m ? m[1].trim() : "";
}

const vercel = JSON.parse(fs.readFileSync(path.join(root, "vercel.json"), "utf8"));
const rewriteDestinations = new Set(
  (vercel.rewrites || []).map((rule) => String(rule.destination || "").replace(/^\//, "").split("?")[0])
);
const redirectOnly = new Set(
  (vercel.redirects || [])
    .map((rule) => String(rule.source || ""))
    .filter((source) => source.endsWith(".html"))
    .map((source) => source.replace(/^\//, ""))
    .filter((file) => !rewriteDestinations.has(file))
);

const CLUSTER = {
  "en-us": ORIGIN + "/markets/us",
  "en-gb": ORIGIN + "/markets/uk",
  "en-de": ORIGIN + "/markets/de",
  "en-ae": ORIGIN + "/markets/uae",
  "en-ca": ORIGIN + "/markets/ca",
  "en-au": ORIGIN + "/markets/au",
  "x-default": ORIGIN + "/markets",
};

const files = fs.readdirSync(root).filter((f) => f.startsWith("kriva-") && f.endsWith(".html") && !redirectOnly.has(f));
const titles = new Map();
const canonicals = new Map();

for (const file of files) {
  const html = fs.readFileSync(path.join(root, file), "utf8");
  const title = grab(html, /<title>([^<]*)<\/title>/i);
  const desc = grab(html, /<meta name="description" content="([^"]*)"/i);
  const canons = html.match(/<link rel="canonical" href="([^"]+)"/gi) || [];
  const canon = grab(html, /<link rel="canonical" href="([^"]+)"/i);
  const og = grab(html, /<meta property="og:url" content="([^"]+)"/i);
  const robots = grab(html, /<meta name="robots" content="([^"]+)"/i);
  const h1 = (html.match(/<h1\b/gi) || []).length;
  const hreflangs = [...html.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)">/g)];

  if (!title) fail(file + " is missing a title");
  if (!desc) fail(file + " is missing a meta description");
  if (canons.length !== 1) fail(file + " has " + canons.length + " canonical tags");
  if (og && canon && og !== canon) fail(file + " og:url does not match canonical");
  if (!/index/i.test(robots) || /noindex/i.test(robots)) fail(file + " is not indexable: " + robots);
  if (h1 !== 1) fail(file + " has " + h1 + " h1 elements");
  if (title && titles.has(title)) fail("Duplicate title on " + file + " and " + titles.get(title));
  else if (title) titles.set(title, file);
  if (canon && canonicals.has(canon)) fail("Duplicate canonical " + canon + " on " + file + " and " + canonicals.get(canon));
  else if (canon) canonicals.set(canon, file);

  const scripts = html.match(/<script type="application\/ld\+json">[\s\S]*?<\/script>/gi) || [];
  if (!scripts.length) fail(file + " has no JSON-LD");
  for (const script of scripts) {
    const raw = script.replace(/^<script[^>]*>/i, "").replace(/<\/script>$/i, "");
    try {
      JSON.parse(raw);
    } catch (err) {
      fail(file + " has invalid JSON-LD: " + err.message);
    }
  }

  if (canon && canon.startsWith(ORIGIN + "/markets")) {
    if (hreflangs.length !== Object.keys(CLUSTER).length) {
      fail(file + " market hreflang cluster has " + hreflangs.length + " tags, expected " + Object.keys(CLUSTER).length);
    }
    for (const [code, href] of Object.entries(CLUSTER)) {
      const found = hreflangs.find((tag) => tag[1] === code);
      if (!found || found[2] !== href) fail(file + " is missing reciprocal hreflang " + code + " -> " + href);
    }
  }
}

const xml = fs.readFileSync(path.join(root, "sitemap.xml"), "utf8");
const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
const canonSet = new Set(canonicals.keys());
for (const loc of locs) {
  if (!canonSet.has(loc)) fail("Sitemap URL has no matching canonical: " + loc);
}
for (const canon of canonSet) {
  if (!locs.includes(canon)) fail("Canonical missing from sitemap: " + canon);
}
const dupLoc = locs.filter((loc, i) => locs.indexOf(loc) !== i);
if (dupLoc.length) fail("Duplicate sitemap URLs: " + [...new Set(dupLoc)].join(", "));

const robots = fs.readFileSync(path.join(root, "robots.txt"), "utf8");
const sitemaps = [...robots.matchAll(/^Sitemap:\s*(\S+)/gim)].map((m) => m[1]);
if (sitemaps.length !== 1 || sitemaps[0] !== ORIGIN + "/sitemap.xml") {
  fail("robots.txt must declare only " + ORIGIN + "/sitemap.xml, found: " + sitemaps.join(", "));
}
if (/Disallow:\s*\/\s*$/m.test(robots)) fail("robots.txt disallows the whole site");

const home = fs.readFileSync(path.join(root, "kriva-redesign.html"), "utf8");
if (!home.includes('"@id": "https://krivatechnologies.com/#organization"')) {
  fail("Homepage is missing the organization @id");
}
if (!/"logo"\s*:/.test(home)) fail("Homepage organization schema is missing a logo");

if (errors.length) {
  console.error("SEO check failed (" + errors.length + "):\n- " + errors.join("\n- "));
  process.exit(1);
}
console.log("SEO check passed. " + files.length + " indexable pages, " + locs.length + " sitemap URLs.");
