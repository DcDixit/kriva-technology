#!/usr/bin/env node
/* Build + verify every change on disposable staging copies. Never touches the repo's runtime files.
   For each variant: stage → apply change(s) → existing consent regression (_qa_consent_runtime.cjs, 25 checks)
   + generator check (_qa_consent_chrome.cjs) + the change's own test. Then writes one patch per change.
   Usage: node run-all.cjs --work=<scratch folder outside the repo> [--only=D1,D2,...] */
"use strict";
const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");
const { REPO, stage } = require("./lib.cjs");

const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith("--" + k + "=")); return a ? a.split("=").slice(1).join("=") : d; };
const WORK = path.resolve(arg("work", ""));
if (!arg("work") || WORK.startsWith(REPO)) { console.error("Pass --work=<folder outside the repo>"); process.exit(1); }
const ONLY = arg("only", "") ? arg("only").split(",") : null;
const HERE = __dirname;
const env = { ...process.env, NODE_PATH: path.join(REPO, "node_modules") };

function run(label, cmd, args, cwd) {
  const r = spawnSync(cmd, args, { cwd: cwd || HERE, env, encoding: "utf8", timeout: 900000 });
  const out = (r.stdout || "") + (r.stderr || "");
  const summary = (out.match(/^\d+\/\d+ .*pass.*$/gim) || out.match(/^(ALL|OK|FAIL).*$/gim) || []).join(" | ") || out.trim().split("\n").slice(-1)[0];
  const fails = out.split("\n").filter((l) => /^FAIL /.test(l));
  /* Offline guarantee: any harness-based test that let a request leave the machine fails the run
     (unless the owner explicitly allowed the real gtag.js download with KRIVA_ALLOW_GTAG_FETCH=1). */
  const outbound = [...out.matchAll(/^NETWORK outbound=(\d+)/gm)].reduce((s, m) => s + Number(m[1]), 0);
  const netOk = outbound === 0 || process.env.KRIVA_ALLOW_GTAG_FETCH === "1";
  const ok = r.status === 0 && netOk;
  console.log(`  ${ok ? "ok  " : "FAIL"} ${label}: ${summary}${/NETWORK/.test(out) ? ` · outbound requests: ${outbound}` : ""}`);
  fails.forEach((l) => console.log("       " + l.slice(0, 300)));
  return { label, ok, summary, fails, outbound };
}

const VARIANTS = [
  { id: "BASE", steps: [], tests: [] },
  { id: "D1", steps: [["d1-vercel-web-analytics.cjs", "--reject=respect"]], tests: [["tests/test-d1.cjs", "--reject=respect"], ["tests/test-internal.cjs"]] },
  { id: "D2", steps: [["d2-late-accept-attribution.cjs", "--scope=undecided"]], tests: [["tests/test-d2.cjs", "--scope=undecided"]] },
  { id: "D3", steps: [["d3-gpc-notice.cjs"]], tests: [["tests/test-d3.cjs"]] },
  { id: "D4", steps: [["d2-late-accept-attribution.cjs", "--scope=all"], ["d4-inquiry-source.cjs"]], tests: [["tests/test-d2.cjs", "--scope=all"], ["tests/test-d4.cjs"]] },
  { id: "ALL", steps: [["d1-vercel-web-analytics.cjs", "--reject=respect"], ["d2-late-accept-attribution.cjs", "--scope=all"], ["d3-gpc-notice.cjs"], ["d4-inquiry-source.cjs"]], tests: [["tests/test-d1.cjs"], ["tests/test-internal.cjs"], ["tests/test-d2.cjs", "--scope=all"], ["tests/test-d3.cjs"], ["tests/test-d4.cjs"]] },
];

const results = { runAt: new Date().toISOString(), repoHead: spawnSync("git", ["rev-parse", "--short", "HEAD"], { cwd: REPO, encoding: "utf8" }).stdout.trim(), variants: {} };
fs.mkdirSync(WORK, { recursive: true });
for (const v of VARIANTS) {
  if (ONLY && v.id !== "BASE" && !ONLY.includes(v.id)) continue;
  console.log(`\n== ${v.id}`);
  const root = stage(path.join(WORK, v.id.toLowerCase()));
  const rv = (results.variants[v.id] = { steps: [], checks: [] });
  for (const [script, ...a] of v.steps) rv.steps.push(run("apply " + script + " " + a.join(" "), "node", [script, "--root=" + root, "--write", ...a]));
  rv.checks.push(run("consent regression (25 checks)", "node", [path.join(root, "_qa_consent_runtime.cjs"), root], root));
  rv.checks.push(run("generator keeps the block (_qa_consent_chrome)", "node", [path.join(root, "_qa_consent_chrome.cjs")], root));
  for (const [script, ...a] of v.tests) rv.checks.push(run(script + " " + a.join(" "), "node", [script, "--root=" + root, ...a]));
  rv.ok = rv.steps.every((s) => s.ok) && rv.checks.every((c) => c.ok);
}

/* One patch per change (diff against the untouched BASE stage), for line-by-line review. */
const PATCHES = path.join(HERE, "patches");
fs.mkdirSync(PATCHES, { recursive: true });
for (const id of ["D1", "D2", "D3", "D4"]) {
  if (!results.variants[id]) continue;
  const r = spawnSync("diff", ["-ruN", "--strip-trailing-cr", "-x", "node_modules", "base", id.toLowerCase()], { cwd: WORK, encoding: "utf8", maxBuffer: 1 << 28 });
  if (r.error) { console.log("diff not available: " + r.error.message); break; }
  /* D4 builds on D2(scope=all); its patch therefore includes that head change. */
  fs.writeFileSync(path.join(PATCHES, id + ".patch"), r.stdout);
  console.log(`patch ${id}: ${(r.stdout.match(/^\+\+\+ /gm) || []).length} file(s)`);
}

/* Drift guard: fingerprint (sha256, line endings normalised) of every repo file each patch touches, at build time.
   verify-baseline.cjs compares these with the repo before any approved change is applied. */
const crypto = require("crypto");
const fp = (f) => crypto.createHash("sha256").update(fs.readFileSync(f, "utf8").replace(/\r\n/g, "\n")).digest("hex");
const basePath = path.join(PATCHES, "BASELINE.json");
const baseline = fs.existsSync(basePath) ? JSON.parse(fs.readFileSync(basePath, "utf8")) : { patches: {} };
baseline.repoHead = results.repoHead;
for (const id of ["D1", "D2", "D3", "D4"]) {
  const pf = path.join(PATCHES, id + ".patch");
  if (!results.variants[id] || !fs.existsSync(pf)) continue;
  const files = [...fs.readFileSync(pf, "utf8").matchAll(/^\+\+\+ [^/\s]+\/(\S+)/gm)].map((m) => m[1]);
  baseline.patches[id] = { builtAt: results.runAt, repoHead: results.repoHead, files: Object.fromEntries(files.map((f) => [f, fp(path.join(REPO, f))])) };
}
fs.writeFileSync(basePath, JSON.stringify(baseline, null, 1));

fs.mkdirSync(path.join(HERE, "results"), { recursive: true });
const out = path.join(HERE, "results", "run-" + results.runAt.slice(0, 10) + ".json");
fs.writeFileSync(out, JSON.stringify(results, null, 1));
console.log("\nSUMMARY");
for (const [id, v] of Object.entries(results.variants)) console.log(`  ${v.ok ? "PASS" : "FAIL"} ${id}`);
console.log("saved " + out);
process.exit(Object.values(results.variants).every((v) => v.ok) ? 0 : 1);
