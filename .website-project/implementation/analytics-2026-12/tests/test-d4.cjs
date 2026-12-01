#!/usr/bin/env node
/* D4 behaviour test on a staging folder with D2 (--scope=all) + D4 applied.
   Part A (browser): the payload the visitor sends gains entry_referrer/entry_page. /api is stubbed.
   Part B (server, offline): the staged api/inquiry.js runs with a FAKE nodemailer; nothing is sent anywhere.
   Usage: node tests/test-d4.cjs --root=<staged folder> */
"use strict";
const path = require("path");
const Module = require("module");
const { launch, checker, wait } = require("./harness.cjs");
const root = path.resolve((process.argv.find((x) => x.startsWith("--root=")) || "").slice(7));
const G = "https://www.google.com/";

async function submitFit(page) {
  await page.type("#fit-name", "QA stub");
  await page.type("#fit-email", "qa-stub@example.com");
  await page.evaluate(() => { const s = document.getElementById("fit-ptype"); s.value = [...s.options].find((o) => o.value).value; });
  await page.type("#fit-details", "Stubbed QA submit, never sent.");
  await page.click("#fitSubmitBtn");
  await wait(2500);
}
const lastBody = (log) => { const a = log.api.filter((x) => x.method === "POST"); return a.length ? JSON.parse(a[a.length - 1].body) : null; };

async function runApi(body) {
  const sent = [];
  const fake = { createTransport: () => ({ sendMail: async (m) => { sent.push(m); return { messageId: "<qa@local>" }; }, close() {} }) };
  const orig = Module._load;
  Module._load = function (req) { return req === "nodemailer" ? fake : orig.apply(this, arguments); };
  Object.assign(process.env, { GMAIL_USER: "qa-sender@example.com", GMAIL_APP_PASSWORD: "abcdabcdabcdabcd", INQUIRY_TO: "qa-inbox@example.com", INQUIRY_CC: "" });
  const file = path.join(root, "api", "inquiry.js");
  delete require.cache[require.resolve(file)];
  const handler = require(file);
  const res = { statusCode: 0, headers: {}, setHeader(k, v) { this.headers[k] = v; }, end(b) { this.body = b; } };
  try { await handler({ method: "POST", headers: { "content-type": "application/json" }, body }, res); } finally { Module._load = orig; }
  return { res, sent };
}

