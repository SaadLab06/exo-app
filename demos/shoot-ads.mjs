import { chromium } from '../audits/exosquelette/.tooling/node_modules/playwright/index.mjs';
import { readFileSync } from 'node:fs';

const sidebar = readFileSync('E:/Saad/exo/demos/sidebar-ad.html', 'utf8');
const popup   = readFileSync('E:/Saad/exo/demos/popup-ad.html', 'utf8');
const skel = '<div style="height:13px;background:#eef1f6;border-radius:6px;margin:10px 0"></div>';

// Representative site font (real site inherits its own; preview approximates it)
const fontHead = '<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Exo+2:wght@400;700;800&display=swap" rel="stylesheet">';

// Sidebar ad shown next to a blog article
const sidebarPage = `<!doctype html><meta charset="utf8">${fontHead}
<body style="margin:0;font-family:'Exo 2',Arial;background:#f5f7fa;padding:26px">
<div style="max-width:980px;margin:auto;display:grid;grid-template-columns:1fr 320px;gap:28px">
  <div><h2 style="font-size:22px">Comment choisir son exosquelette industriel</h2>
  ${skel.repeat(10)}</div>
  <aside>${sidebar}</aside>
</div></body>`;

// Popup ad shown over a dimmed catalog
const popupPage = `<!doctype html><meta charset="utf8">${fontHead}
<body style="margin:0;font-family:'Exo 2',Arial;background:#fff">
<div style="filter:blur(2px);padding:26px"><h2>Exosquelettes — Industriel & artisan</h2>
<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:16px;margin-top:14px">
${'<div style="border:1px solid #e3e8ef;border-radius:12px;height:230px;background:#eef2f7"></div>'.repeat(4)}</div></div>
<div style="position:fixed;inset:0;background:rgba(7,12,18,.55);display:grid;place-items:center">
  <div style="position:relative;background:#fff;border-radius:16px;box-shadow:0 30px 70px rgba(0,0,0,.4)">
    <span style="position:absolute;top:8px;right:14px;color:#fff;font:700 22px Arial;z-index:2">×</span>
    ${popup}
  </div>
</div></body>`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1040, height: 620 }, deviceScaleFactor: 2 });

await page.setContent(sidebarPage, { waitUntil: 'networkidle' });
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: 'E:/Saad/exo/demos/preview-sidebar.png' });

await page.setContent(popupPage, { waitUntil: 'networkidle' });
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: 'E:/Saad/exo/demos/preview-popup.png' });

await browser.close();
console.log('OK: preview-sidebar.png + preview-popup.png');
