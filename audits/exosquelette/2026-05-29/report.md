# exosquelette.fr — Technical & Tracking Audit — 2026-05-29

**Ticket:** EX-20 (bi-weekly) · **Status:** 🔴 Red · **Prior run:** none (baseline)
**Scope:** read-only diagnostic. No site/plugin/theme/DNS change; no form/lead/order submitted.

## 1. Executive Summary
| | |
|---|---|
| **Overall status** | 🔴 Red |
| **New regressions vs last run** | — (baseline) |
| **Fixes since last run** | — (baseline) |
| **P0 (breaks funnel/tracking)** | **1** |
| **P1** | **4** |
| **P2** | **5** |

## 2. Lighthouse Scores
Thresholds: Perf mobile ≥70 / desktop ≥90 · A11y ≥90 · BP ≥90 · SEO ≥95. CWV: LCP <2.5s · CLS <0.1 · INP <200ms. Δ vs last run.

### Mobile (4× CPU + slow-4G, devtools throttling)
| Page | Perf | A11y | BP | SEO | LCP | CLS | TBT* | Δ |
|---|---|---|---|---|---|---|---|---|
| `/` | 73 | 91 | ❌ 71 | ❌ 85 | 2.47 s | 0.000 | 1249 ms | P—/SEO— |
| `/categorie-produit/sport-loisir/` | 87 | 96 | ❌ 75 | ❌ 92 | 1.61 s | 0.000 | 475 ms | P—/SEO— |
| `/produit/dnsys-x1/` | 72 | 97 | ❌ 75 | ❌ 85 | 2.15 s | 0.000 | 1519 ms | P—/SEO— |

### Desktop
| Page | Perf | A11y | BP | SEO | LCP | CLS | TBT | Δ |
|---|---|---|---|---|---|---|---|---|
| `/` | 100 | 91 | ❌ 78 | ❌ 85 | 0.55 s | 0.050 | 0 ms | P—/SEO— |
| `/categorie-produit/sport-loisir/` | 99 | 96 | ❌ 78 | ❌ 92 | 0.54 s | 0.064 | 0 ms | P—/SEO— |
| `/produit/dnsys-x1/` | 100 | 97 | ❌ 78 | ❌ 85 | 0.50 s | 0.015 | 0 ms | P—/SEO— |

> **Note:** TBT is the lab proxy for INP — INP is field-only and not lab-measurable. High mobile TBT signals interactivity/INP risk.

Raw JSON: `lighthouse/`.

## 3. Crawl & Errors
| Check | Result |
|---|---|
| Console errors | ✅ 0 |
| Failed requests (≥400) | ✅ 0 |
| Broken links (real) | ✅ 0 (+1 benign/false-positive) |
| Mobile horizontal overflow | ✅ none |

**Flagged links:**

| URL | Status | Source | Verdict |
|---|---|---|---|
| `/cdn-cgi/l/email-protection` | 404 | / | ⚠️ benign — Cloudflare email-obfuscation, direct request always 404s |

Screenshots: `screenshots/`. Raw: `playwright/crawl.json`.

## 4. Tracking Verification
No consent platform gating assumed unless detected. No form/lead submitted. Baseline: Clarity `wnt3gd627u`, analytics expected = none.

| Step | Page | Clarity (ID match) | Analytics (ID match) | Conversion wiring | Notes |
|---|---|---|---|---|---|
| 1 | `/produit/dnsys-x1/` | ✅ `wnt3gd627u` | ❌ none | ❌ not wired | cmp=unknown-cmp-present |
| 2 | `/nous-contacter/` | ✅ `wnt3gd627u` | ❌ none | ❌ not wired | cmp=none-detected |

**Carried-forward Clarity context (not re-flagged):** no rage clicks; "dead clicks" are users selecting text / clicking empty space, NOT broken buttons.

**True end-to-end conversion test:** not performed — would require submitting a real lead to production. Validate on staging or with an agreed, deletable test lead.

Raw: `playwright/tracking.json`.

## 5. Changes Since Last Run
**First run — baseline established. No prior dated folder to diff.**
- Watch list next run: near-threshold LCP, whether GA4/GTM ever appears (improvement), BP/SEO scores.

## 6. Prioritized Fix List
### 🔴 P0 — breaks funnel or tracking
1. No analytics/conversion tracking on the lead funnel — only Microsoft Clarity (behavioural). Lead submissions cannot be counted/attributed. Add GA4 (via GTM) + a `generate_lead`/`form_submit` event on the contact form (+ Ads conversion if running ads). Verify on staging.

### 🟠 P1 — perf / SEO / funnel console
1. High mobile TBT 1249ms on home → INP risk; defer/segment JS.
2. High mobile TBT 1519ms on product → INP risk; defer/segment JS.
3. Best-Practices < 90 on 3 page(s). Actionable: image-aspect-ratio, image-size-responsive.
4. SEO < 95 on 3 page(s). Actionable: crawlable-anchors.

### 🟡 P2 — minor / likely no action
1. LCP (mobile) 2.47s on home is near the 2.5s limit — monitor.
2. 1 link flagged but benign (Cloudflare email-obfuscation / CF-blocked). Documented, no action.
3. `robots-txt`: robots.txt 'error' is typically the `Content-Signal` AI-opt-out directive Lighthouse doesn't recognise — likely intentional; verify then ignore.
4. `third-party-cookies`: Driven by Microsoft Clarity's cookies; unavoidable while Clarity is used. Informational.
5. `inspector-issues`: DevTools 'Issues' entry is the same third-party-cookie deprecation. Informational.

---
*Methodology (Cloudflare warm-up, devtools throttling, per-run fresh context, INP caveat) documented in the skill's `references/methodology.md`. Config locked in `scripts/config.mjs`.*
