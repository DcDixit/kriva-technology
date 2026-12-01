/* Live consent/analytics audit against https://krivatechnologies.com. READ-ONLY, sends nothing.
   Usage: node seo/audit/live-consent-audit.cjs   (writes .website-project/research/seo-growth-2026-11/data/consent-audit-<date>.json)
   Real gtag.js and Clarity loader scripts run, but EVERY data hit (google-analytics.com, google.com,
   doubleclick, clarity.ms collect) is answered locally with 204 and recorded: nothing reaches Google or Microsoft.
   /api/* and web3forms/formsubmit are stubbed: no inquiry is sent. */
const path = require('path');
const fs = require('fs');
const puppeteer = require(path.join(__dirname, '..', '..', 'node_modules', 'puppeteer'));
const ORIGIN = 'https://krivatechnologies.com';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const CHROME = ['C:/Program Files/Google/Chrome/Application/chrome.exe'].find(p => fs.existsSync(p));
const wait = ms => new Promise(r => setTimeout(r, ms));
const out = {};

function parseHits(url, body) {
  const u = new URL(url);
  const base = Object.fromEntries(u.searchParams);
  const lines = body ? body.split('\n').filter(Boolean) : [''];
  return lines.map(l => {
    const p = Object.assign({}, base, Object.fromEntries(new URLSearchParams(l)));
    const ep = {}; Object.keys(p).filter(k => /^ep?n?\./.test(k)).forEach(k => ep[k] = p[k]);
    return { en: p.en, dl: p.dl && p.dl.replace(ORIGIN, ''), dr: p.dr || '', seg: p.seg, _ss: p._ss, _fv: p._fv, _nsi: p._nsi, gcs: p.gcs, gcd: p.gcd, ep };
  });
}

async function newTab(browser, opts = {}) {
  const ctx = opts.ctx;
  const page = await ctx.newPage();
  const log = { gtagJs: 0, clarityJs: 0, gaHits: [], clarityHits: 0, otherGoogle: [], api: [], external: new Set() };
  await page.setUserAgent(UA);
  await page.evaluateOnNewDocument(() => { Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false }); });
  if (opts.gpc) await page.evaluateOnNewDocument(() => { Object.defineProperty(Navigator.prototype, 'globalPrivacyControl', { get: () => true }); });
  await page.setRequestInterception(true);
  page.on('request', req => {
    const url = req.url(); let u; try { u = new URL(url); } catch (e) { return req.continue(); }
    const h = u.hostname;
    if (h === 'www.googletagmanager.com' && u.pathname === '/gtag/js') { log.gtagJs++; return req.continue(); }
    if (h === 'www.clarity.ms' && u.pathname.startsWith('/tag/')) { log.clarityJs++; return req.continue(); }
    if (h === 'scripts.clarity.ms' && /\.js$/.test(u.pathname)) return req.continue();
    if (/google-analytics\.com$|analytics\.google\.com$/.test(h) && /\/g\/collect/.test(u.pathname)) {
      log.gaHits.push(...parseHits(url, req.postData()));
      return req.respond({ status: 204, body: '' });
    }
    if (/clarity\.ms$/.test(h)) { log.clarityHits++; return req.respond({ status: 204, body: '' }); }
    if (/google|doubleclick|googlesyndication/.test(h)) { log.otherGoogle.push(h + u.pathname); return req.respond({ status: 204, body: '' }); }
    if (h.endsWith('krivatechnologies.com') && u.pathname.startsWith('/api/')) {
      log.api.push(req.method() + ' ' + u.pathname);
      return req.respond({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, channel: 'gmail' }) });
    }
    if (/web3forms|formsubmit/.test(h)) { log.api.push('BLOCKED ' + h); return req.respond({ status: 200, contentType: 'application/json', body: '{"success":true}' }); }
    if (!h.endsWith('krivatechnologies.com')) log.external.add(h);
    return req.continue();
  });
  return { page, log };
}

