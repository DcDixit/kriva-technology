/**
 * Zero-dependency Google service-account auth + REST helpers for the
 * Search Console API and the GA4 Data API (read-only scopes).
 *
 * Key file location (never inside the repo):
 *   1. env KRIVA_GOOGLE_SA_KEY, or
 *   2. C:\Users\Admin\.kriva\google-sa.json (default)
 *
 * Nothing here writes to the website, Search Console, GA4 or Vercel.
 */
"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");
const crypto = require("crypto");

const REPO_ROOT = path.resolve(__dirname, "..", "..");
const DEFAULT_KEY = path.join(os.homedir(), ".kriva", "google-sa.json");
const SCOPES = [
  "https://www.googleapis.com/auth/webmasters.readonly",
  "https://www.googleapis.com/auth/analytics.readonly",
];

const GA4_PROPERTY_ID = process.env.KRIVA_GA4_PROPERTY_ID || "552202890";
const SITE_ORIGIN = "https://krivatechnologies.com";

function keyPath() {
  return path.resolve(process.env.KRIVA_GOOGLE_SA_KEY || DEFAULT_KEY);
}

function loadKey() {
  const p = keyPath();
  const rel = path.relative(REPO_ROOT, p);
  if (!rel.startsWith("..") && !path.isAbsolute(rel)) {
    throw new Error(
      `Refusing to use a key inside the repository (${p}). Move it outside the repo, e.g. ${DEFAULT_KEY}`
    );
  }
  if (!fs.existsSync(p)) {
    throw new Error(`Service-account key not found at ${p}. Set KRIVA_GOOGLE_SA_KEY or save it there.`);
  }
  const key = JSON.parse(fs.readFileSync(p, "utf8"));
  if (key.type !== "service_account" || !key.private_key || !key.client_email) {
    throw new Error(`${p} is not a service-account JSON key.`);
  }
  return key;
}

const b64url = (buf) =>
  Buffer.from(buf).toString("base64").replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");

let cached = null;
async function accessToken() {
  if (cached && cached.exp > Date.now() + 60_000) return cached.token;
  const key = loadKey();
  const now = Math.floor(Date.now() / 1000);
  const header = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claims = b64url(
    JSON.stringify({
      iss: key.client_email,
      scope: SCOPES.join(" "),
      aud: key.token_uri || "https://oauth2.googleapis.com/token",
      iat: now,
      exp: now + 3600,
    })
  );
  const signer = crypto.createSign("RSA-SHA256");
  signer.update(`${header}.${claims}`);
  const jwt = `${header}.${claims}.${b64url(signer.sign(key.private_key))}`;
  const res = await fetch(key.token_uri || "https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: jwt }),
  });
  const body = await res.json();
  if (!res.ok) throw new Error(`Token exchange failed (${res.status}): ${JSON.stringify(body)}`);
  cached = { token: body.access_token, exp: Date.now() + body.expires_in * 1000 };
  return cached.token;
}

class ApiError extends Error {
  constructor(status, body, url) {
    const msg = body && body.error ? body.error.message : JSON.stringify(body);
    super(`HTTP ${status} on ${url}: ${msg}`);
    this.status = status;
    this.body = body;
  }
}

async function api(method, url, json, { retries = 3 } = {}) {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(url, {
      method,
      headers: {
        authorization: `Bearer ${await accessToken()}`,
        ...(json ? { "content-type": "application/json" } : {}),
      },
      body: json ? JSON.stringify(json) : undefined,
    });
    const text = await res.text();
    let body;
    try {
      body = text ? JSON.parse(text) : {};
    } catch {
      body = { raw: text };
    }
    if (res.ok) return body;
    if ((res.status === 429 || res.status >= 500) && attempt < retries) {
      await new Promise((r) => setTimeout(r, 2000 * (attempt + 1)));
      continue;
    }
    throw new ApiError(res.status, body, url);
  }
}

/** Plain-language reason for common access failures. */
function explain(err) {
  const m = String(err && err.message);
  if (/has not been used in project|is disabled/i.test(m))
    return "The API is not enabled in the service account's Google Cloud project. Enable it in APIs & Services > Library.";
  if (/User does not have sufficient permission|does not have permission|PERMISSION_DENIED|403/i.test(m))
    return "The service account email has not been added to this Search Console property / GA4 property (or with too low a role).";
  if (/invalid_grant/i.test(m)) return "The key is invalid, revoked, or the PC clock is wrong.";
  return "";
}

module.exports = { api, accessToken, loadKey, keyPath, explain, GA4_PROPERTY_ID, SITE_ORIGIN, REPO_ROOT, ApiError };
