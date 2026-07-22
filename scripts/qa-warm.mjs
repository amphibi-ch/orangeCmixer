/**
 * 暖调改版后自查：对三个界面各截一张图到 qa-shots/
 * 运行：先起 dev server（5199），再 node scripts/qa-warm.mjs
 */
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';

import { fileURLToPath } from 'node:url';

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const OUT = fileURLToPath(new URL('../qa-shots/', import.meta.url)) + '/';
mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-sandbox'] });
const page = await browser.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
await page.goto('http://localhost:5199/', { waitUntil: 'networkidle0' });
await page.waitForFunction(() => window.__cmix);
await sleep(1200);

// —— 1. 调配台 ——
await page.evaluate(() => {
  const s = window.__cmix.getState();
  s.dismissHint();
  s.set({ orangeJuice: 150, espresso: 30, syrup: 5, water: 0, sparkling: 0, ice: 80, iceType: 'cube', pourSpeed: 'slow', coffeeLast: true, stirred: false });
});
await sleep(1600);
await page.screenshot({ path: OUT + '01-mixing.png' });

// —— 2. 摄影棚 ——
await page.evaluate(() => window.__cmix.getState().serve());
await sleep(2000);
await page.screenshot({ path: OUT + '02-photo.png' });

// —— 3. C-GRAM 发帖页 ——
await page.evaluate(() => window.__cmix.getState().startShutter());
await page.waitForFunction(() => {
  const s = window.__cmix.getState();
  return s.post && s.visibleComments >= s.post.comments.length;
}, { timeout: 25000 });
await sleep(400);
await page.screenshot({ path: OUT + '03-sns.png' });

// 照片黑边检测：取帖子图四角附近像素均值，纯黑(<10)视为 letterbox 残留
const darkCorners = await page.evaluate(() => {
  const img = document.querySelector('.sns-photo');
  if (!img) return 'no-img';
  const c = document.createElement('canvas');
  c.width = img.naturalWidth; c.height = img.naturalHeight;
  const ctx = c.getContext('2d');
  ctx.drawImage(img, 0, 0);
  const probe = (x, y) => {
    const d = ctx.getImageData(x, y, 8, 8).data;
    let sum = 0;
    for (let i = 0; i < d.length; i += 4) sum += (d[i] + d[i + 1] + d[i + 2]) / 3;
    return Math.round(sum / (d.length / 4));
  };
  const w = c.width, h = c.height;
  return { tl: probe(2, 2), tr: probe(w - 10, 2), bl: probe(2, h - 10), br: probe(w - 10, h - 10), w, h };
});

// 斜体检测：中文内容不允许 italic
const italics = await page.evaluate(() =>
  [...document.querySelectorAll('*')]
    .filter((el) => /[一-鿿]/.test(el.textContent || '') && getComputedStyle(el).fontStyle === 'italic')
    .map((el) => el.className || el.tagName),
);

await browser.close();
console.log(JSON.stringify({ errors, darkCorners, italics }, null, 2));
console.log('shots saved to', OUT);