async function state(page) {
  return page.evaluate(() => {
    const b = document.getElementById('kriva-consent');
    return {
      path: location.pathname,
      banner: b ? !b.hidden : null,
      footerBtn: !!document.querySelector('.kriva-cookie-btn'),
      consent: (() => { try { return localStorage.getItem('kriva_consent'); } catch (e) { return 'ERR'; } })(),
      loaded: !!window.__KRIVA_GA_LOADED,
      noTrack: !!window.__krivaNoTrack,
      cookies: document.cookie.split(';').map(s => s.trim().split('=')[0]).filter(Boolean).sort()
    };
  });
}
const summary = log => ({ gtagJs: log.gtagJs, clarityJs: log.clarityJs, clarityHits: log.clarityHits, gaEvents: log.gaHits.map(h => h.en + ' ' + h.dl + (h.dr ? ' dr=' + h.dr : '') + (h._ss ? ' ss' : '') + (h._fv ? ' fv' : '') + (h.gcs ? ' gcs=' + h.gcs : '')), otherGoogle: [...new Set(log.otherGoogle)], api: log.api, external: [...log.external] });
async function go(page, p, referer) { await page.goto(ORIGIN + p, { waitUntil: 'networkidle2', referer, timeout: 60000 }); await wait(1500); }
async function clickConsent(page, v) { await page.click('#kriva-consent button[data-consent="' + v + '"]'); await wait(3500); }
async function clickInternal(page, href) {
  await Promise.all([page.waitForNavigation({ waitUntil: 'networkidle2' }), page.evaluate(h => { const a = [...document.querySelectorAll('a[href]')].find(a => a.getAttribute('href') === h); if (!a) throw new Error('no link ' + h); a.click(); }, href)]);
  await wait(3000);
}

