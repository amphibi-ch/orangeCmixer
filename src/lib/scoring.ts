import type { Evaluation, Recipe, ResultType, Scores } from '../types';

const clamp = (v: number, min = 0, max = 100) => Math.min(max, Math.max(min, v));

/**
 * 配方评分逻辑。
 * 不是简单的区间硬编码：加入顺序、倒入速度、冰量、冰型、烘焙、萃取、
 * 搅拌、气泡水、果肉都会进入 layerScore / flavorScore 的计算，
 * 失败类型按优先级链判定（比例失衡 > 风味失败 > 分层失败 > 表里不一）。
 */
export function evaluateRecipe(r: Recipe): Evaluation {
  const total = r.orangeJuice + r.espresso + r.syrup + r.water + r.sparkling;
  const sweetOJ = r.orangeType === 'sweet';

  // ---- 基础味谱 ----
  const sweetness = clamp(
    r.syrup * 3.2 + (sweetOJ ? r.orangeJuice * 0.12 : r.orangeJuice * 0.05) - r.sparkling * 0.04,
  );
  const acidity = clamp(
    r.orangeJuice * 0.18 + (sweetOJ ? 0 : 28) + (r.roast === 'light' ? 18 : 0) - r.syrup * 1.2,
  );
  const bitterness = clamp(
    r.espresso * 0.55 +
      (r.roast === 'dark' ? 18 : r.roast === 'medium' ? 6 : 0) +
      (r.extraction === 'over' ? 20 : 0) -
      r.syrup * 0.8,
  );

  // 融化水：碎冰融化快得多
  const melt = r.ice * (r.iceType === 'crushed' ? 0.35 : 0.12);
  const dilution = total + melt <= 0 ? 0 : clamp(((r.water + r.sparkling * 0.6 + melt) / (total + melt)) * 100);

  // ---- 分层分 ----
  let layer = 30;
  layer += r.ice * 0.35; // 冰是分层的托盘
  layer += r.pourSpeed === 'slow' ? 25 : r.pourSpeed === 'normal' ? 12 : -20;
  layer += r.coffeeLast ? 10 : -5;
  if (r.stirred) layer -= 45;
  if (r.sparkling > 60) layer -= (r.sparkling - 60) * 0.15; // 气泡搅动
  if (r.iceType === 'crushed' && r.ice > 50) layer -= 10; // 碎冰托不住咖啡
  if (r.water > 60) layer -= 8;
  if (r.ice < 25) layer -= 12; // 没有冰，咖啡直接砸进橙汁
  const layerScore = clamp(layer);

  // ---- 风味分 ----
  let flavor = 70;
  if (r.syrup < 3) flavor -= sweetOJ ? 6 : 28; // 酸橙汁不加糖＝自残
  if (r.syrup > 10) flavor -= (r.syrup - 10) * 2.2;
  if (acidity > 65) flavor -= (acidity - 65) * 1.0;
  if (bitterness > 55) flavor -= (bitterness - 55) * 0.9;
  if (dilution > 35) flavor -= (dilution - 35) * 0.9;
  if (r.orangeJuice < 100) flavor -= (100 - r.orangeJuice) * 0.25;
  if (r.espresso < 20) flavor -= (20 - r.espresso) * 0.8;
  if (r.espresso > 45) flavor -= (r.espresso - 45) * 0.9;
  if (
    r.orangeJuice >= 130 &&
    r.orangeJuice <= 180 &&
    r.espresso >= 25 &&
    r.espresso <= 40
  )
    flavor += 15; // 黄金比例奖励
  const flavorScore = clamp(flavor);

  // ---- 混乱度 ----
  let chaos = 0;
  if (r.pourSpeed === 'violent') chaos += 35;
  if (r.stirred) chaos += 25;
  if (r.pulp === 'lots') chaos += 15;
  if (r.sparkling > 120) chaos += 20;
  if (r.ice < 20) chaos += 10;
  chaos = clamp(chaos);

  // ---- 视觉分 ----
  const visualScore = clamp(
    layerScore * 0.6 +
      (r.ice > 30 ? 15 : 5) +
      (r.pulp === 'little' ? 8 : r.pulp === 'lots' ? 3 : 5) +
      (r.orangeJuice > 100 && r.espresso > 15 ? 12 : 4),
  );

  const scores: Scores = {
    layerScore,
    flavorScore,
    visualScore,
    sweetness,
    acidity,
    bitterness,
    dilution,
    chaos,
  };

  // ---- 结果判定（优先级链） ----
  let result: ResultType;
  if (r.espresso > 65 && r.orangeJuice < 90) result = 'coffee_overload';
  else if (r.orangeJuice > 200 && r.espresso < 20) result = 'orange_overload';
  else if (r.syrup > 15) result = 'too_sweet';
  else if (r.roast === 'dark' && r.extraction === 'over' && r.syrup < 8 && bitterness > 55)
    result = 'burnt_medicine';
  else if (r.sparkling > 120 && (r.pourSpeed === 'violent' || (r.iceType === 'crushed' && r.ice > 40)))
    result = 'bubble_chaos';
  else if (r.pulp === 'lots' && (r.stirred || r.pourSpeed === 'violent' || r.ice < 40))
    result = 'pulp_aquarium';
  else if (dilution > 45) result = 'watery';
  else if (acidity >= 60 && r.espresso >= 50 && r.syrup < 3) result = 'sour_bitter';
  else if (layerScore < 45) result = 'muddy_layer';
  else if (layerScore >= 70 && flavorScore < 50) result = 'pretty_but_bad';
  else if (layerScore >= 60 && flavorScore >= 60) result = 'success';
  else result = layerScore < 60 ? 'muddy_layer' : 'pretty_but_bad';

  return { ...scores, result, success: result === 'success' };
}
