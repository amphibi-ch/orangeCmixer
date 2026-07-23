import type { Evaluation, Recipe, ResultType } from '../types';

export type AchievementTone = 'dark' | 'flash' | 'orange' | 'warning' | 'sweet' | 'clean';

export type AchievementId =
  | 'blasphemy'
  | 'a1_flash'
  | 'fanta_sea'
  | 'table_service'
  | 'syrup_board'
  | 'perfect_serve'
  | 'all_endings'
  | 'air_serve'
  | 'on_the_rocks';

export interface Achievement {
  id: AchievementId;
  code: string;
  name: string;
  description: string;
  criterion: string;
  tone: AchievementTone;
}

export interface AchievementPhoto {
  exposure: number;
  bg: string;
}

export interface AchievementProgress {
  unlocked: Partial<Record<AchievementId, string>>;
  endings: ResultType[];
  emptyServeAttempts: number;
  totalPosts: number;
}

interface MixAchievementRule extends Achievement {
  unlocks: (recipe: Recipe, photo: AchievementPhoto, evaluation: Evaluation) => boolean;
}

export const LIGHTEST_PHOTO_BG = '#f0e4d0';

export const ALL_ENDINGS = [
  'success',
  'muddy_layer',
  'sour_bitter',
  'too_sweet',
  'watery',
  'burnt_medicine',
  'pulp_aquarium',
  'bubble_chaos',
  'pretty_but_bad',
  'coffee_overload',
  'orange_overload',
] as const satisfies readonly ResultType[];

const MIX_ACHIEVEMENT_RULES: MixAchievementRule[] = [
  /*
   * 成就文案编辑指南：
   * name        解锁后公开的成就名
   * description 未解锁时显示的 hint，也是解锁 toast 的说明
   * criterion   解锁后才公开的准确达成条件
   * unlocks     真正用于判定是否解锁的规则
   */
  {
    id: 'blasphemy',
    code: 'A-01',
    name: '一场亵渎',
    description: '美式与橙 C 双双缺席，只有杯子坚持出镜。',
    criterion: '橙汁与浓缩均不超过 5ml 并成功发布',
    tone: 'dark',
    unlocks: (recipe) => recipe.espresso <= 5 && recipe.orangeJuice <= 5,
  },
  {
    id: 'a1_flash',
    code: 'A-02',
    name: '它死的时候是笑着的',
    description: '细节在天上欣慰地看着。',
    criterion: '最浅布景下，将曝光调至 1.55 以上',
    tone: 'flash',
    unlocks: (_recipe, photo) =>
      photo.bg.toLowerCase() === LIGHTEST_PHOTO_BG && photo.exposure >= 1.55,
  },
  {
    id: 'fanta_sea',
    code: 'A-03',
    name: 'FANTA SEA',
    description: 'Is this the real life, or is it Fanta sea?',
    criterion: '至少 60ml 橙汁、40ml 气泡水，几乎不加咖啡',
    tone: 'orange',
    unlocks: (recipe) =>
      recipe.orangeJuice >= 60 && recipe.sparkling >= 40 && recipe.espresso <= 5,
  },
  {
    id: 'table_service',
    code: 'A-04',
    name: '桌面共享装',
    description: '桌子品鉴中……',
    criterion: '液体总量超过杯子 360ml 容量',
    tone: 'warning',
    unlocks: (recipe) =>
      recipe.orangeJuice +
        recipe.espresso +
        recipe.syrup +
        recipe.water +
        recipe.sparkling >
      360,
  },
  {
    id: 'syrup_board',
    code: 'A-05',
    name: '糖浆控股',
    description: '超过一定含量，它就会开始拥有董事会席位。',
    criterion: '加入超过 15ml 糖浆',
    tone: 'sweet',
    unlocks: (recipe) => recipe.syrup > 15,
  },
  {
    id: 'perfect_serve',
    code: 'A-06',
    name: '橙C教主',
    description: '比例、分层、味道都无可挑剔。',
    criterion: '成功结局，分层不低于 90，风味不低于 80',
    tone: 'clean',
    unlocks: (_recipe, _photo, evaluation) =>
      evaluation.success && evaluation.layerScore >= 90 && evaluation.flavorScore >= 80,
  },
  {
    id: 'on_the_rocks',
    code: 'A-09',
    name: 'ON THE ROCKS',
    description: '配方里的 on the rocks，也许可以只剩 rocks.',
    criterion: '不加任何液体，将冰量调至 100% 后发布',
    tone: 'flash',
    unlocks: (recipe) =>
      recipe.orangeJuice +
        recipe.espresso +
        recipe.syrup +
        recipe.water +
        recipe.sparkling ===
        0 && recipe.ice === 100,
  },
];

