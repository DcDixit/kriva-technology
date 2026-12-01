#!/usr/bin/env node
/* D3 · Tell Global Privacy Control visitors why Accept does nothing.  STATUS: awaiting owner input
   (it adds one sentence to the banner, but only in browsers that send GPC; the owner asked for no banner changes).

   Verified 2026-12-01 (test G): with GPC on, Accept closes the banner and stores "accept", but analytics never loads
   (correct, privacy-wise) and the visitor is not told. This adds one sentence to the banner text in GPC browsers only.
   Buttons, storage, loading rules and the text for every other visitor stay byte-identical.

   Usage: node d3-gpc-notice.cjs --root=<staging folder> [--wording=long|short] [--write] */
"use strict";
const fs = require("fs");
const path = require("path");
const { patchText, target, report } = require("./lib.cjs");

const { root, write, args } = target("D3");
/* Two wordings for the owner to choose from (d3-review.md). Default: long (more explicit). */
const WORDINGS = {
  long: "Your browser sends a Global Privacy Control signal, so analytics stays off on this site even if you choose Accept.",
  /* \u2019 = typographic apostrophe, escaped: a plain ' would end the single-quoted string in consent.js. */
  short: "Your browser\\u2019s privacy signal keeps analytics off here, even after Accept.",
};
const wording = String(args.wording || "long");
if (!WORDINGS[wording]) throw new Error("--wording must be long or short");
const NOTE = WORDINGS[wording];
if (/['"\\<>]/.test(NOTE.replace(/\\u2019/g, ""))) throw new Error("D3 wording must not contain quotes, backslashes or HTML");
const EDITS = [
  { find: "  var opener = null;\n", replace: "  var opener = null;\n  var gpcNote = navigator.globalPrivacyControl === true ? ' " + NOTE + "' : '';\n" },
  {
    find: "Reject keeps them off. <a href=\"/privacy\">Privacy</a></p>'",
    replace: "Reject keeps them off.' + gpcNote + ' <a href=\"/privacy\">Privacy</a></p>'",
  },
];
const p = path.join(root, "shared", "consent.js");
const before = fs.readFileSync(p, "utf8");
if (before.includes("gpcNote")) throw new Error("D3 already applied");
const after = patchText(before, EDITS, "shared/consent.js");
if (write) fs.writeFileSync(p, after);
report(["shared/consent.js"], write);
console.log("wording=" + wording);
