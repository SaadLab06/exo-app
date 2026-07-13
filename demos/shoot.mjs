import { chromium } from '../audits/exosquelette/.tooling/node_modules/playwright/index.mjs';
import { pathToFileURL } from 'node:url';

const file = pathToFileURL('E:/Saad/exo/demos/ad-placements-demo.html').href;
const outDir = 'E:/Saad/exo/demos';

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2 });
await page.goto(file, { waitUntil: 'networkidle' });

// full page
await page.screenshot({ path: `${outDir}/demo-full.png`, fullPage: true });

// each placement section
const n = await page.$$eval('section.emp', els => els.length);
for (let i = 0; i < n; i++) {
  const el = (await page.$$('section.emp'))[i];
  await el.scrollIntoViewIfNeeded();
  await el.screenshot({ path: `${outDir}/demo-${i + 1}.png` });
}

await browser.close();
console.log(`OK: demo-full.png + ${n} section PNGs written to ${outDir}`);