const MILESTONE_ACHIEVEMENTS: Achievement[] = [
  /*
   * 里程碑成就没有单局 unlocks；名称、hint、条件仍按上面的三个字段修改。
   * 真正的判定集中在下方 detectMilestoneAchievements。
   */
  {
    id: 'all_endings',
    code: 'A-07',
    name: 'To all the haters',
    description: `一杯橙 C，见过了全部 ${ALL_ENDINGS.length} 张面孔。`,
    criterion: `抵达全部 ${ALL_ENDINGS.length} 种调配结局`,
    tone: 'clean',
  },
  {
    id: 'air_serve',
    code: 'A-08',
    name: '空气 mojito',
    description: '坚持不是美德，但它确实撬开了发布按钮。',
    criterion: '空杯状态下按下 SERVE 10 次',
    tone: 'dark',
  },
];

export const ACHIEVEMENT_CATALOG: Achievement[] = [
  ...MIX_ACHIEVEMENT_RULES.map(({ unlocks: _unlocks, ...achievement }) => achievement),
  ...MILESTONE_ACHIEVEMENTS,
].sort((a, b) => a.code.localeCompare(b.code));

export const DEFAULT_ACHIEVEMENT_PROGRESS: AchievementProgress = {
  unlocked: {},
  endings: [],
  emptyServeAttempts: 0,
  totalPosts: 0,
};

export function detectMixAchievements(
  recipe: Recipe,
  photo: AchievementPhoto,
  evaluation: Evaluation,
): Achievement[] {
  return MIX_ACHIEVEMENT_RULES.filter((rule) => rule.unlocks(recipe, photo, evaluation)).map(
    ({ unlocks: _unlocks, ...achievement }) => achievement,
  );
}

export function detectMilestoneAchievements(progress: AchievementProgress): Achievement[] {
  const ids: AchievementId[] = [];
  if (progress.endings.length >= ALL_ENDINGS.length) ids.push('all_endings');
  if (progress.emptyServeAttempts >= 10) ids.push('air_serve');
  return ids
    .map((id) => ACHIEVEMENT_CATALOG.find((achievement) => achievement.id === id))
    .filter((achievement): achievement is Achievement => Boolean(achievement));
}

export function unlockAchievements(
  progress: AchievementProgress,
  candidates: Achievement[],
  unlockedAt = new Date().toISOString(),
): { progress: AchievementProgress; newlyUnlocked: Achievement[] } {
  const newlyUnlocked = candidates.filter((achievement) => !progress.unlocked[achievement.id]);
  if (newlyUnlocked.length === 0) return { progress, newlyUnlocked };

  const unlocked = { ...progress.unlocked };
  newlyUnlocked.forEach((achievement) => {
    unlocked[achievement.id] = unlockedAt;
  });
  return { progress: { ...progress, unlocked }, newlyUnlocked };
}

export function achievementProgressLabel(
  achievement: Achievement,
  progress: AchievementProgress,
): string {
  if (progress.unlocked[achievement.id]) return 'UNLOCKED';
  if (achievement.id === 'all_endings') {
    return `${progress.endings.length} / ${ALL_ENDINGS.length} ENDINGS`;
  }
  if (achievement.id === 'air_serve') {
    return `${Math.min(progress.emptyServeAttempts, 10)} / 10 EMPTY SERVES`;
  }
  return 'LOCKED';
}

/** 兼容旧测试与引用。 */
export const detectAchievements = detectMixAchievements;
