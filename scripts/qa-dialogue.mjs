import puppeteer from 'puppeteer-core';

const browser = await puppeteer.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: 'new',
  args: ['--no-sandbox'],
});
const page = await browser.newPage();
await page.goto('http://127.0.0.1:5199/', { waitUntil: 'networkidle0' });
await page.waitForFunction(() => window.__cmix);

const result = await page.evaluate(() => {
  const store = window.__cmix.getState();
  store.set({
    orangeJuice: 70,
    espresso: 90,
    syrup: 0,
    water: 0,
    sparkling: 0,
    ice: 70,
    iceType: 'cube',
    pulp: 'none',
    roast: 'medium',
    extraction: 'normal',
    pourSpeed: 'normal',
    stirred: false,
    coffeeLast: true,
    orangeType: 'sweet',
  });

  const samples = [];
  for (let i = 0; i < 160; i += 1) {
    store.shutterDone('data:image/png;base64,qa');
    samples.push(window.__cmix.getState().post.comments);
  }

  return {
    resultType: window.__cmix.getState().evaluation.result,
    validLengths: samples.every((comments) => comments.length >= 5 && comments.length <= 8),
    mixedCategories: samples.every((comments) =>
      ['main', 'extra', 'bystander'].every((kind) =>
        comments.some((comment) => comment.kind === kind),
      ),
    ),
    replyThreads: samples.filter((comments) => comments.some((comment) => comment.reply)).length,
    sample: samples.find((comments) => comments.some((comment) => comment.reply)),
  };
});

await browser.close();

if (result.resultType !== 'coffee_overload') {
  throw new Error(`测试配方分类异常：${result.resultType}`);
}
if (!result.validLengths || !result.mixedCategories) {
  throw new Error(`评论混抽结构异常：${JSON.stringify(result)}`);
}
if (result.replyThreads < 80 || result.replyThreads > 135) {
  throw new Error(`逆风回复链出现频率异常：${result.replyThreads}/160`);
}

console.log(JSON.stringify(result, null, 2));
