#!/usr/bin/env node
/**
 * Read-only technical SEO crawl of the LIVE site (raw HTML, as first fetched by
 * Googlebot before rendering). Starts from sitemap.xml + "/", follows internal
 * links, and records per-URL status, redirects, directives, metadata, headings,
 * hreflang, JSON-LD, links, images and main-content text for duplicate checks.
 *
 * Run:    node seo/audit/crawl-site.cjs
 * Output: .website-project/research/seo-growth-2026-11/data/crawl-<date>.json + crawl-summary-<date>.json
 */
"use strict";
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

const ORIGIN = "https://krivatechnologies.com";
const ROOT = path.resolve(__dirname, "..", "..");
const OUT = path.join(ROOT, ".website-project", "research", "seo-growth-2026-11", "data");
const DATE = new Date().toISOString().slice(0, 10);
const UA = "Mozilla/5.0 (compatible; KRIVA-SEO-audit/1.0; read-only)";
fs.mkdirSync(OUT, { recursive: true });

const decode = (s) =>
  s
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;|&rsquo;|&lsquo;/g, "'")
    .replace(/&[a-z]+;|&#\d+;/g, " ");
const text = (html) =>
  decode(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<svg[\s\S]*?<\/svg>/gi, " ")
      .replace(/<[^>]+>/g, " ")
  )
    .replace(/\s+/g, " ")
    .trim();
const attr = (tag, name) => {
  const m = tag.match(new RegExp(`\\s${name}\\s*=\\s*("([^"]*)"|'([^']*)')`, "i"));
  return m ? decode(m[2] !== undefined ? m[2] : m[3]) : null;
};
const norm = (href, base) => {
  try {
    const u = new URL(href, base);
    u.hash = "";
    return u.href;
  } catch {
    return null;
  }
};

