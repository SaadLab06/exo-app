// Task C (v2): consent-aware tracking verification. French/GDPR sites gate Clarity/GA/GTM
// behind a consent banner; an automated visit that never accepts sees ZERO tracking even
// though it works for real (consenting) users. We capture tracking BEFORE and AFTER accepting
// the cookie banner. Accepting a cookie banner is NOT a form/lead submission — it is the only
// way to verify consent-gated tags fire. No lead/order is ever submitted.
import { chromium, devices } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { FUNNEL_PAGES, OUT_DAY, SITE } from "./config.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DAY_DIR = path.resolve(__dirname, "..", OUT_DAY);
const PW_DIR = path.join(DAY_DIR, "playwright");
const SHOT_DIR = path.join(DAY_DIR, "screenshots");
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";

const ACCEPT_SELECTORS = [
  "#axeptio_btn_acceptAll", "button#axeptio_btn_acceptAll",
  "button.cmplz-accept", ".cmplz-btn.cmplz-accept",
  "#tarteaucitronAllAllowed", "#tarteaucitronPersonalize2",
  "#CybotCookiebotDialogBodyLevelButtonLevelOptinAllowAll", "#CybotCookiebotDialogBodyButtonAccept",
  "#onetrust-accept-btn-handler",
  ".cli-accept-all-btn", "#wt-cli-accept-all-btn", "#cookie_action_close_header",
  "._brlbs-btn-accept-all",
];
const ACCEPT_TEXT = /^(tout accepter|accepter tout|j.?accepte|accepter|ok, tout accepter|autoriser|accept all|accept)$/i;