(async () => {
  const { browser, tab } = await launch(root);
  const { check, done } = checker("D4-");
  try {
    /* A1. Google visitor, ignores banner, sends the fit-call form from /contact. */
    { const { page, log } = await tab(); await page.go("/", G); await page.click2("/contact"); await submitFit(page);
      const b = lastBody(log) || {};
      check("01", "contact form payload carries entry_referrer = Google origin", b.entry_referrer === G, b);
      check("02", "contact form payload carries entry_page = /", b.entry_page === "/", b);
      check("03", "original fields untouched (page=/contact, inquiry_type=fit_call)", b.page === "/contact" && b.inquiry_type === "fit_call", b);
      check("04", "no JS errors", log.errors.length === 0, log.errors); await page.close(); }
    /* A2. Direct visitor: entry_page only. */
    { const { page, log } = await tab(); await page.go("/pricing"); await page.click2("/contact"); await submitFit(page);
      const b = lastBody(log) || {};
      check("05", "direct visit: entry_page=/pricing, no entry_referrer", b.entry_page === "/pricing" && !("entry_referrer" in b), b); await page.close(); }
    /* A3. On-page inquiry forms share window.krivaSendInquiry. */
    { const { page, log } = await tab(); await page.go("/services", "https://www.bing.com/");
      await page.evaluate(() => window.krivaSendInquiry({ name: "QA stub", email: "qa-stub@example.com", inquiry_type: "page_inquiry", page: "/services" })); await wait(500);
      const b = lastBody(log) || {};
      check("06", "shared sender (on-page forms) adds the same fields", b.entry_referrer === "https://www.bing.com/" && b.entry_page === "/services", b); await page.close(); }

    /* B. Server side, fake mailer. */
    { const { res, sent } = await runApi({ name: "QA stub", email: "qa-stub@example.com", inquiry_type: "fit_call", page: "/contact", details: "x", entry_referrer: G, entry_page: "/?utm_source=news" });
      const internal = sent.find((m) => m.to === "qa-inbox@example.com") || {};
      const reply = sent.find((m) => m.to === "qa-stub@example.com") || {};
      check("07", "API ok with the new fields", res.statusCode === 200, res);
      check("08", "internal email (text) shows first page + source", /First page this visit: \/\?utm_source=news/.test(internal.text || "") && /Came from: https:\/\/www\.google\.com(\n|$)/.test(internal.text || ""), internal.text);
      check("09", "internal email (HTML) shows both rows", /First page this visit/.test(internal.html || "") && /https:\/\/www\.google\.com/.test(internal.html || ""));
      check("10", "visitor auto-reply does NOT include them", !!reply.text && !/First page this visit|Came from/.test(reply.text + reply.html), reply.subject); }
    { const { sent } = await runApi({ name: "QA stub", email: "qa-stub@example.com", page: "/contact", entry_referrer: "javascript:alert(1)//", entry_page: "//evil.example/x" });
      const t = (sent[0] || {}).text || "";
      check("11", "hostile values are dropped (no javascript:, no //host)", !/javascript|evil/.test(t) && !/First page this visit|Came from/.test(t), t); }
    { const { sent } = await runApi({ name: "QA stub", email: "qa-stub@example.com", page: "/contact", entry_page: "/a?<script>x</script>&utm_source=y" });
      const m = sent[0] || {};
      check("12", "entry_page keeps path + utm_source/medium/campaign only; HTML stays escaped", !/<script>/i.test((m.text || "") + (m.html || "")) && /First page this visit: \/a\?utm_source=y\n/.test(m.text || ""), m.text);
      check("13", "page present without referrer reads 'Direct or not shared by the browser'", /Came from: Direct or not shared by the browser/.test(m.text || ""), m.text); }
    { const { sent } = await runApi({ name: "QA stub", email: "qa-stub@example.com", page: "/contact", details: "old client, no new fields" });
      check("14", "old clients (no new fields): email identical in shape, no new rows", !/First page this visit|Came from/.test((sent[0] || {}).text || ""), (sent[0] || {}).text); }
    { const { sent } = await runApi({ name: "QA stub", email: "qa-stub@example.com", page: "/contact", entry_page: "/x?utm_source=john%40example.com", entry_referrer: "http://192.168.1.5" });
      const t = (sent[0] || {}).text || "";
      check("15", "server drops PII-looking entry_page and IP referrer", !/First page this visit|Came from|john|192\.168/.test(t), t); }
    { const out = [];
      for (const r of ["https://jira.acme.corp", "https://www.google.com:8080", "https://intranet", "https://user:pw@evil.example.org"]) {
        const { sent } = await runApi({ name: "QA stub", email: "qa-stub@example.com", page: "/contact", entry_referrer: r, entry_page: "/" });
        out.push(/Came from: Direct or not shared by the browser/.test((sent[0] || {}).text || ""));
      }
      check("16", "server drops intranet, port, single-label and user-info referrers", out.every(Boolean), out); }
    { const { sent } = await runApi({ name: "QA stub", email: "qa-stub@example.com", page: "/contact", entry_page: "/pricing?gclid=ABC&utm_term=secret&utm_medium=cpc" });
      check("17", "server drops click IDs and utm_term from entry_page", /First page this visit: \/pricing\?utm_medium=cpc\n/.test((sent[0] || {}).text || ""), (sent[0] || {}).text); }
  } catch (e) { check("XX", "test run", false, String(e.stack || e)); }
  await browser.close();
  process.exit(done().ok ? 0 : 1);
})();
