/* Test harness: serves a STAGING folder as https://krivatechnologies.com inside headless Chrome.
   - Real gtag.js may load (opts.realGtag); every GA4 /g/collect hit is answered locally (204) and recorded.
   - Clarity is stubbed (empty script), /api/* is stubbed and its POST bodies recorded, /_vercel/insights/script.js
     is replaced by a stub that applies the documented beforeSend contract to one page view.
   - Every other external request is aborted. Nothing reaches Google, Microsoft, Vercel or the mailbox. */
"use strict";
const fs = require("fs");
const path = require("path");
const { REPO } = require("../lib.cjs");
const puppeteer = require(path.join(REPO, "node_modules", "puppeteer"));

const HOST = "krivatechnologies.com";
const ORIGIN = "https://" + HOST;
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const CHROME = ["C:/Program Files/Google/Chrome/Application/chrome.exe", "/usr/bin/google-chrome"].find((p) => fs.existsSync(p));
const TYPES = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "application/javascript", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp", ".jpg": "image/jpeg", ".woff2": "font/woff2" };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/* Stand-in for Vercel's script: drains the va queue, runs every beforeSend hook on one page view, records the outcome. */
const VA_STUB = "(function(){var hooks=[];(window.vaq||[]).forEach(function(a){if(a[0]==='beforeSend')hooks.push(a[1]);});" +
  "var ev={type:'pageview',url:location.href};for(var i=0;i<hooks.length;i++){ev=hooks[i](ev);if(!ev)break;}" +
  "window.__vaResult={hooks:hooks.length,sent:!!ev};})();";

function parseHits(url, body) {
  const base = Object.fromEntries(new URL(url).searchParams);
  return (body ? body.split("\n").filter(Boolean) : [""]).map((l) => Object.assign({}, base, Object.fromEntries(new URLSearchParams(l))));
}

async function launch(root) {
  root = path.resolve(root);
  const rewrites = new Map((JSON.parse(fs.readFileSync(path.join(root, "vercel.json"), "utf8")).rewrites || []).map((r) => [r.source, r.destination]));
  /* No background traffic from Chrome itself (updates, safe browsing, sync, metrics). */
  const browser = await puppeteer.launch({
    headless: true, executablePath: CHROME,
    args: ["--no-sandbox", "--disable-background-networking", "--disable-component-update", "--disable-sync", "--disable-domain-reliability",
      "--disable-client-side-phishing-detection", "--safebrowsing-disable-auto-update", "--metrics-recording-only", "--no-first-run", "--disable-default-apps"],
  });
  /* Every request that actually leaves the machine is recorded here; only real gtag.js in opt-in WIRE mode may do so. */
  const outbound = [];
  const close = browser.close.bind(browser);
  browser.close = async () => {
    console.log(`NETWORK outbound=${outbound.length}${outbound.length ? " " + JSON.stringify(outbound.slice(0, 5)) : " (every request was served locally, stubbed or blocked)"}`);
    return close();
  };

  async function tab(opts = {}) {
    const ctx = opts.ctx || (await browser.createBrowserContext());
    const page = await ctx.newPage();
    const log = { gtagJs: 0, clarity: 0, hits: [], api: [], va: 0, errors: [] };
    if (!opts.bot) {
      await page.setUserAgent(opts.ua || UA);
      await page.evaluateOnNewDocument(() => Object.defineProperty(Navigator.prototype, "webdriver", { get: () => false }));
    }
    if (opts.gpc) await page.evaluateOnNewDocument(() => Object.defineProperty(Navigator.prototype, "globalPrivacyControl", { get: () => true }));
    await page.setRequestInterception(true);
    page.on("request", (req) => {
      const u = new URL(req.url());
      const host = opts.host || HOST;
      if (u.hostname === host) {
        if (u.pathname.startsWith("/api/")) { log.api.push({ method: req.method(), path: u.pathname, body: req.postData() || "" }); return req.respond({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, channel: "gmail" }) }); }
        if (u.pathname === "/_vercel/insights/script.js") { log.va++; if (opts.blockVa) return req.abort(); return req.respond({ status: 200, contentType: "application/javascript", body: VA_STUB }); }
        let p = decodeURIComponent(u.pathname);
        if (rewrites.has(p)) p = rewrites.get(p);
        const f = path.join(root, p);
        if (!f.startsWith(root) || !fs.existsSync(f) || !fs.statSync(f).isFile()) {
          const nf = path.join(root, "404.html");
          /* Like Vercel: page-like paths get the site's 404.html (which carries the analytics block); missing assets get an empty 404. */
          const asset = /\.(css|js|mjs|json|svg|png|webp|jpe?g|gif|avif|ico|woff2?|xml|txt|map|pdf)$/i.test(p);
          return req.respond({ status: 404, contentType: "text/html; charset=utf-8", body: fs.existsSync(nf) && !asset ? fs.readFileSync(nf) : "" });
        }
        return req.respond({ status: 200, contentType: TYPES[path.extname(f).toLowerCase()] || "application/octet-stream", body: fs.readFileSync(f) });
      }
      if (u.hostname === "www.googletagmanager.com" && u.pathname === "/gtag/js") {
        log.gtagJs++;
        if (opts.blockGtag) return req.abort();
        /* Real gtag.js only with explicit opt-in (owner's OK): it is a download request to Google. Default: empty stub. */
        if (opts.realGtag && process.env.KRIVA_ALLOW_GTAG_FETCH === "1") { outbound.push(u.hostname + u.pathname); return req.continue(); }
        return req.respond({ status: 200, contentType: "application/javascript", body: "" });
      }
      if (/google-analytics\.com$/.test(u.hostname) && /\/g\/collect/.test(u.pathname)) { log.hits.push(...parseHits(req.url(), req.postData())); return req.respond({ status: 204, body: "" }); }
      if (/clarity\.ms$/.test(u.hostname)) { log.clarity++; return req.respond({ status: 200, contentType: "application/javascript", body: "" }); }
      return req.abort();
    });
    page.on("pageerror", (e) => log.errors.push(String(e.message).slice(0, 200)));
    page.go = async (p, referer) => { await page.goto("https://" + (opts.host || HOST) + p, { waitUntil: "load", referer, timeout: 30000 }); await wait(700); };
    page.click2 = async (href) => {
      await Promise.all([page.waitForNavigation({ waitUntil: "load" }), page.evaluate((h) => { const a = [...document.querySelectorAll("a[href]")].find((x) => x.getAttribute("href") === h); if (!a) throw new Error("no link " + h); a.click(); }, href)]);
      await wait(700);
    };
    page.choose = async (v) => { await page.evaluate((v) => document.querySelector('#kriva-consent button[data-consent="' + v + '"]').click(), v); await wait(2500); };
    page.entry = () => page.evaluate(() => sessionStorage.getItem("kriva_entry"));
    page.flush = async () => { await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange"))); await wait(3500); };
    return { page, log, ctx };
  }
  return { browser, tab };
}

/* Minimal check recorder shared by the tests. */
function checker(prefix) {
  const results = [];
  const check = (id, name, pass, detail) => {
    results.push({ id: prefix + id, name, pass: !!pass, detail: pass ? undefined : detail });
    console.log((pass ? "PASS " : "FAIL ") + prefix + id + " " + name + (pass || detail === undefined ? "" : " :: " + JSON.stringify(detail).slice(0, 400)));
  };
  const done = () => { const bad = results.filter((r) => !r.pass).length; console.log(`\n${results.length - bad}/${results.length} ${prefix} checks pass`); return { results, ok: bad === 0 }; };
  return { check, done };
}

module.exports = { launch, checker, wait, ORIGIN };
