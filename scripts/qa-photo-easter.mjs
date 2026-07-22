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
    orangeJuice: 0,
    espresso: 100,
    syrup: 0,
    water: 120,
    sparkling: 0,
    ice: 100,
    coffeeLast: true,
    stirred: false,
  });
});
await sleep(1400);
await page.screenshot({ path: '/tmp/cmix-water-coffee-color.png' });

await page.evaluate(() => {
  const s = window.__cmix.getState();
  s.set({ orangeJuice: 150, espresso: 30, syrup: 5, water: 0, sparkling: 0, ice: 80 });
  s.serve();
});
await page.waitForFunction(() => window.__cmix.getState().phase === 'photo', { timeout: 5000 });
await page.evaluate(() => window.__cmix.getState().setPhoto({ exposure: 1.8 }));
await sleep(350);
await page.screenshot({ path: '/tmp/cmix-photo-overexposed.png' });
await page.evaluate(() => window.__cmix.getState().startShutter());
await page.waitForFunction(() => ['sending', 'posting', 'comments'].includes(window.__cmix.getState().phase), { timeout: 12000 });
await page.waitForFunction(() => {
  const s = window.__cmix.getState();
  return s.post && s.visibleComments >= s.post.comments.length;
}, { timeout: 20000 });

const result = await page.evaluate(async () => {
  const s = window.__cmix.getState();
  const { OVEREXPOSED_TITLES } = await import('/src/data/comments.ts');
  return {
    issue: s.post?.photoIssue,
    commentsOnlyPhoto: s.post?.comments.every(
      (comment) => comment.kind === 'photo' || comment.kind === 'bystander',
    ),
    photoTitle: OVEREXPOSED_TITLES.includes(s.post?.title),
    badge: document.querySelector('.result-badge')?.textContent?.trim(),
  };
});
if (result.issue !== 'overexposed' || !result.commentsOnlyPhoto || !result.photoTitle) {
  throw new Error(`过曝彩蛋失败：${JSON.stringify(result)}`);
}
await page.screenshot({ path: '/tmp/cmix-sns-overexposed.png' });

await browser.close();
if (errors.length) throw new Error(`浏览器错误：${errors.join('\n')}`);
console.log(JSON.stringify(result));
