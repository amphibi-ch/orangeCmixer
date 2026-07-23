import { detectAchievements, LIGHTEST_PHOTO_BG } from '../src/lib/achievements.ts';
import { evaluateRecipe } from '../src/lib/scoring.ts';
import { DEFAULT_RECIPE } from '../src/types.ts';

const photo = { exposure: 1, bg: '#2a1608' };

const scenarios = [
  {
    name: '无咖啡无橙汁',
    recipe: { ...DEFAULT_RECIPE, sparkling: 100 },
    photo,
    expected: ['blasphemy'],
  },
  {
    name: '白背景过曝',
    recipe: { ...DEFAULT_RECIPE, orangeJuice: 150, espresso: 30, ice: 80, pourSpeed: 'slow' },
    photo: { exposure: 1.6, bg: LIGHTEST_PHOTO_BG },
    expected: ['a1_flash'],
  },
  {
    name: '气泡橙汁',
    recipe: { ...DEFAULT_RECIPE, orangeJuice: 140, sparkling: 100 },
    photo,
    expected: ['fanta_sea'],
  },
  {
    name: '总液量溢杯',
    recipe: { ...DEFAULT_RECIPE, orangeJuice: 240, espresso: 60, water: 80 },
    photo,
    expected: ['table_service'],
  },
  {
    name: '糖浆超过 15ml',
    recipe: { ...DEFAULT_RECIPE, orangeJuice: 150, espresso: 30, syrup: 20 },
    photo,
    expected: ['syrup_board'],
  },
  {
    name: '高分成功配方',
    recipe: {
      ...DEFAULT_RECIPE,
      orangeJuice: 150,
      espresso: 30,
      syrup: 5,
      ice: 80,
      pourSpeed: 'slow',
    },
    photo,
    expected: ['no_notes'],
  },
  {
    name: '成就可以叠加',
    recipe: { ...DEFAULT_RECIPE, sparkling: 100 },
    photo: { exposure: 1.6, bg: LIGHTEST_PHOTO_BG },
    expected: ['blasphemy', 'a1_flash'],
  },
  {
    name: '普通过曝不算 A1 高闪',
    recipe: { ...DEFAULT_RECIPE, orangeJuice: 150, espresso: 30 },
    photo: { exposure: 1.8, bg: '#2a1608' },
    excluded: ['a1_flash'],
  },
  {
    name: '白背景正常曝光也不算 A1 高闪',
    recipe: { ...DEFAULT_RECIPE, orangeJuice: 150, espresso: 30 },
    photo: { exposure: 1, bg: LIGHTEST_PHOTO_BG },
    excluded: ['a1_flash'],
  },
];

let pass = 0;
for (const scenario of scenarios) {
  const evaluation = evaluateRecipe(scenario.recipe);
  const ids = detectAchievements(scenario.recipe, scenario.photo, evaluation).map(({ id }) => id);
  const hasExpected = (scenario.expected ?? []).every((id) => ids.includes(id));
  const excludesForbidden = (scenario.excluded ?? []).every((id) => !ids.includes(id));
  const ok = hasExpected && excludesForbidden;
  if (ok) pass += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${scenario.name}: ${ids.join(', ') || 'none'}`);
}

console.log(`\n${pass}/${scenarios.length} 通过`);
process.exit(pass === scenarios.length ? 0 : 1);
