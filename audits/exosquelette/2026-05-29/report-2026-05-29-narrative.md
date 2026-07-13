# exosquelette.fr — Technical & Tracking Audit — 2026-05-29

**Ticket:** EX-20 (bi-weekly) · **Run type:** 🟢 First run — baseline established (no prior dated folder to diff)
**Scope:** read-only diagnostic. No site/plugin/theme/DNS change; no form/lead/order submitted to production.
**Tooling:** Lighthouse 12 + Playwright/Chromium 148, headless. Site is behind Cloudflare + LWS bot protection (handled — see Methodology).

---

## 1. Executive Summary

| | |
|---|---|
| **Overall status** | 🟡 **Amber** — site is fast-enough and renders cleanly, but Best-Practices & SEO are below target on every page, and the conversion funnel has **no analytics/conversion tracking** beyond Microsoft Clarity. |
| **New regressions** | 0 (baseline run) |
| **Fixes since last run** | 0 (baseline run) |
| **P0 (breaks funnel/tracking)** | **1** — no conversion/analytics tracking on the lead funnel |
| **P1 (perf / SEO / funnel console)** | **3** |
| **P2 (minor)** | **3** |

**Headline:** Performance, accessibility, rendering, and link health are all in good shape. The one business-critical issue is **measurement**: the site runs **only Microsoft Clarity** (behavioural/session-replay). There is **no Google Analytics 4, no GTM, no Google Ads conversion tag, no Facebook Pixel** — so lead-form submissions on a lead-generation site cannot be counted, attributed to a source, or fed back to ad platforms. Nothing is "broken" in the user-facing funnel; the funnel is simply **flying blind on conversions**.

---

## 2. Lighthouse Scores

Thresholds: **Perf** mobile ≥70 / desktop ≥90 · **Accessibility** ≥90 · **Best-Practices** ≥90 · **SEO** ≥95.
CWV: **LCP** <2.5 s · **CLS** <0.1 · **INP** <200 ms. Δ = change vs last run (— = baseline). ❌ = below threshold.

### Mobile (Moto-G-class CPU 4× + slow-4G, applied throttling)

| Page | Perf | A11y | BP | SEO | LCP | CLS | TBT* | FCP | Δ |
|---|---|---|---|---|---|---|---|---|---|
| Home `/` | 73 | 91 | ❌ 71 | ❌ 85 | 2.47 s | 0.00 | 1249 ms | — | — |
| Category `/categorie-produit/sport-loisir/` | 87 | 96 | ❌ 75 | ❌ 92 | 1.61 s | 0.00 | 475 ms | — | — |
| Product `/produit/dnsys-x1/` | 72 | 97 | ❌ 75 | ❌ 85 | 2.15 s | 0.00 | 1519 ms | — | — |

### Desktop

| Page | Perf | A11y | BP | SEO | LCP | CLS | TBT | Δ |
|---|---|---|---|---|---|---|---|---|
| Home `/` | 100 | 91 | ❌ 78 | ❌ 85 | 0.55 s | 0.050 | 0 ms | — |
| Category `/categorie-produit/sport-loisir/` | 99 | 96 | ❌ 78 | ❌ 92 | 0.54 s | 0.064 | 0 ms | — |
| Product `/produit/dnsys-x1/` | 100 | 97 | ❌ 78 | ❌ 85 | 0.50 s | 0.015 | 0 ms | — |

*\*TBT (Total Blocking Time) is shown as the lab proxy for INP — **INP is a field-only metric and cannot be measured in a lab run.** High mobile TBT (1.2–1.5 s on Home & Product) signals real INP/interactivity risk on phones.*

**Reads:**
- ✅ **Performance** passes everywhere (mobile 72–87, desktop 99–100). LCP is within budget on all pages (Home mobile 2.47 s is close to the 2.5 s edge — watch it).
- ✅ **Accessibility** passes everywhere (91–97).
- ❌ **Best-Practices** below 90 on **all** pages. Causes (from the lab audits): `third-party-cookies` (Clarity sets cookies — Chrome deprecation warning; largely unavoidable while using Clarity), `image-size-responsive` (images served below display resolution), `image-aspect-ratio` (Home), and one `inspector-issues` entry = the same third-party-cookie deprecation. The **actionable** part is the responsive-image sizing.
- ❌ **SEO** below 95 on **all** pages. Causes: `crawlable-anchors` (34 Elementor FAQ-accordion toggles use `<a>` with no `href`) and `robots-txt` reporting "1 error" on line 29 `Content-Signal: search=yes,ai-train=no` — **this is a newer AI-training opt-out directive that Lighthouse doesn't recognise; it is almost certainly intentional, not a real error.** Meta descriptions, titles, etc. all pass.

