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
await page.evaluate(() => window.__cmix.getState().dismissHint());

const changeRange = async (index, value) => {
  await page.evaluate(({ index, value }) => {
    const input = document.querySelectorAll('input[type="range"]')[index];
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    setter.call(input, String(value));
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }, { index, value });
};

await changeRange(0, 100);
await sleep(120);
const increasing = await page.evaluate(() => window.__cmix.getState().pouring);
if (increasing !== 'orangeJuice') throw new Error(`增加用量未触发倾倒：${increasing}`);
await page.screenshot({ path: '/tmp/cmix-pour-increase.png' });

await changeRange(0, 50);
await sleep(60);
const decreasing = await page.evaluate(() => window.__cmix.getState().pouring);
if (decreasing !== null) throw new Error(`减少用量仍在倾倒：${decreasing}`);
await page.screenshot({ path: '/tmp/cmix-pour-decrease.png' });

const samples = [
  { index: 1, key: 'espresso', value: 40 },
  { index: 2, key: 'syrup', value: 20 },
  { index: 3, key: 'water', value: 70 },
  { index: 4, key: 'sparkling', value: 70 },
];
for (const sample of samples) {
  await page.evaluate(() => {
    const s = window.__cmix.getState();
    s.set({ orangeJuice: 60, espresso: 0, syrup: 0, water: 0, sparkling: 0 });
    s.setPouring(null);
  });
  await changeRange(sample.index, sample.value);
  await sleep(120);
  const active = await page.evaluate(() => window.__cmix.getState().pouring);
  if (active !== sample.key) throw new Error(`${sample.key} 未触发对应倾倒：${active}`);
  await page.screenshot({ path: `/tmp/cmix-pour-${sample.key}.png` });
}

await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
await page.reload({ waitUntil: 'networkidle0' });
await page.waitForFunction(() => window.__cmix?.getState().reducedMotion === true);

await browser.close();
if (errors.length) throw new Error(`浏览器错误：${errors.join('\n')}`);
console.log('倾倒方向与减量行为通过');
