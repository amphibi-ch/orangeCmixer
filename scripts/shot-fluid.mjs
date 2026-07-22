import puppeteer from 'puppeteer-core';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const browser = await puppeteer.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: 'new',
  args: ['--no-sandbox'],
});
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 800 });
await page.goto('http://127.0.0.1:5199/', { waitUntil: 'networkidle0' });
await page.waitForFunction(() => window.__cmix);
await page.evaluate(() => {
  const s = window.__cmix.getState();
  s.dismissHint();
  s.set({ orangeJuice: 160, syrup: 5, ice: 70, pourSpeed: 'slow', coffeeLast: true });
});
await sleep(700);
await page.evaluate(() => {
  const s = window.__cmix.getState();
  s.set({ espresso: 35 });
  s.setPouring('espresso');
});
await sleep(420);
await page.screenshot({ path: '/tmp/cmix-fluid-pour.png' });
await sleep(620);
await page.evaluate(() => window.__cmix.getState().setPouring(null));
await sleep(900);
await page.screenshot({ path: '/tmp/cmix-fluid-settle.png' });
await browser.close();
console.log('ok');
