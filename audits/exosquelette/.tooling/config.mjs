// Locked audit configuration for exosquelette.fr (ticket EX-20).
// Reuse VERBATIM every run so dated reports diff cleanly. Edit only with sign-off.
export const SITE = "https://exosquelette.fr";

// Lighthouse — mobile + desktop. Rental page intentionally skipped (none exists; confirmed via Clarity URL set).
export const KEY_PAGES = [
  { id: "home",     url: "https://exosquelette.fr/" },
  { id: "category", url: "https://exosquelette.fr/categorie-produit/sport-loisir/" },
  { id: "product",  url: "https://exosquelette.fr/produit/dnsys-x1/" },
];

// Lead-gen funnel (contact form), in order. Confirmation is detected at runtime
// (Contact Form 7 typically shows an inline success message, not a URL change).
export const FUNNEL_PAGES = [
  { step: 1, id: "entry-product", url: "https://exosquelette.fr/produit/dnsys-x1/" },
  { step: 2, id: "lead-contact",  url: "https://exosquelette.fr/nous-contacter/" },
  // step 3 (confirmation) verified via wiring on the contact page — NO real submission to production.
];

// Tracking expectations: AUTO-DETECT on first run, then lock into baseline.json and diff.
// null => unknown/expected-to-be-learned. After first run, fill from baseline.
export const EXPECTED_TRACKING = {
  clarityTagId: null,    // clarity.ms/tag/<ID>
  analyticsId: null,     // G-XXXX / GTM-XXXX / UA-XXXX
  conversionSignal: null // e.g. wpcf7mailsent / generate_lead / AW-XXX conversion
};

export const THRESHOLDS = {
  perfMobile: 70, perfDesktop: 90, accessibility: 90, bestPractices: 90, seo: 95,
  LCP: 2500, CLS: 0.1, INP: 200, // ms / unitless
};

export const OUT_DAY = "2026-05-29"; // dated run folder
