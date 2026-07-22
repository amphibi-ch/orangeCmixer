import puppeteer from 'puppeteer-core';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const browser = await puppeteer.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: 'new',
  args: ['--no-sandbox'],
});
const page = await browser.newPage();
await page.setViewport({ width: 1440, height: 960, deviceScaleFactor: 1 });
await page.goto('http://127.0.0.1:5199/', { waitUntil: 'networkidle0' });
await page.waitForFunction(() => window.__cmix);
await page.evaluate(() => {
  const s = window.__cmix.getState();
  s.dismissHint();
  s.set({
    orangeJuice: 240,
    espresso: 100,
    syrup: 25,
    water: 80,
    sparkling: 40,
    ice: 100,
    coffeeLast: true,
    stirred: false,
  });
});
await sleep(1200);
await page.screenshot({ path: '/tmp/cmix-cup-overflow.png' });

await page.evaluate(() => window.__cmix.getState().serve());
await page.waitForFunction(() => window.__cmix.getState().phase === 'photo', { timeout: 5000 });
await sleep(900);
await page.screenshot({ path: '/tmp/cmix-cup-photo.png' });

await browser.close();
console.log('ok');
