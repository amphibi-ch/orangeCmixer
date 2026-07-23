/**
 * 端到端冒烟测试（puppeteer-core + 系统 Chrome）：
 * 调配→SERVE→固定平视拍照→SHOOT→真实截图→SNS 评论→REMIX。
 * 运行：node scripts/smoke.mjs（需 dev server 在 5199）
 */
import puppeteer from 'puppeteer-core';

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const BASE = process.env.SMOKE_URL || 'http://localhost:5199';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: 'new',
  args: ['--no-sandbox'],
});
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 800 });
const errors = [];
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
page.on('pageerror', (e) => errors.push(String(e)));

await page.goto(BASE, { waitUntil: 'networkidle0', timeout: 30000 });
await page.waitForFunction(() => window.__cmix, { timeout: 15000 });
await sleep(1200);

await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1 });
await sleep(180);
const mobileControls = await page.evaluate(() => {
  const panel = document.querySelector('.segments');
  const rows = [...document.querySelectorAll('.segments .seg-row')];
  const tops = rows.map((row) => Math.round(row.getBoundingClientRect().top));
  return {
    noHorizontalOverflow: panel ? panel.scrollWidth <= panel.clientWidth + 1 : false,
    verticalRows: tops.every((top, index) => index === 0 || top > tops[index - 1]),
    rowCount: rows.length,
  };
});
if (!mobileControls.noHorizontalOverflow || !mobileControls.verticalRows || mobileControls.rowCount !== 8) {
  throw new Error(`移动端分段控件布局异常：${JSON.stringify(mobileControls)}`);
}
console.log('移动端选项纵向排列 ✓');
await page.setViewport({ width: 1280, height: 800, deviceScaleFactor: 1 });
await sleep(180);

const helpInitial = await page.evaluate(() => ({
  trigger: document.querySelector('.help-trigger')?.textContent?.trim(),
  popover: document.querySelector('.help-popover'),
}));
if (helpInitial.trigger !== '?' || helpInitial.popover) {
  throw new Error('流程帮助初始状态异常');
}
await page.click('.help-trigger');
const helpText = await page.$eval('.help-popover', (el) => el.textContent?.replace(/\s+/g, ' ').trim());
if (helpText !== '调配 → 拍照 → 发布') throw new Error(`流程帮助文案异常：${helpText}`);
await page.click('.help-trigger');
console.log('极简流程帮助 ✓');

await page.evaluate(() => window.__cmix.getState().dismissHint());
await page.evaluate(() =>
  window.__cmix.getState().set({
    orangeJuice: 150, espresso: 30, syrup: 5, ice: 80,
    pourSpeed: 'slow', coffeeLast: true, stirred: false,
  }),
);
const ev = await page.evaluate(() => window.__cmix.getState().evaluation);
console.log(`evaluation: result=${ev.result} layer=${ev.layerScore.toFixed(0)} flavor=${ev.flavorScore.toFixed(0)}`);
if (ev.result !== 'success') throw new Error(`预期 success，实际 ${ev.result}`);
await sleep(600);

// 模拟倒入动画触发
await page.evaluate(() => {
  window.__cmix.getState().setPouring('espresso');
  setTimeout(() => window.__cmix.getState().setPouring(null), 900);
});
await sleep(1200);

await page.evaluate(() => window.__cmix.getState().serve());
await page.waitForFunction(() => window.__cmix.getState().phase === 'photo', { timeout: 5000 });
console.log('进入 photo 阶段 ✓');

const removedCameraUi = await page.evaluate(() => ({
  presets: document.querySelectorAll('.photo-presets button').length,
  phone: document.querySelectorAll('.phone-overlay').length,
  slice: document.querySelectorAll('[aria-label*="橙片"], .orange-slice').length,
  lid: document.querySelectorAll('.lid-assembly').length,
  straw: document.querySelectorAll('.straw-assembly').length,
}));
if (Object.values(removedCameraUi).some(Boolean)) {
  throw new Error(`拍照页仍有旧元素：${JSON.stringify(removedCameraUi)}`);
}
console.log('固定平视，机位/手机/橙片/杯盖/吸管均已移除 ✓');

await page.evaluate(() => window.__cmix.getState().startShutter());
await page.waitForFunction(() => ['sending', 'posting', 'comments'].includes(window.__cmix.getState().phase), { timeout: 12000 });
const photoLen = await page.evaluate(() => window.__cmix.getState().post?.photo?.length ?? 0);
console.log(`快门+真实截图 ✓ dataURL 长度=${photoLen}`);
if (photoLen < 5000) throw new Error('截图异常（dataURL 过短）');

await page.waitForFunction(
  () => {
    const s = window.__cmix.getState();
    return s.post && s.visibleComments >= s.post.comments.length;
  },
  { timeout: 20000 },
);
const summary = await page.evaluate(() => ({
  comments: window.__cmix.getState().post.comments.length,
  title: window.__cmix.getState().post.title,
}));
console.log(`SNS 帖子落位 ✓ 评论 ${summary.comments} 条全部刷出，标题「${summary.title}」`);
await page.screenshot({ path: '/tmp/cmix-sns.png' });

await page.evaluate(() => {
  window.__cmix.getState().remix();
  window.__cmix.getState().finishRemix();
});
const after = await page.evaluate(() => ({
  phase: window.__cmix.getState().phase,
  orange: window.__cmix.getState().recipe.orangeJuice,
  post: window.__cmix.getState().post,
}));
if (after.phase !== 'mixing' || after.orange !== 0 || after.post !== null) throw new Error('REMIX 未完整重置');
console.log('REMIX 完整重置 ✓');

const realErrors = errors.filter((e) => !e.includes('favicon') && !e.includes('AudioContext'));
if (realErrors.length) console.log('控制台错误（非致命）:', realErrors.slice(0, 5));
await browser.close();
console.log('\nSMOKE OK');
