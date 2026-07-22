/**
 * 视觉验证截图：
 *  - 各阶段截图（mixing/photo 四构图/sending/sns）
 *  - 倒入过程逐帧（每 0.8s 一帧）验证水流与晕染动画真实存在且逐帧变化
 *  分组：success（慢倒咖啡）/ coffee-first / violent+stir / syrup-heavy / soda-heavy
 * 运行：node scripts/shots.mjs（需 dev server 在 5199）
 */
import puppeteer from 'puppeteer-core';

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: 'new',
  args: ['--no-sandbox'],
});
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 800 });
page.on('pageerror', (e) => console.log('PAGEERROR', String(e)));
await page.goto('http://localhost:5199', { waitUntil: 'networkidle0' });
await page.waitForFunction(() => window.__cmix);
await sleep(1200);
await page.evaluate(() => window.__cmix.getState().dismissHint());

const setRecipe = (r) => page.evaluate((rr) => window.__cmix.getState().set(rr), r);
const reset = () =>
  page.evaluate(() => {
    const s = window.__cmix.getState();
    s.reset();
  });

/** 缓慢倒入 key：total ml 分 ms 毫秒倒完，期间持续 pouring */
async function pour(key, total, ms) {
  await page.evaluate(
    ({ key, total, ms }) => {
      const s = window.__cmix.getState();
      s.setPouring(key);
      const steps = Math.max(1, Math.round(ms / 150));
      let i = 0;
      const iv = setInterval(() => {
        i++;
        const cur = window.__cmix.getState().recipe;
        window.__cmix.getState().set({ [key]: Math.round((cur[key] || 0) + total / steps) });
        if (i >= steps) {
          clearInterval(iv);
          window.__cmix.getState().setPouring(null);
        }
      }, 150);
    },
    { key, total, ms },
  );
}

/** 倒 espresso 并抓 4 帧（0.8s 间隔） */
async function pourFrames(tag, espressoMl, ms) {
  const p = pour('espresso', espressoMl, ms);
  for (let f = 1; f <= 4; f++) {
    await sleep(800);
    await page.screenshot({ path: `/tmp/cmix-frame-${tag}-${f}.png` });
  }
  await p;
  await sleep(1600);
  await page.screenshot({ path: `/tmp/cmix-frame-${tag}-final.png` });
}

// —— 组1：成功配方，慢倒咖啡 ——
await setRecipe({ orangeJuice: 150, syrup: 5, ice: 80, pourSpeed: 'slow', coffeeLast: true, stirred: false, sparkling: 0, water: 0, espresso: 0, pulp: 'little' });
await sleep(1500);
await page.screenshot({ path: '/tmp/cmix-shot-mixing.png' });
await pourFrames('success', 30, 3200);

// —— 组2：咖啡先倒，再倒橙汁穿透 ——
await reset();
await sleep(600);
await setRecipe({ pourSpeed: 'normal', coffeeLast: false, ice: 70 });
await page.evaluate(() => window.__cmix.getState().set({ espresso: 30 }));
await sleep(1200);
{
  const p = pour('orangeJuice', 150, 2400);
  for (let f = 1; f <= 4; f++) {
    await sleep(800);
    await page.screenshot({ path: `/tmp/cmix-frame-first-${f}.png` });
  }
  await p;
  await sleep(1500);
  await page.screenshot({ path: '/tmp/cmix-frame-first-final.png' });
}

// —— 组3：暴力倒入 + 搅拌 ——
await reset();
await sleep(600);
await setRecipe({ orangeJuice: 150, ice: 60, pourSpeed: 'violent', stirred: true, coffeeLast: true });
await sleep(1000);
await pourFrames('violent', 40, 2000);

// —— 组4：糖浆过多 ——
await reset();
await sleep(600);
await setRecipe({ orangeJuice: 180, espresso: 30, ice: 60, pourSpeed: 'normal' });
await sleep(800);
{
  const p = pour('syrup', 20, 2400);
  for (let f = 1; f <= 3; f++) {
    await sleep(800);
    await page.screenshot({ path: `/tmp/cmix-frame-syrup-${f}.png` });
  }
  await p;
  await sleep(1200);
  await page.screenshot({ path: '/tmp/cmix-frame-syrup-final.png' });
}

// —— 组5：soda 过多 ——
await reset();
await sleep(600);
await setRecipe({ orangeJuice: 120, espresso: 25, ice: 70, sparkling: 160 });
await sleep(2600);
await page.screenshot({ path: '/tmp/cmix-frame-soda-1.png' });
await sleep(1200);
await page.screenshot({ path: '/tmp/cmix-frame-soda-2.png' });

// —— 固定平视拍照 ——
await reset();
await sleep(600);
await setRecipe({ orangeJuice: 150, espresso: 30, syrup: 5, ice: 80, pourSpeed: 'slow', coffeeLast: true, sparkling: 0 });
await sleep(1800);
await page.evaluate(() => window.__cmix.getState().serve());
await sleep(1800);
await page.screenshot({ path: '/tmp/cmix-shot-photo.png' });

// —— SHOOT → SNS ——
await page.evaluate(() => window.__cmix.getState().startShutter());
await sleep(1100);
await page.screenshot({ path: '/tmp/cmix-shot-shutter.png' });
await sleep(1400);
await page.screenshot({ path: '/tmp/cmix-shot-sending.png' });
await page.waitForFunction(() => {
  const s = window.__cmix.getState();
  return s.post && s.visibleComments >= s.post.comments.length;
}, { timeout: 20000 });
await page.screenshot({ path: '/tmp/cmix-shot-sns.png' });

await browser.close();
console.log('shots saved');
