#!/usr/bin/env node
/* D1 · Vercel Web Analytics (cookieless visit counts).  STATUS: awaiting legal approval (L1) + owner enabling
   Analytics in the Vercel project. Owner instruction 2026-12-01: do NOT add until legal approval.

   Change: one marked block <!-- KRIVA_VA_START -->…<!-- KRIVA_VA_END --> inside the analytics head block of every page
   (and in apply_chrome.cjs JS_TAG, so the generator keeps it). It:
   - queues window.va and registers Vercel's documented beforeSend hook, which drops the event (returns null) for
     ?kriva_internal=1 browsers, localStorage "va-disable", automated browsers (webdriver flag AND the same
     user-agent list consent.js uses for GA4: HeadlessChrome, Lighthouse, PTST, GTmetrix, Pingdom, Googlebot, bingbot, AdsBot, Google-InspectionTool), Global Privacy Control,
     localhost and *.vercel.app previews (unless ?ga_debug=1), and — with --reject=respect (default) — visitors who chose Reject;
   - loads /_vercel/insights/script.js (first-party, served by Vercel only once Analytics is enabled).
   It sets no cookie and writes no storage. GA4, Clarity and the banner are untouched.

   Usage: node d1-vercel-web-analytics.cjs --root=<staging folder> [--reject=respect|ignore] [--write] */
"use strict";
const fs = require("fs");
const path = require("path");
const { analyticsPages, patchText, patchApplyChrome, target, report } = require("./lib.cjs");

const { root, write, args } = target("D1");
const rejectMode = String(args.reject || "respect");
if (!["respect", "ignore"].includes(rejectMode)) throw new Error("--reject must be respect or ignore");

const BLOCK = [
  "<!-- KRIVA_VA_START -->",
  "<script>",
  "window.va=window.va||function(){(window.vaq=window.vaq||[]).push(arguments);};",
  "window.va('beforeSend',function(ev){" +
    "var dbg=/(?:^|[?&])ga_debug=1(?:&|$)/.test(location.search),h=location.hostname;" +
    "try{if(localStorage.getItem('kriva_internal')==='1'||localStorage.getItem('va-disable'))return null;" +
    (rejectMode === "respect" ? "if(localStorage.getItem('kriva_consent')==='reject')return null;" : "") +
    "}catch(e){}" +
    "if(navigator.webdriver===true||navigator.globalPrivacyControl===true||/HeadlessChrome|Lighthouse|PTST|GTmetrix|Pingdom|Googlebot|bingbot|AdsBot|Google-InspectionTool/i.test(navigator.userAgent||''))return null;" +
    "if(!dbg&&(h==='localhost'||h==='127.0.0.1'||/\\.vercel\\.app$/.test(h)))return null;" +
    "return ev;});",
  "</script>",
  '<script defer src="/_vercel/insights/script.js"></script>',
  "<!-- KRIVA_VA_END -->",
  "",
].join("\n");

const EDITS = [{ find: "<!-- KRIVA_CLARITY_START -->", replace: BLOCK + "<!-- KRIVA_CLARITY_START -->" }];

const changed = [];
for (const f of analyticsPages(root)) {
  const p = path.join(root, f);
  const before = fs.readFileSync(p, "utf8");
  if (before.includes("KRIVA_VA_START")) throw new Error(f + ": D1 already applied");
  const after = patchText(before, EDITS, f);
  if (write) fs.writeFileSync(p, after);
  changed.push(f);
}
const ac = path.join(root, "apply_chrome.cjs");
const acAfter = patchApplyChrome(fs.readFileSync(ac, "utf8"), EDITS);
if (write) fs.writeFileSync(ac, acAfter);
changed.push("apply_chrome.cjs (JS_TAG)");
report(changed, write);
console.log("reject=" + rejectMode);