// Map live URL -> source file via vercel.json rewrites (same logic as generate-sitemap).
function routeFiles() {
  const vc = JSON.parse(fs.readFileSync(path.join(ROOT, "vercel.json"), "utf8"));
  const map = {};
  for (const r of vc.rewrites || []) {
    if (!String(r.destination).endsWith(".html") || r.source.includes(":")) continue;
    map[r.source === "/" ? ORIGIN + "/" : ORIGIN + r.source] = r.destination.replace(/^\//, "");
  }
  return map;
}
function gitDate(file, fmt = "%cs") {
  try {
    return execFileSync("git", ["log", "-1", `--format=${fmt}`, "--", file], { cwd: ROOT, encoding: "utf8" }).trim();
  } catch {
    return "";
  }
}

async function get(url) {
  const hops = [];
  let cur = url;
  for (let i = 0; i < 6; i++) {
    const t0 = Date.now();
    let res;
    try {
      res = await fetch(cur, { redirect: "manual", headers: { "user-agent": UA } });
    } catch (e) {
      return { url, hops, status: 0, error: e.message };
    }
    const ms = Date.now() - t0;
    if (res.status >= 300 && res.status < 400 && res.headers.get("location")) {
      hops.push({ from: cur, status: res.status, to: norm(res.headers.get("location"), cur) });
      cur = norm(res.headers.get("location"), cur);
      continue;
    }
    const ct = res.headers.get("content-type") || "";
    const body = ct.includes("html") ? await res.text() : "";
    return { url, finalUrl: cur, hops, status: res.status, ms, contentType: ct, xRobots: res.headers.get("x-robots-tag") || "", body };
  }
  return { url, hops, status: -1, error: "too many redirects" };
}

function parse(r) {
  const h = r.body;
  const head = (h.match(/<head[\s\S]*?<\/head>/i) || [""])[0];
  const metas = [...head.matchAll(/<meta\b[^>]*>/gi)].map((m) => m[0]);
  const meta = (n) => {
    const t = metas.find((m) => (attr(m, "name") || attr(m, "property") || "").toLowerCase() === n);
    return t ? attr(t, "content") : null;
  };
  const links = [...head.matchAll(/<link\b[^>]*>/gi)].map((m) => m[0]);
  const canon = links.filter((l) => (attr(l, "rel") || "").toLowerCase() === "canonical").map((l) => attr(l, "href"));
  const hreflang = links.filter((l) => attr(l, "hreflang")).map((l) => ({ lang: attr(l, "hreflang"), href: attr(l, "href") }));
  const headings = [...h.matchAll(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/gi)].map((m) => ({ level: +m[1], text: text(m[2]).slice(0, 140) }));
  const skips = [];
  for (let i = 1; i < headings.length; i++) if (headings[i].level > headings[i - 1].level + 1) skips.push(`h${headings[i - 1].level}->h${headings[i].level} "${headings[i].text.slice(0, 40)}"`);
  const ld = [...h.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]);
  const ldTypes = [];
  const ldErrors = [];
  for (const block of ld) {
    try {
      const j = JSON.parse(block);
      const walk = (o) => {
        if (Array.isArray(o)) return o.forEach(walk);
        if (o && typeof o === "object") {
          if (o["@type"]) ldTypes.push([].concat(o["@type"]).join("|"));
          if (o["@graph"]) walk(o["@graph"]);
        }
      };
      walk(j);
    } catch (e) {
      ldErrors.push(e.message.slice(0, 80));
    }
  }
  const body = (h.match(/<body[\s\S]*<\/body>/i) || [h])[0];
  const main = (body.match(/<main\b[\s\S]*?<\/main>/i) || [null])[0];
  const anchors = [...body.matchAll(/<a\b[^>]*>([\s\S]*?)<\/a>/gi)].map((m) => ({ tag: m[0].slice(0, m[0].indexOf(">") + 1), inner: m[1] }));
  const mainAnchors = main ? new Set([...main.matchAll(/<a\b[^>]*>/gi)].map((m) => attr(m[0], "href"))) : new Set();
  const internal = [];
  const external = [];
  for (const a of anchors) {
    const href = attr(a.tag, "href");
    if (!href || /^(mailto:|tel:|javascript:|#)/i.test(href)) continue;
    const u = norm(href, r.finalUrl);
    if (!u) continue;
    const entry = { href: u, anchor: text(a.inner).slice(0, 80) || attr(a.tag, "aria-label") || "", inMain: mainAnchors.has(href), nofollow: /nofollow/i.test(attr(a.tag, "rel") || "") };
    (new URL(u).host === new URL(ORIGIN).host ? internal : external).push(entry);
  }
  const imgs = [...body.matchAll(/<img\b[^>]*>/gi)].map((m) => m[0]);
  const mainText = text(main || body);
  return {
    lang: attr((h.match(/<html\b[^>]*>/i) || [""])[0], "lang"),
    title: text((head.match(/<title>([\s\S]*?)<\/title>/i) || ["", ""])[1]),
    description: meta("description"),
    robots: meta("robots"),
    viewport: meta("viewport"),
    ogImage: meta("og:image"),
    ogTitle: meta("og:title"),
    canonical: canon,
    hreflang,
    h1: headings.filter((x) => x.level === 1).map((x) => x.text),
    headings,
    headingSkips: skips,
    ldTypes,
    ldErrors,
    internal,
    external,
    mailto: (body.match(/href=["']mailto:/gi) || []).length,
    tel: (body.match(/href=["']tel:/gi) || []).length,
    forms: (body.match(/<form\b/gi) || []).length,
    imgCount: imgs.length,
    imgNoAlt: imgs.filter((i) => attr(i, "alt") === null).length,
    imgNoDims: imgs.filter((i) => !attr(i, "width") || !attr(i, "height")).length,
    hasMain: !!main,
    words: mainText.split(" ").filter(Boolean).length,
    mainText,
    htmlBytes: Buffer.byteLength(h),
  };
}

function shingles(t, n = 5) {
  const w = t.toLowerCase().replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter(Boolean);
  const s = new Set();
  for (let i = 0; i + n <= w.length; i++) s.add(w.slice(i, i + n).join(" "));
  return s;
}
const jaccard = (a, b) => {
  let i = 0;
  for (const x of a) if (b.has(x)) i++;
  return a.size + b.size - i ? i / (a.size + b.size - i) : 0;
};

(async () => {
  const smXml = await (await fetch(`${ORIGIN}/sitemap.xml`, { headers: { "user-agent": UA } })).text();
  const sitemap = [...smXml.matchAll(/<loc>([^<]+)<\/loc>\s*(?:<lastmod>([^<]+)<\/lastmod>)?/g)].map((m) => ({ url: m[1].trim(), lastmod: m[2] || "" }));
  const files = routeFiles();
  const queue = [ORIGIN + "/", ...sitemap.map((s) => s.url)];
  const seen = new Set(queue);
  const pages = {};
  const depth = { [ORIGIN + "/"]: 0 };
  while (queue.length) {
    const batch = queue.splice(0, 6);
    const results = await Promise.all(batch.map(get));
    for (const r of results) {
      const rec = { url: r.url, status: r.status, finalUrl: r.finalUrl, hops: r.hops, ms: r.ms, xRobots: r.xRobots, error: r.error };
      if (r.body && r.status === 200) {
        Object.assign(rec, parse(r));
        for (const l of rec.internal) {
          const isPage = !/\.(css|js|png|jpe?g|svg|webp|avif|gif|ico|xml|txt|json|pdf|woff2?)$/i.test(new URL(l.href).pathname);
          if (!isPage) continue;
          if (depth[l.href] === undefined) depth[l.href] = (depth[r.url] ?? 1) + 1;
          if (!seen.has(l.href)) {
            seen.add(l.href);
            queue.push(l.href);
          }
        }
      }
      pages[r.url] = rec;
    }
  }

  // Inlinks (all vs. contextual = links inside <main>).
  const inlinks = {};
  const ctx = {};
  for (const p of Object.values(pages))
    for (const l of p.internal || []) {
      if (l.href === p.url) continue;
      (inlinks[l.href] ||= new Set()).add(p.url);
      if (l.inMain) (ctx[l.href] ||= new Set()).add(p.url);
    }

  const smSet = new Set(sitemap.map((s) => s.url));
  const rows = [];
  for (const p of Object.values(pages)) {
    const file = files[p.url];
    const sm = sitemap.find((s) => s.url === p.url);
    rows.push({
      url: p.url,
      status: p.status,
      redirect: p.hops && p.hops.length ? p.hops.map((h) => `${h.status}->${h.to}`).join(" ") : "",
      inSitemap: smSet.has(p.url),
      file: file || "",
      sitemapLastmod: sm ? sm.lastmod : "",
      gitLastChange: file ? gitDate(file) : "",
      gitLastSubject: file ? gitDate(file, "%s").slice(0, 90) : "",
      depth: depth[p.url] ?? null,
      inlinks: inlinks[p.url] ? inlinks[p.url].size : 0,
      contextualInlinks: ctx[p.url] ? ctx[p.url].size : 0,
      title: p.title,
      titleLen: p.title ? p.title.length : 0,
      description: p.description,
      descLen: p.description ? p.description.length : 0,
      canonical: (p.canonical || []).join(" "),
      canonicalSelf: p.canonical ? p.canonical.length === 1 && p.canonical[0] === p.url : null,
      robots: p.robots,
      xRobots: p.xRobots,
      h1Count: p.h1 ? p.h1.length : null,
      h1: p.h1 ? p.h1.join(" | ") : "",
      headingSkips: (p.headingSkips || []).join("; "),
      hreflangCount: p.hreflang ? p.hreflang.length : 0,
      ldTypes: [...new Set(p.ldTypes || [])].join(","),
      ldErrors: (p.ldErrors || []).join("; "),
      words: p.words,
      imgNoAlt: p.imgNoAlt,
      imgNoDims: p.imgNoDims,
      mailto: p.mailto,
      tel: p.tel,
      forms: p.forms,
      ms: p.ms,
      htmlKB: p.htmlBytes ? Math.round(p.htmlBytes / 1024) : null,
    });
  }

  // Duplicate / near-duplicate main content among 200 pages.
  const ok = Object.values(pages).filter((p) => p.status === 200 && p.mainText && (!p.hops || !p.hops.length));
  const sh = ok.map((p) => [p.url, shingles(p.mainText)]);
  const near = [];
  for (let i = 0; i < sh.length; i++)
    for (let j = i + 1; j < sh.length; j++) {
      const s = jaccard(sh[i][1], sh[j][1]);
      if (s >= 0.25) near.push({ a: sh[i][0], b: sh[j][0], similarity: +s.toFixed(2) });
    }
  near.sort((x, y) => y.similarity - x.similarity);
  const dupBy = (k) => {
    const m = {};
    for (const p of ok) if (p[k]) (m[p[k]] ||= []).push(p.url);
    return Object.entries(m).filter(([, v]) => v.length > 1).map(([value, urls]) => ({ value, urls }));
  };

  // Broken internal links (any link target that did not end in 200).
  const broken = [];
  for (const p of Object.values(pages))
    for (const l of p.internal || []) {
      const t = pages[l.href];
      if (t && (t.status !== 200 || (t.hops && t.hops.length))) broken.push({ from: p.url, to: l.href, targetStatus: t.status, redirect: (t.hops || []).length > 0, anchor: l.anchor });
    }

  // External links: check each unique host+path once (HEAD, then GET fallback).
  const extUnique = [...new Set(Object.values(pages).flatMap((p) => (p.external || []).map((l) => l.href)))];
  const extStatus = {};
  for (let i = 0; i < extUnique.length; i += 8) {
    await Promise.all(
      extUnique.slice(i, i + 8).map(async (u) => {
        try {
          let r = await fetch(u, { method: "HEAD", redirect: "follow", headers: { "user-agent": UA }, signal: AbortSignal.timeout(12000) });
          if (r.status >= 400) r = await fetch(u, { method: "GET", redirect: "follow", headers: { "user-agent": UA }, signal: AbortSignal.timeout(12000) });
          extStatus[u] = r.status;
        } catch (e) {
          extStatus[u] = `ERR ${e.cause ? e.cause.code || e.name : e.name}`;
        }
      })
    );
  }
  const brokenExternal = Object.entries(extStatus)
    .filter(([, s]) => typeof s !== "number" || s >= 400)
    .map(([u, s]) => ({ url: u, status: s, linkedFrom: Object.values(pages).filter((p) => (p.external || []).some((l) => l.href === u)).map((p) => p.url) }));

  const summary = {
    crawledAt: new Date().toISOString(),
    urlsFetched: rows.length,
    sitemapUrls: sitemap.length,
    status200: rows.filter((r) => r.status === 200 && !r.redirect).length,
    redirected: rows.filter((r) => r.redirect).map((r) => ({ url: r.url, redirect: r.redirect, inSitemap: r.inSitemap })),
    non200: rows.filter((r) => r.status !== 200).map((r) => ({ url: r.url, status: r.status, redirect: r.redirect })),
    notInSitemapButLinked: rows.filter((r) => !r.inSitemap && r.status === 200 && !r.redirect).map((r) => r.url),
    canonicalNotSelf: rows.filter((r) => r.status === 200 && !r.redirect && r.canonicalSelf === false).map((r) => ({ url: r.url, canonical: r.canonical })),
    noindex: rows.filter((r) => /noindex/i.test((r.robots || "") + r.xRobots)).map((r) => r.url),
    h1Issues: rows.filter((r) => r.status === 200 && !r.redirect && r.h1Count !== 1).map((r) => ({ url: r.url, h1Count: r.h1Count })),
    headingSkips: rows.filter((r) => r.headingSkips).map((r) => ({ url: r.url, skips: r.headingSkips })),
    titleLong: rows.filter((r) => r.titleLen > 60).map((r) => ({ url: r.url, len: r.titleLen, title: r.title })),
    titleShort: rows.filter((r) => r.status === 200 && r.titleLen && r.titleLen < 30).map((r) => ({ url: r.url, title: r.title })),
    descLong: rows.filter((r) => r.descLen > 160).map((r) => ({ url: r.url, len: r.descLen })),
    descShortOrMissing: rows.filter((r) => r.status === 200 && !r.redirect && (!r.descLen || r.descLen < 70)).map((r) => ({ url: r.url, len: r.descLen })),
    duplicateTitles: dupBy("title"),
    duplicateDescriptions: dupBy("description"),
    duplicateH1: dupBy("h1"),
    nearDuplicateContent: near,
    ldErrors: rows.filter((r) => r.ldErrors).map((r) => ({ url: r.url, errors: r.ldErrors })),
    thinPages: rows.filter((r) => r.status === 200 && !r.redirect && r.words < 300).map((r) => ({ url: r.url, words: r.words })),
    lowContextualInlinks: rows.filter((r) => r.inSitemap && r.contextualInlinks <= 1).map((r) => ({ url: r.url, inlinks: r.inlinks, contextual: r.contextualInlinks })),
    deepPages: rows.filter((r) => r.depth > 3).map((r) => ({ url: r.url, depth: r.depth })),
    lastmodStale: rows.filter((r) => r.sitemapLastmod && r.gitLastChange && r.gitLastChange > r.sitemapLastmod).map((r) => ({ url: r.url, sitemap: r.sitemapLastmod, lastGitChange: r.gitLastChange, subject: r.gitLastSubject })),
    brokenInternal: broken,
    externalChecked: extUnique.length,
    brokenExternal,
    imgNoAlt: rows.filter((r) => r.imgNoAlt).map((r) => ({ url: r.url, n: r.imgNoAlt })),
    pagesWithTel: rows.filter((r) => r.tel).length,
  };

  fs.writeFileSync(path.join(OUT, `crawl-${DATE}.json`), JSON.stringify(rows, null, 2));
  fs.writeFileSync(path.join(OUT, `crawl-summary-${DATE}.json`), JSON.stringify(summary, null, 2));
  const cols = Object.keys(rows[0]);
  const esc = (v) => (v === null || v === undefined ? "" : /[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
  fs.writeFileSync(path.join(OUT, `crawl-${DATE}.csv`), [cols.join(","), ...rows.map((r) => cols.map((c) => esc(r[c])).join(","))].join("\n"));
  const counts = Object.fromEntries(Object.entries(summary).map(([k, v]) => [k, Array.isArray(v) ? v.length : v]));
  console.log(JSON.stringify(counts, null, 1));
})();
