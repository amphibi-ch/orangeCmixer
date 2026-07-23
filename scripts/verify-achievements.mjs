import {
  ALL_ENDINGS,
  DEFAULT_ACHIEVEMENT_PROGRESS,
  detectAchievements,
  detectMilestoneAchievements,
  LIGHTEST_PHOTO_BG,
  unlockAchievements,
} from '../src/lib/achievements.ts';
import { evaluateRecipe } from '../src/lib/scoring.ts';
import { DEFAULT_RECIPE } from '../src/types.ts';
import { useStore } from '../src/state/store.ts';
import { EMPTY_CUP_TITLES } from '../src/data/comments.ts';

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
    expected: ['perfect_serve'],
  },
  {
    name: '只有满杯冰',
    recipe: { ...DEFAULT_RECIPE, ice: 100 },
    photo,
    expected: ['on_the_rocks'],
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

const endingProgress = {
  ...DEFAULT_ACHIEVEMENT_PROGRESS,
  endings: [...ALL_ENDINGS],
};
const endingAchievement = detectMilestoneAchievements(endingProgress);
const firstUnlock = unlockAchievements(endingProgress, endingAchievement, '2026-01-01T00:00:00.000Z');
const secondUnlock = unlockAchievements(firstUnlock.progress, endingAchievement);
const milestoneOk =
  firstUnlock.newlyUnlocked.some(({ id }) => id === 'all_endings') &&
  secondUnlock.newlyUnlocked.length === 0;
console.log(`${milestoneOk ? 'PASS' : 'FAIL'}  全结局里程碑只解锁一次`);

useStore.setState({
  phase: 'mixing',
  locked: false,
  recipe: { ...DEFAULT_RECIPE },
  achievementProgress: { ...DEFAULT_ACHIEVEMENT_PROGRESS, unlocked: {}, endings: [] },
  achievementQueue: [],
});
for (let attempt = 1; attempt <= 9; attempt += 1) {
  useStore.getState().serve();
}
const blockedNineTimes =
  useStore.getState().phase === 'mixing' &&
  useStore.getState().achievementProgress.emptyServeAttempts === 9;
useStore.getState().serve();
const airServeUnlocked =
  useStore.getState().phase === 'serving' &&
  Boolean(useStore.getState().achievementProgress.unlocked.air_serve) &&
  useStore.getState().achievementQueue.some(({ id }) => id === 'air_serve');
const airServeOk = blockedNineTimes && airServeUnlocked;
console.log(`${airServeOk ? 'PASS' : 'FAIL'}  第 10 次空杯 SERVE 解锁发布能力`);

useStore.setState({
  phase: 'photo',
  locked: false,
  recipe: { ...DEFAULT_RECIPE },
  evaluation: evaluateRecipe(DEFAULT_RECIPE),
  photo: { light: -0.4, exposure: 1, bg: '#2a1608' },
  post: null,
});
useStore.getState().shutterDone('data:image/png;base64,empty-cup-qa');
const emptyPost = useStore.getState().post;
const emptyPostOk =
  Boolean(emptyPost) &&
  EMPTY_CUP_TITLES.includes(emptyPost.title) &&
  emptyPost.comments.length >= 5 &&
  emptyPost.comments.every(({ event }) => event === 'empty_cup');
console.log(`${emptyPostOk ? 'PASS' : 'FAIL'}  完全空杯只使用专属标题与评论`);

process.exit(pass === scenarios.length && milestoneOk && airServeOk && emptyPostOk ? 0 : 1);
