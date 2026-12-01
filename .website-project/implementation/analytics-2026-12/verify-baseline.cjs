#!/usr/bin/env node
/* Drift guard. Before an approved change is applied, confirm every repo file its patch touches is unchanged since the
   patch was built and tested (sha256, line endings normalised). If anything drifted (e.g. a Cursor commit edited a page),
   rebuild with run-all.cjs and re-review the new patch first.
   Usage: node verify-baseline.cjs [D1|D2|D3|D4 ...]   (default: all)   exit 1 on drift */
"use strict";
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { spawnSync } = require("child_process");
const { REPO } = require("./lib.cjs");
const baseline = JSON.parse(fs.readFileSync(path.join(__dirname, "patches", "BASELINE.json"), "utf8"));
const ids = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(baseline.patches);
const head = spawnSync("git", ["rev-parse", "--short", "HEAD"], { cwd: REPO, encoding: "utf8" }).stdout.trim();
const fp = (f) => (fs.existsSync(f) ? crypto.createHash("sha256").update(fs.readFileSync(f, "utf8").replace(/\r\n/g, "\n")).digest("hex") : "MISSING");
let ok = true;
for (const id of ids) {
  const b = baseline.patches[id];
  if (!b) { console.log(`${id}: no baseline (patch never built)`); ok = false; continue; }
  const drift = Object.entries(b.files).filter(([f, h]) => fp(path.join(REPO, f)) !== h).map(([f]) => f);
  console.log(`${id}: built ${b.builtAt.slice(0, 16)} on ${b.repoHead}, repo HEAD now ${head}: ${drift.length ? "DRIFT in " + drift.length + " file(s): " + drift.slice(0, 8).join(", ") : "all " + Object.keys(b.files).length + " files unchanged"}`);
  if (drift.length) ok = false;
}
console.log(ok ? "OK: patches match the repo." : "STOP: rebuild (node run-all.cjs --work=<scratch>) and re-review before applying.");
process.exit(ok ? 0 : 1);
