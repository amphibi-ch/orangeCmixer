import type { Evaluation, Recipe } from '../types';

export type AchievementTone = 'dark' | 'flash' | 'orange' | 'warning' | 'sweet' | 'clean';

export type AchievementId =
  | 'blasphemy'
  | 'a1_flash'
  | 'fanta_sea'
  | 'table_service'
  | 'syrup_board'
  | 'no_notes';

export interface Achievement {
  id: AchievementId;
  name: string;
  description: string;
  tone: AchievementTone;
}

export interface AchievementPhoto {
  exposure: number;
  bg: string;
}

interface AchievementRule extends Achievement {
  unlocks: (recipe: Recipe, photo: AchievementPhoto, evaluation: Evaluation) => boolean;
}

export const LIGHTEST_PHOTO_BG = '#f0e4d0';

const ACHIEVEMENT_RULES: AchievementRule[] = [
  {
    id: 'blasphemy',
    name: '一场亵渎',
    description: '美式与橙 C 双双缺席，只有杯子坚持出镜。',
    tone: 'dark',
    unlocks: (recipe) => recipe.espresso <= 5 && recipe.orangeJuice <= 5,
  },
  {
    id: 'a1_flash',
    name: 'A1高闪',
    description: '白底拉满曝光，细节集体升天。',
    tone: 'flash',
    unlocks: (_recipe, photo) =>
      photo.bg.toLowerCase() === LIGHTEST_PHOTO_BG && photo.exposure >= 1.55,
  },
  {
    id: 'fanta_sea',
    name: 'FANTA SEA',
    description: 'Is this the real life, or is it Fanta sea?',
    tone: 'orange',
    unlocks: (recipe) =>
      recipe.orangeJuice >= 60 && recipe.sparkling >= 40 && recipe.espresso <= 5,
  },
  {
    id: 'table_service',
    name: '桌面共享装',
    description: '360ml 之后，桌面正式加入品鉴。',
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
    name: '糖浆控股',
    description: '超过 15ml，它就开始拥有董事会席位。',
    tone: 'sweet',
    unlocks: (recipe) => recipe.syrup > 15,
  },
  {
    id: 'no_notes',
    name: 'NO NOTES',
    description: '比例、分层、味道都没给评论区留工作。',
    tone: 'clean',
    unlocks: (_recipe, _photo, evaluation) =>
      evaluation.success && evaluation.layerScore >= 90 && evaluation.flavorScore >= 80,
  },
];

export function detectAchievements(
  recipe: Recipe,
  photo: AchievementPhoto,
  evaluation: Evaluation,
): Achievement[] {
  return ACHIEVEMENT_RULES.filter((rule) => rule.unlocks(recipe, photo, evaluation)).map(
    ({ unlocks: _unlocks, ...achievement }) => achievement,
  );
}