(async () => {
  const browser = await puppeteer.launch({ headless: true, executablePath: CHROME, args: ['--no-sandbox'] });
  const G = 'https://www.google.com/';
  try {
    /* A. Ignore banner: land from Google, browse 2 pages, never choose */
    { const ctx = await browser.createBrowserContext(); const { page, log } = await newTab(browser, { ctx });
      await go(page, '/', G); const s1 = await state(page);
      await clickInternal(page, '/pricing'); const s2 = await state(page);
      out.A_ignore = { landing: s1, page2: s2, net: summary(log) }; await ctx.close(); }

    /* B. Accept on landing page, then navigate, reload, new tab same profile */
    { const ctx = await browser.createBrowserContext(); const { page, log } = await newTab(browser, { ctx });
      await go(page, '/solutions/trucking-logistics', G); const before = await state(page);
      await clickConsent(page, 'accept'); const after = await state(page);
      await clickInternal(page, '/pricing'); const nav = await state(page);
      await page.reload({ waitUntil: 'networkidle2' }); await wait(3000); const reload = await state(page);
      await page.evaluate(() => new Promise(r => { document.dispatchEvent(new Event('visibilitychange')); setTimeout(r, 500); }));
      const t2 = await newTab(browser, { ctx }); await t2.page.bringToFront(); await go(t2.page, '/about'); await wait(6000); const tab2 = await state(t2.page);
      out.B_accept_landing = { before, after, nav, reload, tab2, net: summary(log), tab2net: summary(t2.log) }; await ctx.close(); }

    /* C. Land from Google, ignore, go to page 2, accept there: is Google attribution kept? */
    { const ctx = await browser.createBrowserContext(); const { page, log } = await newTab(browser, { ctx });
      await go(page, '/', G); await clickInternal(page, '/pricing'); await clickConsent(page, 'accept');
      out.C_accept_on_page2 = { state: await state(page), net: summary(log) }; await ctx.close(); }

    /* D. Reject, navigate, reopen from footer, accept */
    { const ctx = await browser.createBrowserContext(); const { page, log } = await newTab(browser, { ctx });
      await go(page, '/', G); await clickConsent(page, 'reject'); const rej = await state(page);
      await clickInternal(page, '/pricing'); const nav = await state(page);
      const netAfterReject = summary(log);
      await page.click('.kriva-cookie-btn'); await wait(500); const reopened = await state(page);
      await clickConsent(page, 'accept'); const acc = await state(page);
      out.D_reject_then_accept = { rej, nav, netAfterReject, reopened, acc, net: summary(log) }; await ctx.close(); }

    /* E. Accept then withdraw (Reject via footer) */
    { const ctx = await browser.createBrowserContext(); const { page, log } = await newTab(browser, { ctx });
      await go(page, '/', G); await clickConsent(page, 'accept'); const acc = await state(page);
      const nBefore = log.gaHits.length, gBefore = log.gtagJs;
      await page.click('.kriva-cookie-btn'); await wait(300);
      await Promise.all([page.waitForNavigation({ waitUntil: 'networkidle2' }).catch(() => null), page.click('#kriva-consent button[data-consent="reject"]')]);
      await wait(3000); const after = await state(page);
      out.E_withdraw = { acc, after, gaHitsAfterWithdraw: log.gaHits.slice(nBefore).map(h => h.en), gtagJsAfterWithdraw: log.gtagJs - gBefore }; await ctx.close(); }

    /* F. Contact form after Accept: form_start, generate_lead, form_submit, fit_call_submit (API stubbed) */
    for (const consent of ['accept', 'none']) {
      const ctx = await browser.createBrowserContext(); const { page, log } = await newTab(browser, { ctx });
      await go(page, '/contact', G);
      if (consent === 'accept') await clickConsent(page, 'accept');
      const form = await page.evaluate(() => [...document.querySelectorAll('#fitForm input,#fitForm select,#fitForm textarea')].map(e => e.name));
      await page.evaluate(() => { window.__leads = []; window.addEventListener('kriva:lead', e => window.__leads.push(e.detail)); });
      /* Fill by id. Never type into website_hp: it is the spam honeypot and silently drops the submit. */
      await page.type('#fit-name', 'QA audit stub'); await page.type('#fit-email', 'qa-audit@example.com');
      await page.evaluate(() => { const s = document.getElementById('fit-ptype'); s.value = [...s.options].find(o => o.value).value; s.dispatchEvent(new Event('change', { bubbles: true })); });
      await page.type('#fit-details', 'Stubbed QA submit, never sent.');
      await page.click('#fitSubmitBtn');
      await wait(9000);
      const leads = await page.evaluate(() => window.__leads);
      const queued = await page.evaluate(() => (window.dataLayer || []).filter(a => a && a[0] === 'event').map(a => a[1]));
      const visibleMsg = await page.evaluate(() => (document.getElementById('fitFormStatus') || {}).textContent || null);
      out['F_form_' + consent] = { fields: form, leads, queued, visibleMsg, net: summary(log) };
      await ctx.close();
    }

    /* G. GPC browser accepts; H. internal flag accepts */
    { const ctx = await browser.createBrowserContext(); const { page, log } = await newTab(browser, { ctx, gpc: true });
      await go(page, '/', G); await clickConsent(page, 'accept'); out.G_gpc_accept = { state: await state(page), net: summary(log) }; await ctx.close(); }
    { const ctx = await browser.createBrowserContext(); const { page, log } = await newTab(browser, { ctx });
      await go(page, '/?kriva_internal=1', G); await clickConsent(page, 'accept'); const s = await state(page);
      await go(page, '/pricing'); out.H_internal_accept = { state: s, page2: await state(page), url: page.url(), net: summary(log) }; await ctx.close(); }

    /* I. Automated browser (webdriver true, Headless UA) */
    { const ctx = await browser.createBrowserContext(); const page = await ctx.newPage(); let gtag = 0, hits = 0;
      await page.setRequestInterception(true);
      page.on('request', r => { const u = r.url(); if (/gtag\/js/.test(u)) gtag++; if (/g\/collect|clarity\.ms/.test(u)) { hits++; return r.respond({ status: 204, body: '' }); } r.continue(); });
      await go(page, '/', G); const b = await page.$('#kriva-consent button[data-consent="accept"]'); if (b) { await b.click(); await wait(3000); }
      out.I_bot_accept = { state: await state(page), gtagJs: gtag, hits }; await ctx.close(); }
  } catch (e) { out.ERROR = String(e.stack || e); }
  await browser.close();
  const dest = path.join(__dirname, '..', '..', '.website-project', 'research', 'seo-growth-2026-11', 'data', 'consent-audit-' + new Date().toISOString().slice(0, 10) + '.json');
  out.runAt = new Date().toISOString(); fs.writeFileSync(dest, JSON.stringify(out, null, 1)); console.error('saved ' + dest);
  console.log(JSON.stringify(out, null, 1));
})();
