import puppeteer from 'puppeteer-core';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const OUT = '/Users/eeltamer/project/0722-橙c美式/qa-shots';
const browser = await puppeteer.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: 'new',
  args: ['--no-sandbox'],
});
const page = await browser.newPage();
const errors = [];
page.on('pageerror', (error) => errors.push(String(error)));
page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));

await page.setViewport({ width: 1440, height: 960, deviceScaleFactor: 1.5 });
await page.goto('http://127.0.0.1:5199/', { waitUntil: 'networkidle0' });
await page.waitForFunction(() => window.__cmix);
await page.evaluate(() => {
  const s = window.__cmix.getState();
  s.dismissHint();
  s.set({ orangeJuice: 170, espresso: 45, syrup: 5, water: 0, sparkling: 0, ice: 60, coffeeLast: true, stirred: false });
});
await sleep(1200);

// 进入摄影棚：serve → serving → photo
await page.evaluate(() => window.__cmix.getState().serve());
await page.waitForFunction(() => window.__cmix.getState().phase === 'photo', { timeout: 5000 });

// 打灯进行中的一帧（约 0.45s，光锥半开、全场尚未提亮）
await sleep(450);
await page.screenshot({ path: `${OUT}/photostage-01-strike-mid.png` });

// 灯光就位后的稳定帧
await sleep(1400);
await page.screenshot({ path: `${OUT}/photostage-02-settled.png` });

// 灯光摆位向右 + 提高曝光：验证滑杆真实作用于顶光
await page.evaluate(() => window.__cmix.getState().setPhoto({ light: 0.85, exposure: 1.5 }));
await sleep(400);
await page.screenshot({ path: `${OUT}/photostage-03-light-right.png` });
await page.evaluate(() => window.__cmix.getState().setPhoto({ light: -0.4, exposure: 1 }));
await sleep(300);

// dock 控制台特写
const dockBox = await page.evaluate(() => {
  const r = document.querySelector('.dock').getBoundingClientRect();
  return { x: r.x, y: r.y, width: r.width, height: r.height };
});
await page.screenshot({ path: `${OUT}/photostage-04-dock-console.png`, clip: dockBox });

// EXIT 出口标识特写（舞台左上角，含上下文）
const exitBox = await page.evaluate(() => {
  const r = document.querySelector('.stage-exit').getBoundingClientRect();
  return { x: Math.max(0, r.x - 18), y: Math.max(0, r.y - 30), width: r.width + 130, height: r.height + 70 };
});
await page.screenshot({ path: `${OUT}/photostage-05-exit-sign.png`, clip: exitBox });

// 流程回归：EXIT 返回调配 → 再进棚 → 快门 → 发送
await page.click('.stage-exit');
await page.waitForFunction(() => window.__cmix.getState().phase === 'mixing', { timeout: 3000 });
await page.evaluate(() => window.__cmix.getState().serve());
await page.waitForFunction(() => window.__cmix.getState().phase === 'photo', { timeout: 5000 });
await sleep(1300);
await page.evaluate(() => window.__cmix.getState().startShutter());
await page.waitForFunction(() => ['sending', 'posting', 'comments'].includes(window.__cmix.getState().phase), { timeout: 12000 });
const finalPhase = await page.evaluate(() => window.__cmix.getState().phase);

await browser.close();
if (errors.length) throw new Error(`浏览器错误：${errors.join('\n')}`);
console.log(JSON.stringify({ ok: true, finalPhase }));
