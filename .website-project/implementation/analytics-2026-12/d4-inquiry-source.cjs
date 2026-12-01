#!/usr/bin/env node
/* D4 · Show where an inquiry's visit started, in the internal notification email.
   STATUS: awaiting legal approval (L2b) — requires D2 applied with --scope=all.

   Why: GA4 cannot see leads from visitors who never accept (verified 2026-12-01, test F2), so the mailbox is the
   lead count of record. Today the email says only which page the form was on.
   Change:
   - shared/page-inquiry.js: window.krivaSendInquiry (used by /contact and every on-page inquiry form) adds
     entry_referrer (external site origin) + entry_page (first page, campaign params only) from sessionStorage "kriva_entry"
     to the payload the visitor is sending. Also listed for the Web3Forms backup channel.
   - api/inquiry.js: validates both (origin-only URL; path-only, ≤200 chars) and adds two rows to the INTERNAL email
     ("First page this visit", "Came from"). The visitor's auto-reply is unchanged.
   The lead-magnet form (shared/features.js) is out of scope: it is not live on any page.

   Usage: node d4-inquiry-source.cjs --root=<staging folder> [--write] */
"use strict";
const fs = require("fs");
const path = require("path");
const { analyticsPages, patchText, target, report } = require("./lib.cjs");

const { root, write } = target("D4");

/* Dependency check: D2 must be present with scope=all on every page (no consent condition in the capture). */
for (const f of analyticsPages(root)) {
  const t = fs.readFileSync(path.join(root, f), "utf8");
  if (!t.includes("sessionStorage.setItem('kriva_entry'")) throw new Error(`${f}: D2 is not applied. Apply D2 with --scope=all first.`);
  if (t.includes("&&!localStorage.getItem('kriva_consent')&&!sessionStorage.getItem('kriva_entry')")) throw new Error(`${f}: D2 was applied with --scope=undecided; D4 needs --scope=all.`);
}

const PI = [
  {
    find: 'const INQUIRY_FIELDS = ["name", "email", "company", "phone", "site", "ptype", "market", "service", "budget", "timeline", "details", "page", "inquiry_type"];',
    replace: 'const INQUIRY_FIELDS = ["name", "email", "company", "phone", "site", "ptype", "market", "service", "budget", "timeline", "details", "page", "inquiry_type", "entry_referrer", "entry_page"];',
  },
  {
    find: "  /* True only when a provider accepts the message.",
    replace:
      "  /* Where this visit started: external site origin + first page (kept by the head snippet for this tab only). */\n" +
      "  function withEntry(payload) {\n" +
      "    const out = Object.assign({}, payload);\n" +
      "    try {\n" +
      '      const en = JSON.parse(sessionStorage.getItem("kriva_entry") || "null");\n' +
      '      if (en && typeof en === "object") {\n' +
      "        if (en.r) out.entry_referrer = String(en.r).slice(0, 120);\n" +
      "        if (en.l) out.entry_page = String(en.l).slice(0, 300);\n" +
      "      }\n" +
      "    } catch (err) {}\n" +
      "    return out;\n" +
      "  }\n\n" +
      "  /* True only when a provider accepts the message.",
  },
  { find: "  async function sendInquiry(payload) {\n    let backup = null;", replace: "  async function sendInquiry(payload) {\n    payload = withEntry(payload);\n    let backup = null;" },
];

const API = [
  {
    find: "/* ── Email templates ──",
    replace:
      "/* First page of the visit and the external site it came from (origin only), when the browser kept them. */\n" +
      "/* Same privacy rules as the browser side (D2), enforced again here so a modified client cannot bypass them:\n" +
      "   referrer = scheme + dotted hostname only, never an IP or internal host; page = path + utm_source/medium/campaign only;\n" +
      "   anything containing @, %40 or 6+ consecutive digits is dropped. */\n" +
      "function safeEntryReferrer(data) {\n" +
      '  const raw = field(data, "entry_referrer");\n' +
      '  const m = /^(https?:\\/\\/)([a-z0-9-]+(?:\\.[a-z0-9-]+)+)\\/?$/i.exec(raw);\n' +
      '  if (!m || raw.length > 120 || /^[\\d.]+$/.test(m[2]) || /\\.(local|localhost|internal|intranet|lan|corp|home|test|example|invalid)$/i.test(m[2])) return "";\n' +
      "  return m[1].toLowerCase() + m[2].toLowerCase();\n" +
      "}\n\n" +
      "function safeEntryPage(data) {\n" +
      '  const raw = field(data, "entry_page");\n' +
      '  if (!raw.startsWith("/") || raw.startsWith("//") || raw.includes("://") || /@|%40|\\d{6,}/i.test(raw)) return "";\n' +
      '  const [p, q = ""] = raw.split("#")[0].split("?");\n' +
      '  const keep = q.split("&").filter((x) => /^utm_(source|medium|campaign)=[A-Za-z0-9._~+%-]{1,60}$/.test(x)).join("&");\n' +
      '  return (p.replace(/[^\\w\\-./()]/g, "").slice(0, 200) + (keep ? "?" + keep : ""));\n' +
      "}\n\n" +
      "/* ── Email templates ──",
  },
  {
    find: '    ["Submitted from", page],\n  ].filter(([, v]) => v);\n\n  const text = [',
    replace:
      '    ["Submitted from", page],\n' +
      '    ["First page this visit", safeEntryPage(data)],\n' +
      '    ["Came from", safeEntryReferrer(data) || (safeEntryPage(data) ? "Direct or not shared by the browser" : "")],\n' +
      '  ].filter(([, v]) => v);\n\n  const text = [',
  },
];

const files = [["shared/page-inquiry.js", PI], ["api/inquiry.js", API]];
const changed = [];
for (const [rel, edits] of files) {
  const p = path.join(root, rel);
  const before = fs.readFileSync(p, "utf8");
  if (/entry_referrer|safeEntryReferrer/.test(before)) throw new Error(rel + ": D4 already applied");
  const after = patchText(before, edits, rel);
  if (write) fs.writeFileSync(p, after);
  changed.push(rel);
}
report(changed, write);