function detectTracking(reqs, ctxEval) {
  const clarityTag = (reqs.find(u => /clarity\.ms\/tag\//.test(u)) || "").match(/clarity\.ms\/tag\/([a-z0-9]+)/i)?.[1] || null;
  const clarityBeacon = reqs.some(u => /clarity\.ms\/collect|[a-z]\.clarity\.ms/i.test(u));
  const gtmId = (reqs.find(u => /googletagmanager\.com\/gtm\.js/.test(u)) || "").match(/[?&]id=(GTM-[A-Z0-9]+)/)?.[1] || null;
  const gtagId = (reqs.find(u => /googletagmanager\.com\/gtag\/js/.test(u)) || "").match(/[?&]id=(G-[A-Z0-9]+|AW-\d+|UA-[\d-]+)/)?.[1] || null;
  const ga4Hit = reqs.find(u => /google-analytics\.com\/(g\/)?collect|analytics\.google\.com\/g\/collect|region\d+\.google-analytics\.com/.test(u)) || null;
  const ga4Tid = ga4Hit ? (decodeURIComponent(ga4Hit).match(/[?&]tid=([^&]+)/)?.[1] || null) : null;
  const adsHit = reqs.some(u => /googleadservices\.com|google\.com\/(ads\/)?ga-audiences|doubleclick\.net/.test(u));
  return {
    clarity: { tagId: clarityTag, beaconFired: clarityBeacon, apiPresent: ctxEval.hasClarity, clckCookie: ctxEval.gaCookies.some(c => c.startsWith("_clck")) },
    analytics: { gtmId, gtagId, ga4HitFired: !!ga4Hit, ga4Tid, adsHit, hasDataLayer: ctxEval.hasDataLayer, hasGtag: ctxEval.hasGtag, gaCookies: ctxEval.gaCookies, dataLayerEvents: ctxEval.dataLayerEvents },
    trackingHosts: [...new Set(reqs.map(u => { try { return new URL(u).host; } catch { return null; } }).filter(h => h && /clarity|google|gtm|doubleclick|facebook|hotjar|matomo|plausible/i.test(h)))].slice(0, 25),
  };
}
const evalCtx = () => ({
  hasClarity: typeof window.clarity === "function",
  hasDataLayer: Array.isArray(window.dataLayer),
  dataLayerEvents: Array.isArray(window.dataLayer) ? window.dataLayer.map(x => (x && (x.event || x[0]))).filter(Boolean).slice(0, 40) : [],
  hasGtag: typeof window.gtag === "function",
  gaCookies: document.cookie.split(";").map(s => s.trim().split("=")[0]).filter(n => /^_ga|^_clck|^_clsk|^_gcl|^_fbp/.test(n)),
  cf7Forms: document.querySelectorAll("form.wpcf7-form").length,
  anyForms: document.querySelectorAll("form").length,
  hasWpcf7Script: !!document.querySelector("script[src*='contact-form-7'], script[src*='wpcf7']"),
  adsConversionIds: (document.documentElement.innerHTML.match(/AW-\d+(\/[\w-]+)?/g) || []).slice(0, 5),
  cmp: (() => {
    if (window.axeptioSDK || document.querySelector("[id*='axeptio']")) return "Axeptio";
    if (window.complianz || document.querySelector(".cmplz-cookiebanner, #cmplz-cookiebanner-container")) return "Complianz";
    if (window.tarteaucitron || document.getElementById("tarteaucitronRoot")) return "Tarteaucitron";
    if (window.Cookiebot || document.getElementById("CybotCookiebotDialog")) return "Cookiebot";
    if (window.OneTrust || document.getElementById("onetrust-banner-sdk")) return "OneTrust";
    if (document.querySelector(".cli-bar-container, #cookie-law-info-bar")) return "CookieYes/GDPR-CookieConsent";
    if (document.querySelector("[class*='brlbs'], #BorlabsCookieBox")) return "Borlabs";
    if (document.querySelector("[class*='cookie'],[id*='cookie'],[class*='consent'],[id*='consent']")) return "unknown-cmp-present";
    return "none-detected";
  })(),
});

async function captureFor(context, url) {
  const reqs = [];
  const page = await context.newPage();
  page.on("request", r => reqs.push(r.url()));
  let resp = null;
  try { resp = await page.goto(url, { waitUntil: "networkidle", timeout: 45000 }); } catch {}
  await page.waitForTimeout(2500);
  const pre = await page.evaluate(evalCtx);
  const preTrack = detectTracking(reqs, pre);

  // try to accept consent
  let accepted = false, acceptedBy = null;
  for (const sel of ACCEPT_SELECTORS) {
    const el = await page.$(sel);
    if (el && await el.isVisible().catch(() => false)) { await el.click().catch(() => {}); accepted = true; acceptedBy = sel; break; }
  }
  if (!accepted) {
    const btns = await page.$$("button, a[role='button'], .button, input[type='button'], input[type='submit']");
    for (const b of btns) {
      const t = ((await b.innerText().catch(() => "")) || (await b.getAttribute("value").catch(() => "")) || "").trim();
      if (ACCEPT_TEXT.test(t) && await b.isVisible().catch(() => false)) { await b.click().catch(() => {}); accepted = true; acceptedBy = `text:${t}`; break; }
    }
  }
  reqs.length = 0; // capture only post-consent traffic
  await page.waitForTimeout(4000);
  // nudge: small scroll to trigger any scroll-bound beacons (still no submission)
  await page.mouse.wheel(0, 600).catch(() => {});
  await page.waitForTimeout(2000);
  const post = await page.evaluate(evalCtx);
  const postTrack = detectTracking(reqs, post);

  const shot = path.join(SHOT_DIR, `consent-${url.replace(/[^a-z0-9]+/gi, "-").slice(-40)}.png`);
  await page.screenshot({ path: shot }).catch(() => {});
  await page.close();
  return { url, finalStatus: resp ? resp.status() : null, cmp: pre.cmp, consentAccepted: accepted, acceptedBy,
    forms: { anyForms: pre.anyForms, cf7Forms: pre.cf7Forms, wpcf7Script: pre.hasWpcf7Script, adsConversionIds: post.adsConversionIds.length ? post.adsConversionIds : pre.adsConversionIds },
    preConsent: preTrack, postConsent: postTrack };
}

async function run() {
  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const iphone = devices["iPhone 13"];
  const context = await browser.newContext({ ...iphone, locale: "fr-FR", userAgent: iphone.userAgent || UA });
  // warm-up to clear challenge
  const wp = await context.newPage();
  try { await wp.goto(SITE, { waitUntil: "networkidle", timeout: 60000 }); } catch {}
  await wp.waitForTimeout(2500); await wp.close().catch(() => {});

  const out = { day: OUT_DAY, note: "Accepting the cookie banner is consent verification, not a lead submission.", funnel: [] };
  for (const fp of FUNNEL_PAGES) {
    const r = await captureFor(context, fp.url);
    out.funnel.push({ step: fp.step, id: fp.id, ...r });
    console.log(`TRACK ${fp.id}: cmp=${r.cmp} accepted=${r.consentAccepted}(${r.acceptedBy}) | postClarity=${r.postConsent.clarity.tagId||"-"}/beacon=${r.postConsent.clarity.beaconFired} GTM=${r.postConsent.analytics.gtmId||"-"} gtag=${r.postConsent.analytics.gtagId||"-"} GA4hit=${r.postConsent.analytics.ga4HitFired}`);
  }
  await browser.close();
  fs.writeFileSync(path.join(PW_DIR, "tracking.json"), JSON.stringify(out, null, 2));
  console.log("TRACK2_DONE funnel=" + out.funnel.length);
}
run().catch(e => { console.error("TRACK2_FATAL", e); process.exit(1); });
