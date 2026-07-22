import type { Evaluation, Recipe } from '../types';
import { hex, lerp, type RGB } from './color';

/**
 * 2D 场景几何与液体模型（无 three 依赖）。
 * 逻辑坐标系：1200 × 700，杯子居中。
 */
export const STAGE = {
  W: 1200,
  H: 700,
  cx: 600, // 杯中心 x
  rimY: 150, // 杯口 y
  botY: 520, // 杯底内面 y
  baseY: 542, // 杯底外缘 y
  rimRx: 128, // 标准塑料杯上宽
  botRx: 98, // 标准塑料杯下窄
  tableY: 544, // 桌面紧贴杯底，避免悬空
  fullMl: 360, // 标准外带杯可视容量
  fullPx: 360, // 满杯液面距离卷边约 10px
};

export interface LiquidModel {
  totalMl: number;
  orangeMl: number;
  coffeeMl: number;
  orangeH: number; // px
  coffeeH: number;
  gradH: number;
  orange: RGB;
  coffee: RGB;
  muddy: boolean;
  opacity: number;
  pigment: number;
  dilute: number;
  overflowMl: number;
}

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

export function buildLiquidModel(recipe: Recipe, ev: Evaluation): LiquidModel {
  const coffeeMl = recipe.espresso;
  const orangeMl = recipe.orangeJuice + recipe.water + recipe.syrup + recipe.sparkling;
  const totalMl = coffeeMl + orangeMl;
  const hasPigmentedBase = recipe.orangeJuice > 0 || recipe.syrup > 0;

  // 冰的置换效应：整冰排液更明显；超过标准容量时由引擎绘制溢出。
  const iceEquivalent = (recipe.ice / 100) * (recipe.iceType === 'crushed' ? 38 : 64);
  const displacedMl = totalMl + iceEquivalent;
  const overflowMl = Math.max(0, displacedMl - STAGE.fullMl);
  const totalH = Math.min(displacedMl, STAGE.fullMl) * (STAGE.fullPx / STAGE.fullMl);
  let coffeeH = 0;
  let gradH = 0;
  let orangeH = 0;
  const mixRatio = 1 - ev.layerScore / 100;
  if (recipe.stirred && coffeeMl > 0 && orangeMl > 0) {
    // 搅拌后的液体成为单一综合色；总体高度仍严格等于 totalH。
    orangeH = totalH;
  } else if (coffeeMl <= 0) {
    orangeH = totalH;
  } else if (orangeMl <= 0) {
    // 纯浓缩不应凭空生成一层“橙汁过渡带”。
    coffeeH = totalH;
  } else {
    // 咖啡层厚度略加权，保证 30ml 也可读（约占液柱 15–22%）。
    coffeeH = Math.min((coffeeMl / Math.max(1, totalMl)) * totalH * 1.25, totalH * 0.35);
    // 渐变/浑浊带只存在于两种液体的交界处。
    if (!hasPigmentedBase) {
      // 咖啡进入清水时不存在一块有实体颜色的“底层”，应连续扩散至杯底。
      gradH = Math.max(0, totalH - coffeeH);
      orangeH = 0;
    } else {
      const gradBase = totalH > 4 ? Math.min(totalH - coffeeH, mixRatio * totalH * 0.9 + (recipe.stirred ? 27 : 0)) : 0;
      gradH = gradBase > 0 && gradBase < Math.min(coffeeH * 0.8, 22)
        ? Math.min(coffeeH * 0.8, 22)
        : gradBase;
      orangeH = Math.max(0, totalH - coffeeH - gradH);
    }
  }

  const dilute = ev.dilution / 100;
  // 高度与颜色分开计算：水/气泡水贡献体积，但不能继续被画成橙汁。
  const clearColor = lerp(
    hex('#bed7df'),
    hex('#d3edf1'),
    recipe.sparkling / Math.max(1, recipe.water + recipe.sparkling),
  );
  const syrupWeight = recipe.syrup * 6;
  const pigmentMass = recipe.orangeJuice * 1.4 + syrupWeight;
  const pigment = orangeMl > 0 ? clamp(pigmentMass / orangeMl, 0, 1) : 0;
  const coloredMass = recipe.orangeJuice + syrupWeight;
  const colored = coloredMass > 0
    ? lerp(hex('#dd7a24'), hex('#9e4109'), syrupWeight / coloredMass)
    : clearColor;
  let orange = lerp(clearColor, colored, pigment);
  if (recipe.orangeType === 'sour' && recipe.orangeJuice > 0) orange = lerp(orange, hex('#e28a2e'), 0.12);
  let coffee = hex(recipe.roast === 'light' ? '#6e4022' : recipe.roast === 'medium' ? '#472714' : '#2b150a');
  if (recipe.extraction === 'over') coffee = lerp(coffee, hex('#180b04'), 0.5);

  const muddy = (recipe.stirred || ev.layerScore < 45) && totalH > 4 && coffeeMl > 0 && orangeMl > 0;
  if (recipe.stirred) {
    const coffeeFraction = coffeeMl / Math.max(1, totalMl);
    orange = lerp(orange, coffee, clamp(0.36 + coffeeFraction * 1.4, 0.42, 0.82));
  } else if (muddy) {
    orange = lerp(orange, coffee, 0.45 + mixRatio * 0.2);
  }

  const opacity = orangeMl <= 0
    ? 0.92
    : clamp(0.17 + pigment * 0.75 + (recipe.syrup / Math.max(1, orangeMl)) * 0.28, 0.17, 0.94);

  return { totalMl, orangeMl, coffeeMl, orangeH, coffeeH, gradH, orange, coffee, muddy, opacity, pigment, dilute, overflowMl };
}

/** 已绘制舞台区域（设备像素）；缺省时退回整幅 canvas */
export interface CaptureRegion {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** 把 canvas 裁成 4:5 竖版并导出 dataURL；以杯为中心，在已绘制区域内取景，避免 letterbox 黑边 */
export function capture45(source: HTMLCanvasElement, quality = 0.92, exposure = 1, region?: CaptureRegion): string {
  const rw = region && region.w > 0 ? region.w : source.width;
  const rh = region && region.h > 0 ? region.h : source.height;
  const rx = region && region.w > 0 ? region.x : 0;
  const ry = region && region.h > 0 ? region.y : 0;
  const targetRatio = 4 / 5;
  let cw = rw;
  let ch = Math.round(cw / targetRatio);
  if (ch > rh) {
    ch = rh;
    cw = Math.round(ch * targetRatio);
  }
  const sx = Math.round(rx + (rw - cw) / 2);
  const sy = Math.round(ry + (rh - ch) / 2);
  const out = document.createElement('canvas');
  out.width = 800;
  out.height = 1000;
  const ctx = out.getContext('2d')!;
  ctx.filter = `brightness(${clamp(exposure, 0.5, 1.8)})`;
  ctx.drawImage(source, sx, sy, cw, ch, 0, 0, 800, 1000);
  return out.toDataURL('image/jpeg', quality);
}
