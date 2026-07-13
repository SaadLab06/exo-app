// Task B (crawl: broken links, console errors, failed requests, mobile rendering)
// + Task C (tracking verification) for exosquelette.fr. Read-only. No form submission.
import { chromium, devices } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { KEY_PAGES, FUNNEL_PAGES, OUT_DAY, SITE } from "./config.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DAY_DIR = path.resolve(__dirname, "..", OUT_DAY);
const PW_DIR = path.join(DAY_DIR, "playwright");
const SHOT_DIR = path.join(DAY_DIR, "screenshots");
const HOST = new URL(SITE).host;
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";

// IMPORTANT: detect blocking by CONTENT, not status. exosquelette.fr returns a transient
// 403 on the session's first request while still serving real HTML after the JS challenge
// auto-solves; treating 403 as "blocked" would falsely abort. A true block leaves challenge
// markers in the rendered DOM (and no real <title>).
const looksLikeCloudflare = (title, html) =>
  /just a moment|attention required|cf-chl|challenge-platform|cf-mitigated|enable javascript and cookies|lwsprotect.*challenge/i.test(`${title} ${html.slice(0, 5000)}`)
  && !/exosquelette/i.test(title);

async function passedOrBlocked(page, resp) {
  const status = resp ? resp.status() : 0;
  const title = await page.title().catch(() => "");
  const html = await page.content().catch(() => "");
  return { blocked: looksLikeCloudflare(title, html), status, title };
}

// Solve the Cloudflare/LWS challenge ONCE so the context holds cf_clearance for the rest of the run.
async function warmup(context) {
  const p = await context.newPage();
  try { await p.goto(SITE, { waitUntil: "networkidle", timeout: 60000 }); } catch {}
  await p.waitForTimeout(3000);
  const t = await p.title().catch(() => "");
  await p.close();
  return /exosquelette/i.test(t); // true => challenge cleared
}

