import puppeteer from 'puppeteer-core';

const browser = await puppeteer.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: 'new',
  args: ['--no-sandbox'],
});
const page = await browser.newPage();
await page.goto('http://127.0.0.1:5199/', { waitUntil: 'networkidle0' });
await page.waitForFunction(() => window.__cmix);

const result = await page.evaluate(async () => {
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

  store.set({
    orangeJuice: 140,
    espresso: 0,
    syrup: 0,
    water: 0,
    sparkling: 100,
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
  const fantaSamples = [];
  for (let i = 0; i < 60; i += 1) {
    store.shutterDone('data:image/png;base64,qa');
    fantaSamples.push(window.__cmix.getState().post.comments);
  }

  const [{ detectFailureEvents }, { evaluateRecipe }, { DEFAULT_RECIPE }] = await Promise.all([
    import('/src/state/store.ts'),
    import('/src/lib/scoring.ts'),
    import('/src/types.ts'),
  ]);
  const eventCases = [
    ['fanta_sea', { orangeJuice: 140, espresso: 0, sparkling: 100 }],
    ['stirred_mud', { stirred: true }],
    ['violent_pour', { pourSpeed: 'violent' }],
    ['no_ice', { ice: 0 }],
    ['crushed_ice_melt', { ice: 70, iceType: 'crushed' }],
    ['ice_overload', { ice: 95 }],
    ['overflow', { orangeJuice: 240, espresso: 50, water: 80 }],
    ['underfilled', { orangeJuice: 30, espresso: 20 }],
    ['waterlogged', { orangeJuice: 80, espresso: 20, water: 100 }],
    ['soda_volcano', { orangeJuice: 120, espresso: 30, sparkling: 150 }],
    ['pulp_heavy', { pulp: 'lots' }],
    ['burnt_overextract', { roast: 'dark', extraction: 'over' }],
    ['syrup_dominant', { syrup: 20 }],
    ['acid_clash', { orangeType: 'sour', roast: 'light', syrup: 0 }],
    ['coffee_dominant', { orangeJuice: 70, espresso: 90 }],
    ['orange_dominant', { orangeJuice: 220, espresso: 15 }],
    ['no_coffee', { orangeJuice: 150, espresso: 0 }],
    ['no_orange', { orangeJuice: 0, espresso: 40 }],
    [
      'beauty_trap',
      {
        orangeJuice: 160,
        orangeType: 'sour',
        roast: 'light',
        espresso: 30,
        ice: 100,
        pourSpeed: 'slow',
      },
    ],
  ];
  const eventBindings = eventCases.map(([expected, patch]) => {
    const recipe = { ...DEFAULT_RECIPE, orangeJuice: 150, espresso: 30, ice: 60, ...patch };
    const events = detectFailureEvents(recipe, evaluateRecipe(recipe));
    return { expected, events, matched: events.includes(expected) };
  });

  return {
    resultType: window.__cmix.getState().evaluation.result,
    validLengths: samples.every((comments) => comments.length >= 5 && comments.length <= 8),
    mixedCategories: samples.every((comments) =>
      ['main', 'extra', 'bystander'].every((kind) =>
        comments.some((comment) => comment.kind === kind),
      ),
    ),
    boundMainComments: samples.every((comments) =>
      comments.some((comment) => comment.kind === 'main' && comment.event === 'coffee_dominant'),
    ),
    fantaBound: fantaSamples.every((comments) =>
      comments.some((comment) => comment.kind === 'main' && comment.event === 'fanta_sea'),
    ),
    fantaLineSeen: fantaSamples.some((comments) =>
      comments.some((comment) => comment.text === 'Is this the real life, or is it Fanta sea?'),
    ),
    replyThreads: samples.filter((comments) => comments.some((comment) => comment.reply)).length,
    eventBindings,
    sample: samples.find((comments) => comments.some((comment) => comment.reply)),
  };
});

await browser.close();

if (result.resultType !== 'coffee_overload') {
  throw new Error(`测试配方分类异常：${result.resultType}`);
}
if (
  !result.validLengths ||
  !result.mixedCategories ||
  !result.boundMainComments ||
  !result.fantaBound ||
  !result.fantaLineSeen
) {
  throw new Error(`评论混抽结构异常：${JSON.stringify(result)}`);
}
if (!result.eventBindings.every(({ matched }) => matched)) {
  throw new Error(`细事件绑定异常：${JSON.stringify(result.eventBindings)}`);
}
if (result.replyThreads < 80 || result.replyThreads > 135) {
  throw new Error(`逆风回复链出现频率异常：${result.replyThreads}/160`);
}

console.log(JSON.stringify(result, null, 2));
