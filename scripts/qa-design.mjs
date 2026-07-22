import puppeteer from 'puppeteer-core';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const browser = await puppeteer.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: 'new',
  args: ['--no-sandbox'],
});

const page = await browser.newPage();
const errors = [];
page.on('pageerror', (error) => errors.push(String(error)));
page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));

async function setSuccessfulRecipe() {
  await page.waitForFunction(() => window.__cmix);
  await page.evaluate(() => {
    const s = window.__cmix.getState();
    s.dismissHint();
    s.set({
      orangeJuice: 150,
      espresso: 30,
      syrup: 5,
      water: 0,
      sparkling: 0,
      ice: 80,
      iceType: 'cube',
      pourSpeed: 'slow',
      coffeeLast: true,
      stirred: false,
    });
  });
  await sleep(900);
}

await page.setViewport({ width: 1440, height: 960, deviceScaleFactor: 1 });
await page.goto('http://127.0.0.1:5199/', { waitUntil: 'networkidle0' });
await setSuccessfulRecipe();
await page.screenshot({ path: '/tmp/cmix-design-desktop.png' });

await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1 });
await page.reload({ waitUntil: 'networkidle0' });
await setSuccessfulRecipe();
await page.screenshot({ path: '/tmp/cmix-design-mobile.png' });

const mobile = await page.evaluate(() => {
  const buttons = [...document.querySelectorAll('button')].map((button) => {
    const r = button.getBoundingClientRect();
    return { label: button.textContent?.trim(), width: Math.round(r.width), height: Math.round(r.height) };
  });
  return {
    viewport: { width: innerWidth, height: innerHeight },
    bodyOverflowX: document.documentElement.scrollWidth > innerWidth,
    tinyButtons: buttons.filter((b) => b.width < 36 || b.height < 36),
  };
});

await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
await page.reload({ waitUntil: 'networkidle0' });
await setSuccessfulRecipe();
const reduced = await page.evaluate(() => window.__cmix.getState().reducedMotion);

await browser.close();
console.log(JSON.stringify({ mobile, reduced, errors }, null, 2));