async function run() {
  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const iphone = devices["iPhone 13"];
  const context = await browser.newContext({ ...iphone, locale: "fr-FR", userAgent: iphone.userAgent || UA });

  const cleared = await warmup(context);

  const result = {
    meta: { day: OUT_DAY, host: HOST, startedAt: null /* stamped externally */ },
    cloudflare: { blocked: false, where: null, detail: null, challengeClearedAtWarmup: cleared },
    pages: [],            // per KEY_PAGE: console errors, failed requests, mobile render
    brokenLinks: [],      // {url,status,source,type,cfBlocked}
    linkCheckSummary: { checkedUnique: 0, capped: false, cap: 90 },
    tracking: [],         // per FUNNEL_PAGE
  };

  const allLinks = new Map(); // url -> source page (first seen)

  // ---------- Task B: crawl KEY_PAGES (mobile context) ----------
  for (const p of KEY_PAGES) {
    const consoleErrors = [], pageErrors = [], failedReq = [], httpErrResp = [];
    const page = await context.newPage();
    page.on("console", m => { if (m.type() === "error") consoleErrors.push(m.text().slice(0, 500)); });
    page.on("pageerror", e => pageErrors.push(String(e.message || e).slice(0, 500)));
    page.on("requestfailed", r => failedReq.push({ url: r.url().slice(0, 300), reason: r.failure()?.errorText || "failed" }));
    page.on("response", r => { if (r.status() >= 400) httpErrResp.push({ url: r.url().slice(0, 300), status: r.status() }); });

    let resp = null, navErr = null;
    try { resp = await page.goto(p.url, { waitUntil: "networkidle", timeout: 45000 }); }
    catch (e) { navErr = String(e.message || e); try { resp = await page.goto(p.url, { waitUntil: "domcontentloaded", timeout: 30000 }); navErr = null; } catch (e2) { navErr = String(e2.message || e2); } }

    const cf = await passedOrBlocked(page, resp);
    if (cf.blocked) {
      result.cloudflare = { blocked: true, where: p.url, detail: `status=${cf.status} title="${cf.title}"` };
      await page.close();
      break; // stop condition: do not hammer
    }

    // collect links one level deep (just the links present on this KEY_PAGE)
    const links = await page.$$eval("a[href]", as => as.map(a => a.href).filter(Boolean));
    for (const l of links) {
      try { const u = new URL(l); if (["http:", "https:"].includes(u.protocol)) { const key = u.href.split("#")[0]; if (!allLinks.has(key)) allLinks.set(key, p.url); } } catch {}
    }

    // mobile rendering / horizontal overflow
    const render = await page.evaluate(() => {
      const vw = window.innerWidth;
      const docW = document.documentElement.scrollWidth;
      const offenders = [];
      for (const el of Array.from(document.querySelectorAll("body *")).slice(0, 4000)) {
        const r = el.getBoundingClientRect();
        if (r.width > 0 && r.right > vw + 2) {
          offenders.push({ tag: el.tagName.toLowerCase(), cls: (el.className || "").toString().slice(0, 60), right: Math.round(r.right), w: Math.round(r.width) });
          if (offenders.length >= 15) break;
        }
      }
      return { viewport: vw, docWidth: docW, horizontalOverflow: docW > vw + 2, overflowPx: Math.max(0, docW - vw), offenders };
    });

    const shot = path.join(SHOT_DIR, `${p.id}-mobile.png`);
    await page.screenshot({ path: shot, fullPage: true }).catch(() => {});

    result.pages.push({
      id: p.id, url: p.url, finalStatus: resp ? resp.status() : null, navError: navErr,
      consoleErrors, pageErrors, failedRequests: failedReq, httpErrorResponses: httpErrResp,
      mobileRender: render, screenshot: path.relative(DAY_DIR, shot).replace(/\\/g, "/"),
    });
    await page.close();
  }

  // ---------- broken link check (reuse context cookies => CF clearance) ----------
  if (!result.cloudflare.blocked) {
    const uniq = [...allLinks.entries()];
    const cap = result.linkCheckSummary.cap;
    result.linkCheckSummary.capped = uniq.length > cap;
    result.linkCheckSummary.checkedUnique = Math.min(uniq.length, cap);
    const slice = uniq.slice(0, cap);
    const CONC = 4;
    for (let i = 0; i < slice.length; i += CONC) {
      const batch = slice.slice(i, i + CONC);
      await Promise.all(batch.map(async ([url, source]) => {
        const internal = (() => { try { return new URL(url).host === HOST; } catch { return false; } })();
        try {
          const r = await context.request.get(url, { timeout: 20000, maxRedirects: 5, failOnStatusCode: false });
          const st = r.status();
          if (st >= 400) {
            const cfBlocked = internal && (st === 403 || st === 503); // likely CF, not a real 404
            result.brokenLinks.push({ url: url.slice(0, 300), status: st, source, type: internal ? "internal" : "external", cfBlocked });
          }
        } catch (e) {
          result.brokenLinks.push({ url: url.slice(0, 300), status: "ERR", source, type: internal ? "internal" : "external", error: String(e.message || e).slice(0, 120) });
        }
      }));
    }
  }

  // ---------- Task C: tracking verification on FUNNEL_PAGES ----------
  if (!result.cloudflare.blocked) {
    for (const fp of FUNNEL_PAGES) {
      const reqs = [];
      const page = await context.newPage();
      page.on("request", r => reqs.push(r.url()));
      let resp = null;
      try { resp = await page.goto(fp.url, { waitUntil: "networkidle", timeout: 45000 }); } catch {}
      await page.waitForTimeout(2500); // let beacons fire

      const cf = await passedOrBlocked(page, resp);
      if (cf.blocked) { result.cloudflare = { blocked: true, where: fp.url, detail: "blocked during tracking pass" }; await page.close(); break; }

      const ctx = await page.evaluate(() => ({
        hasClarity: typeof window.clarity === "function",
        hasDataLayer: Array.isArray(window.dataLayer),
        dataLayerEvents: Array.isArray(window.dataLayer) ? window.dataLayer.map(x => (x && (x.event || x[0])) ).filter(Boolean).slice(0, 40) : [],
        hasGtag: typeof window.gtag === "function",
        gaCookies: document.cookie.split(";").map(s => s.trim().split("=")[0]).filter(n => /^_ga|^_clck|^_clsk|^_gcl/.test(n)),
        // form / conversion wiring (no submit)
        cf7Forms: document.querySelectorAll("form.wpcf7-form").length,
        anyForms: document.querySelectorAll("form").length,
        gravityForms: document.querySelectorAll("form[id^='gform']").length,
        hasWpcf7Script: !!document.querySelector("script[src*='contact-form-7'], script[src*='wpcf7']"),
        adsConversionSnippet: /AW-\d+/.test(document.documentElement.innerHTML),
        adsConversionIds: (document.documentElement.innerHTML.match(/AW-\d+/g) || []).slice(0, 5),
      }));

      const clarityTag = (reqs.find(u => /clarity\.ms\/tag\//.test(u)) || "").match(/clarity\.ms\/tag\/([a-z0-9]+)/i)?.[1] || null;
      const clarityBeacon = reqs.some(u => /clarity\.ms\/collect|[a-z]\.clarity\.ms/i.test(u));
      const gtmId = (reqs.find(u => /googletagmanager\.com\/gtm\.js/.test(u)) || "").match(/[?&]id=(GTM-[A-Z0-9]+)/)?.[1] || null;
      const gtagId = (reqs.find(u => /googletagmanager\.com\/gtag\/js/.test(u)) || "").match(/[?&]id=(G-[A-Z0-9]+|AW-\d+|UA-[\d-]+)/)?.[1] || null;
      const ga4Hit = reqs.find(u => /google-analytics\.com\/(g\/)?collect|analytics\.google\.com\/g\/collect|region\d+\.google-analytics\.com/.test(u)) || null;
      const ga4Tid = ga4Hit ? (decodeURIComponent(ga4Hit).match(/[?&]tid=([^&]+)/)?.[1] || null) : null;

      result.tracking.push({
        step: fp.step, id: fp.id, url: fp.url, finalStatus: resp ? resp.status() : null,
        clarity: { tagId: clarityTag, beaconFired: clarityBeacon, apiPresent: ctx.hasClarity, clckCookie: ctx.gaCookies.some(c => c.startsWith("_clck")) },
        analytics: { gtmId, gtagId, ga4HitFired: !!ga4Hit, ga4Tid, hasDataLayer: ctx.hasDataLayer, hasGtag: ctx.hasGtag, gaCookies: ctx.gaCookies, dataLayerEvents: ctx.dataLayerEvents },
        conversionWiring: {
          cf7Forms: ctx.cf7Forms, anyForms: ctx.anyForms, gravityForms: ctx.gravityForms, wpcf7Script: ctx.hasWpcf7Script,
          adsConversionSnippet: ctx.adsConversionSnippet, adsConversionIds: ctx.adsConversionIds,
          note: "Wiring detected by inspection only; NO form submitted to production.",
        },
        allTrackingHosts: [...new Set(reqs.map(u => { try { return new URL(u).host; } catch { return null; } }).filter(h => h && /clarity|google|gtm|doubleclick|facebook|hotjar|matomo|plausible/i.test(h)))].slice(0, 20),
      });
      await page.close();
    }
  }

  await browser.close();
  fs.writeFileSync(path.join(PW_DIR, "crawl.json"), JSON.stringify({ pages: result.pages, brokenLinks: result.brokenLinks, linkCheckSummary: result.linkCheckSummary, cloudflare: result.cloudflare }, null, 2));
  fs.writeFileSync(path.join(PW_DIR, "tracking.json"), JSON.stringify({ tracking: result.tracking, cloudflare: result.cloudflare }, null, 2));
  console.log("CRAWL_DONE blocked=" + result.cloudflare.blocked + " pages=" + result.pages.length + " broken=" + result.brokenLinks.length + " funnel=" + result.tracking.length);
}
run().catch(e => { console.error("CRAWL_FATAL", e); process.exit(1); });