Raw JSON: [`lighthouse/`](lighthouse/) (`{home,category,product}-{mobile,desktop}.json`, `_summary.json`).

---

## 3. Crawl & Errors

Crawled the 3 KEY_PAGES at iPhone-13 viewport, one level deep (45 unique internal+external links checked, cap 90, not hit).

| Check | Result |
|---|---|
| **Console errors** (`console.error` + `pageerror`) | ✅ **0** across all 3 pages |
| **Failed requests** (`requestfailed` / responses ≥400 during load) | ✅ **0** across all 3 pages |
| **Broken links** | 1 flagged → **false positive** (see below) |
| **Mobile rendering** (iPhone 13, 390 px) | ✅ No horizontal overflow on any page (docWidth = viewport = 390 px, 0 offenders) |

**Broken-link detail:**

| URL | Status | Source | Verdict |
|---|---|---|---|
| `/cdn-cgi/l/email-protection` | 404 | Home | ⚠️ **Benign / false positive** — Cloudflare email-obfuscation endpoint. It only resolves via the in-page JS fragment; a direct request always 404s. Not a real broken link, no action. |

Screenshots: [`screenshots/home-mobile.png`](screenshots/home-mobile.png), [`screenshots/category-mobile.png`](screenshots/category-mobile.png), [`screenshots/product-mobile.png`](screenshots/product-mobile.png). Raw: [`playwright/crawl.json`](playwright/crawl.json).

---

## 4. Tracking Verification

Method: real browser, Cloudflare/LWS challenge solved via warm-up, network + page-context inspection on each funnel page, with a longer settle window for Clarity's async beacon. Consent: **no cookie-consent platform is present** (`cmpHints: []`), so tracking is not consent-gated. **No form/lead was submitted.**

| Funnel step | Page | Clarity (ID match) | Analytics (ID match) | Conversion wiring | Notes |
|---|---|---|---|---|---|
| 1 — entry | `/produit/dnsys-x1/` | ✅ `wnt3gd627u` loads, **beacon fires** | ❌ **none present** | ❌ not wired | Clarity confirmed; no GA4/GTM/Ads. |
| 2 — lead | `/nous-contacter/` | ✅ `wnt3gd627u` loads, **beacon fires** | ❌ **none present** | ❌ not wired | Multi-step lead-qualifier quiz (particulier/pro → usage → zone → **ENVOYER**) present; no analytics/conversion tag on submit. |

**Auto-detected baseline (locked in [`../tracking-baseline.json`](../tracking-baseline.json) for future-run diffs):**
- **Clarity tag ID:** `wnt3gd627u` — ✅ installed and beaconing. (Account/`sub` in the data-export JWT is `3317084221943226`.)
- **Analytics ID:** **none** — no GA4 (`G-…`), no GTM (`GTM-…`), no Universal Analytics (`UA-…`), no Google Ads (`AW-…`), no Facebook Pixel anywhere in the rendered HTML or network.
- **Conversion signal:** **none wired** — the lead form has no `dataLayer` push, no GA4 event, no Ads conversion snippet. Submissions are unmeasurable/unattributable in any analytics platform; only Clarity records the session behaviourally.

**Carried-forward Clarity context (not re-flagged):** no rage clicks; "dead clicks" are users selecting text / clicking empty space, **not** broken buttons.

**True end-to-end conversion test:** not performed — it would require submitting a real lead to production (pollutes CRM/analytics). Per scope, this is flagged rather than executed. Recommendation: validate the submit → thank-you → conversion path on **staging**, or via a tagged test lead the business agrees to delete.

Raw: [`playwright/tracking.json`](playwright/tracking.json), consent-state screenshots in [`screenshots/`](screenshots/).

---

## 5. Changes Since Last Run

