/**
 * 验收脚本：KIMI_PROMPT.md 第16节的 8 个场景。
 * 运行：npm run verify:scoring
 */
import { evaluateRecipe } from '../src/lib/scoring.ts';
import { DEFAULT_RECIPE } from '../src/types.ts';

const base = { ...DEFAULT_RECIPE };

const scenarios = [
  {
    name: '1. 橙汁150 + 浓缩30 + 糖浆5 + 80%冰 + 慢倒',
    recipe: { ...base, orangeJuice: 150, espresso: 30, syrup: 5, ice: 80, pourSpeed: 'slow', coffeeLast: true },
    expect: 'success',
  },
  {
    name: '2. 橙汁120 + 浓缩100(冷美式) + 水30 + 少冰 + 搅拌',
    recipe: { ...base, orangeJuice: 120, espresso: 100, water: 30, ice: 20, stirred: true, pourSpeed: 'normal' },
    expect: 'muddy_layer',
  },
  {
    name: '3. 偏酸橙汁150 + 浅烘浓缩60 + 无糖',
    recipe: { ...base, orangeJuice: 150, orangeType: 'sour', roast: 'light', espresso: 60, syrup: 0, ice: 50 },
    expect: 'sour_bitter',
  },
  {
    name: '4. 甜橙饮料180 + 糖浆20 + 浓缩30',
    recipe: { ...base, orangeJuice: 180, orangeType: 'sweet', syrup: 20, espresso: 30, ice: 60 },
    expect: 'too_sweet',
  },
  {
    name: '5. 橙汁80 + 水100 + 浓缩20 + 大量碎冰',
    recipe: { ...base, orangeJuice: 80, water: 100, espresso: 20, ice: 90, iceType: 'crushed' },
    expect: 'watery',
  },
  {
    name: '6. 橙汁70 + 浓缩90',
    recipe: { ...base, orangeJuice: 70, espresso: 90, ice: 60 },
    expect: 'coffee_overload',
  },
  {
    name: '7. 橙汁220 + 浓缩15',
    recipe: { ...base, orangeJuice: 220, espresso: 15, ice: 60 },
    expect: 'orange_overload',
  },
  {
    name: '8. 偏酸橙汁160 + 浅烘浓缩30 + 满杯冰 + 慢倒',
    recipe: { ...base, orangeJuice: 160, orangeType: 'sour', roast: 'light', espresso: 30, ice: 100, pourSpeed: 'slow', coffeeLast: true },
    expect: 'pretty_but_bad',
  },
];

let pass = 0;
for (const s of scenarios) {
  const ev = evaluateRecipe(s.recipe);
  const ok = ev.result === s.expect;
  if (ok) pass++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${s.name}`);
  console.log(
    `     期望=${s.expect} 实际=${ev.result} | layer=${ev.layerScore.toFixed(0)} flavor=${ev.flavorScore.toFixed(0)} dilution=${ev.dilution.toFixed(0)} acidity=${ev.acidity.toFixed(0)}`,
  );
}
console.log(`\n${pass}/${scenarios.length} 通过`);
process.exit(pass === scenarios.length ? 0 : 1);
