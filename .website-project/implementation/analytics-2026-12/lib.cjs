/* Shared helpers for the analytics change kit (D1–D4). Internal only: .website-project is in .vercelignore.
   Safety model:
   - Every change script is DRY-RUN by default and refuses to write into the repo root.
     It writes only into a staging copy (stage()), unless --write AND --i-have-owner-approval=<change id> are given.
   - Every edit is an exact-string replacement whose anchor must occur exactly once in each file,
     so a drifted file stops the run instead of being half-patched. */
"use strict";
const fs = require("fs");
const path = require("path");

const REPO = path.resolve(__dirname, "..", "..", "..");
/* Files a runtime/consent test needs. Images are not copied (tests don't need them). */
const STAGE_ITEMS = ["shared", "api", "content", "vercel.json", "package.json", "apply_chrome.cjs",
  "build_markets.cjs", "build_priority3.cjs", "build_priority4.cjs", "build_priority5.cjs", "build_priority6.cjs", "build_supporting.cjs",
  "_qa_consent_chrome.cjs", "_qa_consent_runtime.cjs"];

function copyRecursive(src, dst) {
  const st = fs.statSync(src);
  if (st.isDirectory()) {
    fs.mkdirSync(dst, { recursive: true });
    for (const f of fs.readdirSync(src)) copyRecursive(path.join(src, f), path.join(dst, f));
  } else fs.copyFileSync(src, dst);
}

/* Fresh staging copy of the runtime files at `dest` (deleted first). */
function stage(dest) {
  if (path.resolve(dest) === REPO) throw new Error("stage(): destination is the repo root");
  fs.rmSync(dest, { recursive: true, force: true });
  fs.mkdirSync(dest, { recursive: true });
  for (const f of fs.readdirSync(REPO).filter((f) => /\.html$/.test(f))) fs.copyFileSync(path.join(REPO, f), path.join(dest, f));
  for (const item of STAGE_ITEMS) if (fs.existsSync(path.join(REPO, item))) copyRecursive(path.join(REPO, item), path.join(dest, item));
  return dest;
}

/* Pages that carry the consent-gated analytics head block. */
function analyticsPages(root) {
  return fs.readdirSync(root).filter((f) => /\.html$/.test(f) && fs.readFileSync(path.join(root, f), "utf8").includes("window.krivaLoadAnalytics=function"));
}

/* Exact, once-only replacement. `edits` = [{ find, replace }]. Line endings are preserved per file. */
function patchText(text, edits, label) {
  const crlf = /\r\n/.test(text);
  let t = crlf ? text.replace(/\r\n/g, "\n") : text;
  for (const e of edits) {
    const n = t.split(e.find).length - 1;
    if (n !== 1) throw new Error(`${label}: anchor found ${n}x (need exactly 1): ${JSON.stringify(e.find.slice(0, 70))}`);
    t = t.replace(e.find, () => e.replace);
  }
  return crlf ? t.replace(/\n/g, "\r\n") : t;
}

/* Apply `edits` only inside apply_chrome.cjs's JS_TAG template, so the generator keeps the change. */
function patchApplyChrome(text, edits) {
  const crlf = /\r\n/.test(text);
  const t = crlf ? text.replace(/\r\n/g, "\n") : text;
  const start = t.indexOf("const JS_TAG = String.raw`");
  const end = t.indexOf("`;", start);
  if (start < 0 || end < 0) throw new Error("apply_chrome.cjs: JS_TAG template not found");
  const inner = patchText(t.slice(start, end), edits, "apply_chrome.cjs JS_TAG");
  const out = t.slice(0, start) + inner + t.slice(end);
  return crlf ? out.replace(/\n/g, "\r\n") : out;
}

/* Parse CLI flags and enforce the write guard. Returns { root, write }. */
function target(changeId) {
  const args = Object.fromEntries(process.argv.slice(2).map((a) => { const [k, ...v] = a.replace(/^--/, "").split("="); return [k, v.length ? v.join("=") : true]; }));
  const root = path.resolve(String(args.root || ""));
  if (!args.root) throw new Error("Pass --root=<staging folder>. Make one with: node stage.cjs --out=<folder>");
  const write = !!args.write;
  if (write && root === REPO && args["i-have-owner-approval"] !== changeId) {
    throw new Error(`Refusing to write into the repo root without --i-have-owner-approval=${changeId}. Use a staging copy.`);
  }
  return { root, write, args };
}

function report(changes, write) {
  for (const c of changes) console.log(`${write ? "WROTE " : "would change "} ${c}`);
  console.log(`${changes.length} file(s) ${write ? "written" : "would change (dry run; add --write)"}`);
}

module.exports = { REPO, stage, analyticsPages, patchText, patchApplyChrome, target, report };
