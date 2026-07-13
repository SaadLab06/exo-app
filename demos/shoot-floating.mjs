import { chromium } from '../audits/exosquelette/.tooling/node_modules/playwright/index.mjs';
import { readFileSync } from 'node:fs';

const ad = readFileSync('E:/Saad/exo/demos/sidebar-ad-floating.html', 'utf8');
const font = '<link href="https://fonts.googleapis.com/css2?family=Exo+2:wght@400;700;800&display=swap" rel="stylesheet">';
const skel = '<div style="height:13px;background:#eef1f6;border-radius:6px;margin:11px 0"></div>';

const html = `<!doctype html><meta charset="utf8">${font}
<body style="margin:0;font-family:'Exo 2',Arial;background:#fff;padding:30px 60px">
  <h1 style="max-width:760px">Comment choisir son exosquelette industriel en 2026</h1>
  <div style="max-width:760px">${skel.repeat(16)}</div>
  ${ad}
</body>`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 760 }, deviceScaleFactor: 2 });
await page.setContent(html, { waitUntil: 'networkidle' });
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: 'E:/Saad/exo/demos/preview-floating.png' });
await browser.close();
console.log('OK: preview-floating.png');