**This is the first run — baseline established. No prior dated folder exists, so there is nothing to diff.**

- ⚠️ Regressions: none (baseline).
- ✅ Improvements: none (baseline).

The next run (≈ 2026-06-12) will diff Lighthouse scores/CWV, crawl findings, and the tracking baseline (`tracking-baseline.json`) against this folder. **Watch list for next time:** Home-mobile LCP (2.47 s, near the 2.5 s limit); whether GA4/GTM ever appears (would be an improvement); BP/SEO scores.

---

## 6. Prioritized Fix List

### 🔴 P0 — breaks the funnel's purpose (conversion measurement)
1. **No analytics or conversion tracking on the lead funnel.** *(pages: all; esp. `/nous-contacter/`)*
   The site has only Microsoft Clarity (behavioural). There is no GA4, GTM, Google Ads conversion tag, or Pixel, and the multi-step lead form fires no conversion signal. **Result: leads cannot be counted, attributed to a channel, or optimised against in ads.**
   **Action:** install GA4 (ideally via GTM), add a `generate_lead` / `form_submit` event on the quiz's final **ENVOYER** step, and (if running Google/Meta ads) a conversion tag on the post-submit confirmation. Verify end-to-end on staging. *No production change is made by this audit — this is a recommendation for the site team.*

### 🟠 P1
2. **Best-Practices < 90 on all pages — responsive images.** *(all pages)* `image-size-responsive` (and `image-aspect-ratio` on Home): images are delivered below their display resolution / wrong ratio. **Action:** serve correctly-sized `srcset`/`sizes` and fixed width/height attributes (WooCommerce/Elementor image settings or an image-optimisation plugin). *(The other BP drag, `third-party-cookies`, comes from Clarity and is effectively unavoidable while Clarity is used — informational.)*
3. **High mobile main-thread blocking → INP risk.** *(Home 1249 ms, Product 1519 ms TBT)* Heavy JS (Elementor + Clarity + theme) blocks interactivity on phones. **Action:** defer/segment non-critical JS, audit Elementor widgets on Home/Product, consider reducing plugin JS. Re-check TBT next run.
4. **SEO < 95 — uncrawlable accordion anchors.** *(Home, Product)* 34 Elementor FAQ-accordion toggles use `<a class="elementor-accordion-title" tabindex="0">` with no `href`. **Action:** use `<button>` for toggles (or add a real `href`/`role`), so Lighthouse/crawlers don't treat them as dead links. Low traffic impact but cheap to fix.

### 🟡 P2 (minor / likely no action)
5. **`robots.txt` "1 error" (line 29 `Content-Signal: search=yes,ai-train=no`).** Newer AI-training opt-out directive Lighthouse doesn't recognise — **likely intentional; verify it's deliberate, then ignore.**
6. **`/cdn-cgi/l/email-protection` 404.** Cloudflare email obfuscation — **benign false positive**, documented so it isn't re-investigated each run.
7. **Home-mobile LCP 2.47 s** — within budget but close to the 2.5 s edge; the responsive-image fix (P1 #2) should also help here. Monitor.

---

## Methodology & reproducibility notes (so runs stay comparable)
- **Bot protection:** Cloudflare + LWS challenge the first request (plain `curl` = HTTP 403). A real headless Chromium solves the JS challenge on warm-up, setting `cf_clearance` + LWS cookies; these are reused for the rest of the run. `cf_clearance` is **UA-bound**, so one constant UA is used for warm-up and all Lighthouse runs.
- **Lighthouse:** `throttlingMethod: 'devtools'` (real applied throttling) instead of the default Lantern `simulate`, which returns `NO_FCP` on this LWS-fronted site; `disableStorageReset: true` (so Lighthouse doesn't wipe `cf_clearance`); **fresh browser context per run** (a long-lived headless context can fall into an "occluded" `NO_FCP` state that breaks every subsequent run). Mobile/desktop differ via the standard presets' screen/throttle values.
- **INP** is not lab-measurable; TBT is reported as its proxy. For true field INP/LCP, pull CrUX once enough field data exists.
- Config (KEY_PAGES, FUNNEL_PAGES, thresholds) is locked in [`../.tooling/config.mjs`](../.tooling/config.mjs); reuse verbatim each run.
