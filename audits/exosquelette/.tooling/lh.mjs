// Task A: Lighthouse mobile + desktop for each KEY_PAGE.
// Each run uses a FRESH persistent Chromium context (warm-up solves the Cloudflare/LWS
// challenge so cf_clearance is set in the same default context Lighthouse drives over the
// debug port). Per-run isolation matters: a single long-lived headless context can land in
// a bad "occluded" state that makes EVERY subsequent run return NO_FCP; relaunching per run
// (and on retry) recovers. throttlingMethod 'devtools' avoids the Lantern simulate NO_FCP bug.
import { chromium } from "playwright";
import lighthouse from "lighthouse";
import desktopConfig from "lighthouse/core/config/desktop-config.js";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { KEY_PAGES, OUT_DAY, SITE } from "./config.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DAY_DIR = path.resolve(__dirname, "..", OUT_DAY);
const LH_DIR = path.join(DAY_DIR, "lighthouse");
const CATS = ["performance", "accessibility", "best-practices", "seo"];
const ONLY = process.env.LH_ONLY || null;
// cf_clearance is UA-bound: one constant UA for warm-up AND every Lighthouse run.
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";

const m = (lhr, id) => (lhr.audits[id] && typeof lhr.audits[id].numericValue === "number") ? Math.round(lhr.audits[id].numericValue) : null;
const score = (lhr, c) => lhr.categories[c] && lhr.categories[c].score != null ? Math.round(lhr.categories[c].score * 100) : null;

function extract(lhr) {
  return {
    scores: { performance: score(lhr, "performance"), accessibility: score(lhr, "accessibility"), "best-practices": score(lhr, "best-practices"), seo: score(lhr, "seo") },
    metrics: {
      LCP: m(lhr, "largest-contentful-paint"), CLS: lhr.audits["cumulative-layout-shift"]?.numericValue ?? null,
      TBT: m(lhr, "total-blocking-time"), FCP: m(lhr, "first-contentful-paint"),
      TTFB: m(lhr, "server-response-time"), SpeedIndex: m(lhr, "speed-index"), INP: null, // lab cannot measure INP (field-only)
    },
    finalUrl: lhr.finalDisplayedUrl || lhr.finalUrl, fetchTime: lhr.fetchTime, lhVersion: lhr.lighthouseVersion,
    runWarnings: (lhr.runWarnings || []).slice(0, 6),
  };
}

let portSeq = 9310;
// One Lighthouse run in a fresh, warmed, isolated context.
async function runOne(p, ff) {
  const port = portSeq++;
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), "lh-exo-"));
  const context = await chromium.launchPersistentContext(userDataDir, {
    headless: true, locale: "fr-FR", userAgent: UA,
    args: [`--remote-debugging-port=${port}`, "--no-sandbox", "--disable-features=CalculateNativeWinOcclusion"],
  });
  let cleared = false, runner = null;
  try {
    const wp = context.pages()[0] || await context.newPage();
    try { await wp.goto(SITE, { waitUntil: "networkidle", timeout: 60000 }); } catch {}
    await wp.waitForTimeout(2500);
    cleared = /exosquelette/i.test(await wp.title().catch(() => ""));
    await wp.close().catch(() => {});
    const flags = { port, output: "json", logLevel: "error", onlyCategories: CATS, locale: "fr", emulatedUserAgent: UA, disableStorageReset: true, throttlingMethod: "devtools" };
    runner = await lighthouse(p.url, flags, ff === "desktop" ? desktopConfig : undefined);
  } catch (e) {
    runner = { _err: String(e.message || e).slice(0, 200) };
  } finally {
    await context.close().catch(() => {});
    try { fs.rmSync(userDataDir, { recursive: true, force: true }); } catch {}
  }
  return { runner, cleared };
}

async function run() {
  const pages = ONLY ? KEY_PAGES.filter(p => p.id === ONLY) : KEY_PAGES;
  const forms = ONLY ? ["mobile"] : ["mobile", "desktop"];
  const summary = { day: OUT_DAY, throttling: "devtools (mobile/desktop preset values applied for real)", results: [] };

  for (const p of pages) {
    for (const ff of forms) {
      let attempts = 0, res = null;
      while (attempts < 3) { // relaunch-per-retry: recovers from per-instance NO_FCP occlusion
        attempts++;
        res = await runOne(p, ff);
        const code = res.runner?.lhr?.runtimeError?.code;
        if (res.runner?.lhr && !code) break;
        if (code !== "NO_FCP") break;
      }
      const runner = res.runner;
      if (!runner || !runner.lhr) { summary.results.push({ id: p.id, url: p.url, formFactor: ff, attempts, error: runner?._err || "no lhr" }); console.log(`LH ${p.id}/${ff}: FAILED ${runner?._err || "no lhr"} (x${attempts})`); continue; }
      const lhr = runner.lhr;
      fs.writeFileSync(path.join(LH_DIR, `${p.id}-${ff}.json`), runner.report);
      const e = extract(lhr);
      summary.results.push({ id: p.id, url: p.url, formFactor: ff, attempts, challengeCleared: res.cleared, runtimeError: lhr.runtimeError?.code || null, ...e });
      console.log(`LH ${p.id}/${ff}: P=${e.scores.performance} A=${e.scores.accessibility} BP=${e.scores["best-practices"]} SEO=${e.scores.seo} LCP=${e.metrics.LCP} CLS=${e.metrics.CLS} TBT=${e.metrics.TBT} (x${attempts}) err=${lhr.runtimeError?.code || "-"}`);
    }
  }
  fs.writeFileSync(path.join(LH_DIR, "_summary.json"), JSON.stringify(summary, null, 2));
  console.log("LH_DONE results=" + summary.results.length);
}
run().catch(e => { console.error("LH_FATAL", e); process.exit(1); });
