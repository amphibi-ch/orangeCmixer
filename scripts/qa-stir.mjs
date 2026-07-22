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

await page.setViewport({ width: 1440, height: 960, deviceScaleFactor: 1 });
await page.goto('http://127.0.0.1:5199/', { waitUntil: 'networkidle0' });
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
    coffeeLast: true,
    pourSpeed: 'slow',
    stirred: false,
  });
});
await sleep(1300);
await page.screenshot({ path: '/tmp/cmix-stir-before.png' });

const models = await page.evaluate(async () => {
  const { buildLiquidModel } = await import('/src/lib/liquid.ts');
  const s = window.__cmix.getState();
  const beforeRecipe = { ...s.recipe, stirred: false };
  const afterRecipe = { ...s.recipe, stirred: true };
  const before = buildLiquidModel(beforeRecipe, s.evaluation);
  s.set({ stirred: true });
  const next = window.__cmix.getState();
  const after = buildLiquidModel(afterRecipe, next.evaluation);
  return {
    before: { orangeH: before.orangeH, gradH: before.gradH, coffeeH: before.coffeeH, color: before.orange },
    after: { orangeH: after.orangeH, gradH: after.gradH, coffeeH: after.coffeeH, color: after.orange },
  };
});

const beforeHeight = models.before.orangeH + models.before.gradH + models.before.coffeeH;
const afterHeight = models.after.orangeH + models.after.gradH + models.after.coffeeH;
const colorDistance = Math.hypot(...models.after.color.map((value, index) => value - models.before.color[index]));
if (Math.abs(beforeHeight - afterHeight) > 0.001) throw new Error(`搅拌改变了液面高度：${beforeHeight} → ${afterHeight}`);
if (models.after.gradH !== 0 || models.after.coffeeH !== 0) throw new Error(`搅拌后仍保留分层：${JSON.stringify(models.after)}`);
if (colorDistance < 25) throw new Error(`搅拌后颜色变化不足：${colorDistance}`);

await sleep(160);
await page.screenshot({ path: '/tmp/cmix-stir-motion.png' });
await sleep(1250);
await page.screenshot({ path: '/tmp/cmix-stir-after.png' });

await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
await page.reload({ waitUntil: 'networkidle0' });
await page.waitForFunction(() => window.__cmix?.getState().reducedMotion === true);

await browser.close();
if (errors.length) throw new Error(`浏览器错误：${errors.join('\n')}`);
console.log(JSON.stringify({ sameHeight: true, layersRemoved: true, colorDistance: Math.round(colorDistance) }));
