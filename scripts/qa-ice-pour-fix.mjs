import puppeteer from 'puppeteer-core';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/**
 * QA：冰块类型切换转换 + 倾斜管口抛物线水流
 * 自给自足：脚本内拉起 vite（5199），结束时杀掉。
 * 截图输出到 qa-shots/：
 *   ice-a1-cube.png      整冰加冰（切换前）
 *   ice-a2-crushed.png   整冰 → 碎冰（应全部变为小碎冰，无整冰残留）
 *   ice-b1-crushed.png   碎冰加冰（切换前）
 *   ice-b2-cube.png      碎冰 → 整冰（应出现大整冰，碎冰不残留）
 *   pour-c1..c3.png      倒水过程连拍（倾斜管口 + 平滑抛物线 + 末端溅开）
 */

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const SHOTS = `${ROOT}qa-shots`;
mkdirSync(SHOTS, { recursive: true });
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// —— 拉起 dev server（detached + 杀整个进程组，避免 vite 孙进程变孤儿） ——
const server = spawn('npx', ['vite', '--port', '5199', '--strictPort'], {
  cwd: ROOT,
  stdio: 'ignore',
  detached: true,
});
const cleanup = () => { try { process.kill(-server.pid, 'SIGTERM'); } catch { try { server.kill('SIGTERM'); } catch {} } };
process.on('exit', cleanup);

// 等端口就绪
let up = false;
for (let i = 0; i < 60; i++) {
  try {
    const res = await fetch('http://localhost:5199/');
    if (res.ok) { up = true; break; }
  } catch {}
  await sleep(500);
}
if (!up) { cleanup(); throw new Error('vite 启动超时'); }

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
await page.goto('http://localhost:5199/', { waitUntil: 'networkidle0' });
await page.waitForFunction(() => window.__cmix);
await page.evaluate(() => window.__cmix.getState().dismissHint());

const setRecipe = (patch) => page.evaluate((p) => window.__cmix.getState().set(p), patch);

// ============ (a) 整冰加冰 → 切换碎冰 ============
await setRecipe({ orangeJuice: 170, espresso: 0, syrup: 0, water: 0, sparkling: 0, ice: 90, iceType: 'cube', pulp: 'none' });
await sleep(1600);
await page.screenshot({ path: `${SHOTS}/ice-a1-cube.png` });
await setRecipe({ iceType: 'crushed' });
await sleep(1100);
await page.screenshot({ path: `${SHOTS}/ice-a2-crushed.png` });

// ============ (b) 碎冰加冰 → 切换整冰 ============
await setRecipe({ iceType: 'crushed', ice: 90 });
await sleep(1400);
await page.screenshot({ path: `${SHOTS}/ice-b1-crushed.png` });
await setRecipe({ iceType: 'cube' });
await sleep(1100);
await page.screenshot({ path: `${SHOTS}/ice-b2-cube.png` });

// ============ (c) 倒水过程连拍（倾斜管口 + 抛物线） ============
await page.evaluate(() => {
  const s = window.__cmix.getState();
  s.set({ orangeJuice: 150, espresso: 0, ice: 40, iceType: 'cube', pourSpeed: 'normal' });
});
await sleep(1500);
await page.evaluate(() => {
  const s = window.__cmix.getState();
  s.set({ espresso: 35 });
  s.setPouring('espresso'); // 直接驱动 store，绕过 UI 的 550ms 自动停止
});
await sleep(360);
await page.screenshot({ path: `${SHOTS}/pour-c1.png` });
await sleep(420);
await page.screenshot({ path: `${SHOTS}/pour-c2.png` });
await sleep(450);
await page.screenshot({ path: `${SHOTS}/pour-c3.png` });
await page.evaluate(() => window.__cmix.getState().setPouring(null));

await browser.close();
cleanup();
if (errors.length) throw new Error(`浏览器错误：${errors.join('\n')}`);
console.log('QA 完成，截图已输出到 qa-shots/：ice-a1/a2, ice-b1/b2, pour-c1..c3');
