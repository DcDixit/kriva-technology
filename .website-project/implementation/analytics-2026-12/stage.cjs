#!/usr/bin/env node
/* Make a disposable staging copy of the site's runtime files (HTML, shared/, api/, generator + consent QA scripts).
   Usage: node stage.cjs --out=<folder outside the repo, e.g. your temp/scratch folder> */
"use strict";
const path = require("path");
const { stage, REPO } = require("./lib.cjs");
const out = (process.argv.find((a) => a.startsWith("--out=")) || "").slice(6);
if (!out) { console.error("Usage: node stage.cjs --out=<folder>"); process.exit(1); }
const dest = path.resolve(out);
if (dest === REPO || dest.startsWith(REPO + path.sep)) { console.error("Choose a folder OUTSIDE the repo."); process.exit(1); }
stage(dest);
console.log("Staged " + REPO + " -> " + dest);
