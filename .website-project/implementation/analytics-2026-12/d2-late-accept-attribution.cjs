#!/usr/bin/env node
/* D2 · Late-Accept attribution.  STATUS: awaiting legal approval (L2a). First development priority after approval.

   Problem (verified 2026-12-01, test C): gtag.js only loads after Accept, so a visitor who accepts on page 2+
   is recorded with an internal referrer and the wrong landing page; a Google visit becomes Direct/self-referral.

   Change (head snippet on every page + apply_chrome.cjs JS_TAG, nothing else):
   1. On the first page of a browser tab, remember { r, l } in sessionStorage "kriva_entry" (tab-only, no identifier):
      r = the external referrer as scheme + hostname only (no path, query, port or user info). Dropped entirely for
          IP-address hosts, single-label hosts and internal suffixes (.local, .internal, .intranet, .lan, .corp, .home…).
      l = landing path (≤200 chars) + ONLY utm_source / utm_medium / utm_campaign (≤60 chars each). No ad click IDs
          (gclid, msclkid, gbraid, wbraid), no utm_term / utm_content, no other parameters.
          Any path or value that looks like personal data (contains @ or %40, or 6+ consecutive digits) is redacted/dropped.
      Never for ?kriva_internal=1 browsers or automated browsers.
      --scope=undecided (default): only while no consent choice exists (all D2 needs).
      --scope=all: for every visitor, including Reject; needed only if D4 is also approved (legal L2b).
   2. When analytics loads (after Accept) for the first time in that tab and the current page is NOT the landing page,
      pass page_referrer = stored origin (or ignore_referrer when the visit had no usable external referrer) and an
      entry_page event parameter. When Accept happens on the landing page, nothing changes.
   GA4 loading, consent defaults, Clarity and every other behaviour are untouched.

   Usage: node d2-late-accept-attribution.cjs --root=<staging folder> [--scope=undecided|all] [--write] */
"use strict";
const fs = require("fs");
const path = require("path");
const { analyticsPages, patchText, patchApplyChrome, target, report } = require("./lib.cjs");

const { root, write, args } = target("D2");
const scope = String(args.scope || "undecided");
if (!["undecided", "all"].includes(scope)) throw new Error("--scope must be undecided or all");

const CONSENT_COND = scope === "undecided" ? "&&!localStorage.getItem('kriva_consent')" : "";
const CAPTURE =
  "try{if(!internal&&navigator.webdriver!==true" + CONSENT_COND + "&&!sessionStorage.getItem('kriva_entry')){" +
  "var bare=function(x){return x.toLowerCase().replace(/^www\\./,'');},pii=function(v){return /@|%40|\\d{6,}/i.test(v);},ref='';" +
  "try{var ru=new URL(document.referrer),rh=ru.hostname.toLowerCase();" +
  "if(/^https?:$/.test(ru.protocol)&&bare(rh)!==bare(location.hostname)&&rh.indexOf('.')>0&&!/^[\\d.]+$|^\\[|\\.(local|localhost|internal|intranet|lan|corp|home|test|example|invalid)$/.test(rh))ref=ru.protocol+'//'+rh+'/';}catch(e){}" +
  "var keep=location.search.replace(/^\\?/,'').split('&').filter(function(p){var m=/^utm_(source|medium|campaign)=([A-Za-z0-9._~+%-]{1,60})$/.exec(p);if(!m)return false;try{return !pii(decodeURIComponent(m[2].replace(/\\+/g,' ')));}catch(e){return false;}}).join('&');" +
  "var lp=location.pathname.slice(0,200);if(pii(lp))lp='/(redacted)';" +
  "sessionStorage.setItem('kriva_entry',JSON.stringify({r:ref,l:lp+(keep?'?'+keep:'')}));" +
  "}}catch(e){}";
const APPLY =
  "try{var en=JSON.parse(sessionStorage.getItem('kriva_entry')||'null');" +
  "if(en&&!en.g){en.g=1;sessionStorage.setItem('kriva_entry',JSON.stringify(en));" +
  "if(String(en.l).split('?')[0]!==location.pathname){if(en.r)cfg.page_referrer=en.r;else cfg.ignore_referrer=true;cfg.entry_page=en.l;}}}catch(e){}";

const EDITS = [
  { find: "window.__krivaNoTrack=internal;\n", replace: "window.__krivaNoTrack=internal;\n" + CAPTURE + "\n" },
  { find: "gtag('config',id,cfg);", replace: APPLY + "\ngtag('config',id,cfg);" },
];

const changed = [];
for (const f of analyticsPages(root)) {
  const p = path.join(root, f);
  const before = fs.readFileSync(p, "utf8");
  if (before.includes("kriva_entry")) throw new Error(f + ": D2 already applied");
  const after = patchText(before, EDITS, f);
  if (write) fs.writeFileSync(p, after);
  changed.push(f);
}
const ac = path.join(root, "apply_chrome.cjs");
const acAfter = patchApplyChrome(fs.readFileSync(ac, "utf8"), EDITS);
if (write) fs.writeFileSync(ac, acAfter);
changed.push("apply_chrome.cjs (JS_TAG)");
report(changed, write);
console.log("scope=" + scope);
