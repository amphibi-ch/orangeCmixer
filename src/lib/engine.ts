import type { Evaluation, Phase, Recipe } from '../types';
import type { PhotoState } from '../state/store';
import { STAGE, type LiquidModel } from './liquid';
import { hash, lerp, noise1, rgba, type RGB } from './color';
import { FluidField } from './fluidField';

/* ============================================================
 * 2D 液体动画引擎（Canvas 2D）
 * 截面：
 *  A. 状态：液柱高度 / 晕染墨团 / 波纹 / 气泡 / 果肉 / 冰 / 飞溅 / 搅拌涡流 / 拍照视差
 *  B. update：全部由当前配方参数驱动
 *  C. draw：纸张背景 → 桌面 → (杯内蒙版) 液体层/晕染/粒子 → 倒液水流
 * ============================================================ */

export interface Snap {
  recipe: Recipe;
  evaluation: Evaluation;
  model: LiquidModel;
  pouring: string | null;
  phase: Phase;
  photo: PhotoState;
  quality: number; // 0.5 低性能降档
  reduced: boolean;
  viewPadX?: number; // 画布比舞台宽时，两侧需延展绘制的前景/背景余量（舞台坐标 px）
  viewPadY?: number; // 纵向同理
}

interface Blot {
  x: number; y: number; r: number; targetR: number;
  seed: number; born: number; alpha: number;
  sink: number; spreadX: number; color: RGB; ink: boolean;
}
interface Ripple { x: number; y: number; r: number; alpha: number; speed: number }
interface Bubble { x: number; y: number; r: number; vy: number; seed: number }
interface PulpP { x: number; y: number; r: number; seed: number; wall: boolean }
interface IceCube { x: number; y: number; rot: number; vr: number; s: number; seed: number; vy: number; vx: number }
interface Splash { x: number; y: number; vx: number; vy: number; life: number; r: number; color: RGB }
interface Foam { dx: number; r: number; seed: number }

interface CompCur {
  rimRy: number; surfRy: number; rot: number; shiftY: number; tableDy: number;
  zoom: number; ox: number; oy: number; tilt: number;
}

const { cx: CX, rimY: RIM_Y, botY: BOT_Y, rimRx: RIM_RX, botRx: BOT_RX, tableY: TABLE_Y, baseY: BASE_Y } = STAGE;
const PX_PER_ML = STAGE.fullPx / STAGE.fullMl;

const LIQ_COLOR: Record<string, RGB> = {
  orangeJuice: [221, 122, 36],
  espresso: [47, 23, 12],
  syrup: [138, 60, 10],
  water: [185, 214, 224],
  sparkling: [205, 232, 238],
};

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

export interface Engine {
  update: (dt: number, snap: Snap) => void;
  draw: (ctx: CanvasRenderingContext2D, snap: Snap) => void;
  comp: () => CompCur;
}

export function createEngine(): Engine {
  let t = 0;
  const fluid = new FluidField();
  const h = { o: 0, g: 0, c: 0 }; // 当前液柱高度（px，向 model 收敛）
  let blots: Blot[] = [];
  let ripples: Ripple[] = [];
  let bubbles: Bubble[] = [];
  let pulps: PulpP[] = [];
  let ices: IceCube[] = [];
  let splashes: Splash[] = [];
  let foams: Foam[] = [];
  const pour = { key: null as string | null, since: -10, lastEnd: -10, lastKey: '', px: CX, startAmount: 0, tilt: 20 * (Math.PI / 180) };
  let lastIceType: Recipe['iceType'] | null = null;
  let depress = 0;
  let depressX = CX;
  let swirl = 0;
  let bubbleAcc = 0;
  let blotAcc = 0;
  let foamAcc = 0;
  let spill = 0;
  let lastStirred = false;
  let stirImpulse = 0;
  // 摄影棚顶光入场记时：-1 表示顶光尚未打下
  let photoEnterAt = -1;
  let lastPhase: Phase | null = null;
  const compCur: CompCur = { rimRy: 2.5, surfRy: 1.5, rot: 0, shiftY: 0, tableDy: 0, zoom: 1, ox: 0, oy: 0, tilt: 0 };

  /* ---------------- 液面 ---------------- */
  function surfaceY(x: number, snap: Snap): number {
    const base = BOT_Y - (h.o + h.g + h.c);
    const a = snap.reduced ? 0.4 : 1;
    let y =
      base +
      1.5 * a * Math.sin((x - CX) / 38 + t * 1.25) +
      0.8 * a * Math.sin((x - CX) / 17 - t * 2.1) +
      2.0 * Math.pow(Math.abs(x - CX) / RIM_RX, 6); // 弯月面：杯壁微上扬
    const dx = (x - depressX) / 26;
    y += depress * Math.exp(-dx * dx);
    return y;
  }
  const rxAt = (y: number) => {
    const k = clamp((y - RIM_Y) / (BOT_Y - RIM_Y), 0, 1);
    return RIM_RX + (BOT_RX - RIM_RX) * k;
  };

  /* ---------------- update ---------------- */
  function update(dt: number, snap: Snap) {
    t += dt;
    const { model, recipe } = snap;
    const q = snap.quality;

    // 顶光入场编舞记时：仅在跨入 photo 的瞬间触发一次；离开摄影棚即复位
    if (snap.phase === 'photo' && lastPhase !== 'photo') photoEnterAt = t;
    if (snap.phase === 'mixing' || snap.phase === 'serving') photoEnterAt = -1;
    lastPhase = snap.phase;

    // 搅拌只在切换瞬间注入一次动量；状态保持期间不会永远旋转。
    if (recipe.stirred && !lastStirred) stirImpulse = snap.reduced ? 0 : 2.8;
    if (!recipe.stirred) stirImpulse = 0;
    lastStirred = recipe.stirred;
    swirl += (stirImpulse - swirl) * (1 - Math.exp(-dt * 5.2));
    stirImpulse *= Math.exp(-dt * 1.65);

    // 总液量与内部层次分别收敛：搅拌只能重排颜色，不能改变液面高度。
    const currentTotalH = h.o + h.g + h.c;
    const targetTotalH = model.orangeH + model.gradH + model.coffeeH;
    const volumeK = snap.reduced ? 1 : 1 - Math.exp(-dt * 6);
    const nextTotalH = currentTotalH + (targetTotalH - currentTotalH) * volumeK;
    const layerK = snap.reduced ? 1 : 1 - Math.exp(-dt * (recipe.stirred ? 5.2 : 2.6));
    h.o += (model.orangeH - h.o) * layerK;
    h.g += (model.gradH - h.g) * layerK;
    h.c += (model.coffeeH - h.c) * layerK;
    const distributedH = h.o + h.g + h.c;
    if (distributedH > 0.0001) {
      const preserveVolume = nextTotalH / distributedH;
      h.o *= preserveVolume;
      h.g *= preserveVolume;
      h.c *= preserveVolume;
    }
    const spillTarget = clamp(model.overflowMl / 90, 0, 1);
    spill += (spillTarget - spill) * (1 - Math.exp(-dt * (spillTarget > spill ? 4.5 : 0.8)));

    // 倒液状态
    if (snap.pouring && pour.key !== snap.pouring) {
      pour.key = snap.pouring;
      pour.since = t;
      pour.px = CX - 24 + hash(t * 7.7) * 48;
      // 管口整体向左倾斜（顶部偏左、出口朝杯心），每次倾倒取 17°–28° 内的随机角
      pour.tilt = (17 + hash(t * 3.3) * 11) * (Math.PI / 180);
      const amount = recipe[snap.pouring as keyof Recipe];
      pour.startAmount = typeof amount === 'number' ? amount : 0;
      depressX = pour.px;
    }
    if (!snap.pouring && pour.key) {
      pour.lastEnd = t;
      pour.lastKey = pour.key;
      pour.key = null;
      const current = recipe[pour.lastKey as keyof Recipe];
      const cancelledByDecrease = typeof current === 'number' && current < pour.startAmount;
      if (cancelledByDecrease) {
        // 减量是直接编辑内容物：清除倾倒残留，只保留液面向目标高度的收敛。
        splashes = [];
        ripples = [];
        depress = 0;
      } else if (!snap.reduced) {
        // 正常结束倾倒时，才保留两颗很小的尾滴。
        const col = LIQ_COLOR[pour.lastKey] || LIQ_COLOR.water;
        for (let i = 0; i < 2; i++) {
          splashes.push({
            x: pour.px - 5 + hash(t + i) * 10,
            y: surfaceY(pour.px, snap) - 56 - i * 27,
            vx: (hash(i * 3.3 + t) - 0.5) * 12,
            vy: 34 + i * 20,
            life: 0.72,
            r: 1.7 - i * 0.35,
            color: col,
          });
        }
      }
    }

    const pouringNow = pour.key;
    const violent = recipe.pourSpeed === 'violent';
    const speedF = violent ? 2.2 : recipe.pourSpeed === 'slow' ? 0.6 : 1;

    // 落点凹陷与波纹
    if (pouringNow) {
      depress = Math.min(depress + dt * 26 * speedF, violent ? 10 : 5);
      if (Math.floor(t * 8) !== Math.floor((t - dt) * 8)) {
        ripples.push({ x: pour.px, y: surfaceY(pour.px, snap), r: 4, alpha: 0.5, speed: violent ? 130 : 80 });
      }
      if (violent && Math.random() < dt * 14 * q) {
        const col = LIQ_COLOR[pouringNow] || LIQ_COLOR.water;
        splashes.push({
          x: pour.px + (Math.random() - 0.5) * 30,
          y: surfaceY(pour.px, snap) - 2,
          vx: (Math.random() - 0.5) * 90,
          vy: -60 - Math.random() * 80,
          life: 1,
          r: 1.6 + Math.random() * 1.6,
          color: col,
        });
      }
    } else {
      depress *= Math.exp(-dt * 3.2);
    }

    // 晕染墨团：倒入液体时生成（espresso 是主视觉）
    if (pouringNow && h.o + h.g + h.c > 10) {
      blotAcc += dt * (violent ? 14 : recipe.pourSpeed === 'slow' ? 6 : 9) * q;
      while (blotAcc >= 1) {
        blotAcc -= 1;
        const ink = pouringNow === 'espresso';
        const coffeeFirst = !recipe.coffeeLast && ink;
        blots.push({
          x: pour.px + (hash(t * 3.1) - 0.5) * 24,
          y: surfaceY(pour.px, snap) + 6,
          r: 3,
          targetR: ink ? (violent ? 34 : 24) : 16,
          seed: hash(t * 13.7) * 100,
          born: t,
          alpha: ink ? 0.85 : 0.5,
          sink: ink ? (violent || coffeeFirst || recipe.ice < 25 ? 16 : 3.5) : 8,
          spreadX: recipe.pourSpeed === 'slow' && ink ? 2.2 : 1.2,
          color: LIQ_COLOR[pouringNow] || LIQ_COLOR.water,
          ink,
        });
      }
    }
    const liquidMid = BOT_Y - (h.o + h.g + h.c) / 2;
    blots = blots.filter((b) => b.alpha > 0.03);
    for (const b of blots) {
      b.r += (b.targetR - b.r) * (1 - Math.exp(-dt * 0.9));
      // 核心停留、外缘缓慢卷曲扩散
      b.x += noise1(b.seed + t * 0.35) * dt * 6 * b.spreadX;
      b.y += b.sink * dt * (0.5 + 0.5 * noise1(b.seed * 2 + t * 0.5));
      b.y = Math.min(b.y, BOT_Y - 12);
      // 完成后保留轻微内部运动，不突然静止；
      // 分层好的配方：墨团向上汇入顶部咖啡层（"凝聚成层"而不是消失成线）
      const age = t - b.born;
      if (recipe.stirred) b.alpha -= dt * 0.82;
      const merges = snap.evaluation.layerScore >= 60 && b.ink;
      if (merges && age > 0.8) {
        const zoneY = BOT_Y - (h.o + h.g) - h.c * 0.4;
        b.y += (zoneY - b.y) * (1 - Math.exp(-dt * 2.2));
        b.alpha -= dt * 0.45;
      } else if (age > 2.2) b.alpha -= dt * (b.ink && !snap.evaluation.success ? 0.04 : 0.1);
      // 搅拌涡流：绕杯中心旋转下卷
      if (swirl > 0.05) {
        const dx = b.x - CX;
        const dy = b.y - liquidMid;
        const ang = swirl * dt * 0.9;
        b.x = CX + dx * Math.cos(ang) - dy * Math.sin(ang) * 0.4;
        b.y = liquidMid + dx * Math.sin(ang) * 0.4 + dy * Math.cos(ang);
      }
    }
    if (blots.length > 34) blots.splice(0, blots.length - 34);

    // 持久二维速度场：倾倒直接注入染料和动量，分层/搅拌参数改变流场。
    fluid.update({
      dt,
      time: t,
      recipe,
      evaluation: snap.evaluation,
      model,
      pouring: pouringNow,
      pourX: pour.px,
      surfaceY: BOT_Y - (h.o + h.g + h.c),
      swirl,
      reduced: snap.reduced,
    });

    // 气泡：杯底与冰缘生成，上升，液面破裂
    if (recipe.sparkling > 0 && h.o + h.c > 8) {
      bubbleAcc += dt * (recipe.sparkling / 180) * 20 * q;
      while (bubbleAcc >= 1) {
        bubbleAcc -= 1;
        const fromIce = ices.length > 0 && Math.random() < 0.4;
        const src = fromIce ? ices[Math.floor(Math.random() * ices.length)] : null;
        bubbles.push({
          x: src ? src.x + (Math.random() - 0.5) * src.s : CX + (Math.random() - 0.5) * (rxAt(BOT_Y) * 1.4),
          y: src ? src.y : BOT_Y - 8,
          r: 0.8 + Math.random() * 2.2,
          vy: 0,
          seed: Math.random() * 100,
        });
      }
    }
    const surfAt = (x: number) => BOT_Y - (h.o + h.g + h.c);
    bubbles = bubbles.filter((b) => b.y > surfAt(b.x) + 3);
    for (const b of bubbles) {
      b.vy = 14 + b.r * 16;
      b.y -= b.vy * dt;
      b.x += noise1(b.seed + t * 2) * dt * 8;
      if (b.y - surfAt(b.x) < 8) {
        b.r *= 1 - dt * 4;
        if (b.r < 0.7 && Math.random() < dt * 8) ripples.push({ x: b.x, y: surfAt(b.x), r: 2, alpha: 0.25, speed: 40 });
      }
    }
    if (bubbles.length > 90 * q) bubbles.splice(0, bubbles.length - Math.floor(90 * q));

    // 果肉
    const pulpTarget = recipe.pulp === 'lots' ? 34 : recipe.pulp === 'little' ? 12 : 0;
    while (pulps.length < pulpTarget * q)
      pulps.push({
        x: CX + (Math.random() - 0.5) * 100,
        y: BOT_Y - Math.random() * Math.max(20, h.o),
        r: 1.6 + Math.random() * 2.6,
        seed: Math.random() * 100,
        wall: recipe.pulp === 'lots' && Math.random() < 0.25,
      });
    if (pulps.length > pulpTarget * q) pulps.length = Math.floor(pulpTarget * q);
    for (const p of pulps) {
      if (p.wall) {
        p.x += (CX - rxAt(p.y) * Math.sign(CX - p.x) * 0.92 - p.x) * dt; // 黏附杯壁
      } else {
        p.x += noise1(p.seed + t * 0.4) * dt * 5;
        p.y += noise1(p.seed * 2 + t * 0.3) * dt * 3 + (recipe.pulp === 'lots' ? dt * 2 : 0); // 过多下沉堆积
      }
      if (swirl > 0.05) {
        const dx = p.x - CX;
        p.x += -dx * 0 + (p.y - liquidMid) * -swirl * dt * 0.3;
        p.y += dx * swirl * dt * 0.3;
      }
      p.y = clamp(p.y, BOT_Y - Math.max(6, h.o) + 4, BOT_Y - 5);
      p.x = clamp(p.x, CX - rxAt(p.y) + 4, CX + rxAt(p.y) - 4);
    }

    // 冰型切换：杯中存量冰按新类型原地转换尺寸（保留位置/姿态/沉浮状态），
    // 数量差异交由下面的目标数量逻辑补齐/截断 —— 整冰↔碎冰转换不多不少。
    if (recipe.iceType !== lastIceType) {
      for (const ice of ices) {
        ice.s = recipe.iceType === 'crushed' ? 15 + hash(ice.seed + 4.9) * 10 : 36 + hash(ice.seed + 4.9) * 16;
      }
      lastIceType = recipe.iceType;
    }
    // 冰块
    const iceTarget =
      recipe.iceType === 'cube'
        ? recipe.ice > 0
          ? 2 + Math.round((recipe.ice / 100) * 2)
          : 0
        : Math.round((recipe.ice / 100) * 11 * q);
    const ICE_SIDES = [-1, 1, -0.68, 0.68, -0.42, 0.42]; // 两侧分布，中央留走廊
    while (ices.length < iceTarget) {
      const i = ices.length;
      const side = ICE_SIDES[i % ICE_SIDES.length];
      ices.push({
        x: CX + side * (58 + hash(i * 3.7) * 24),
        y: BOT_Y - 30 - hash(i * 5.1) * Math.max(30, h.o + h.c - 40),
        rot: hash(i * 7.7) * Math.PI,
        vr: (hash(i * 9.3) - 0.5) * 0.4,
        s: recipe.iceType === 'crushed' ? 15 + hash(i * 4.9) * 10 : 36 + hash(i * 4.9) * 16,
        seed: hash(i * 11.7) * 100,
        vy: 0,
        vx: 0,
      });
    }
    if (ices.length > iceTarget) ices.length = iceTarget;
    for (const ice of ices) {
      const floatY = surfAt(ice.x) + ice.s * 0.58 + (ice.seed % 1) * 13;
      ice.vy += (floatY - ice.y) * dt * 4;
      ice.vy *= Math.exp(-dt * 2);
      ice.y += ice.vy * dt + Math.sin(t * 1.4 + ice.seed) * dt * 2.2;
      ice.x += ice.vx * dt;
      ice.vx *= Math.exp(-dt * 2);
      ice.rot += ice.vr * dt * (recipe.iceType === 'crushed' ? 2 : 1);
      if (swirl > 0.05) ice.rot += swirl * dt * 0.6;
      ice.x = clamp(ice.x, CX - rxAt(ice.y) + ice.s * 0.5, CX + rxAt(ice.y) - ice.s * 0.5);
    }
    // 倒液冲击：冰块轻碰
    if (pouringNow && Math.random() < dt * (violent ? 8 : 3)) {
      const ice = ices[Math.floor(Math.random() * ices.length)];
      if (ice && Math.abs(ice.x - pour.px) < 46) {
        ice.vx += (ice.x - pour.px > 0 ? 1 : -1) * (violent ? 34 : 14);
        ice.vy -= 10;
      }
    }

    // 波纹/飞溅
    ripples = ripples.filter((r) => r.alpha > 0.02);
    for (const r of ripples) {
      r.r += r.speed * dt;
      r.alpha -= dt * 0.7;
    }
    splashes = splashes.filter((s) => s.life > 0);
    for (const s of splashes) {
      s.vy += 320 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.life -= dt * 1.6;
      if (s.y > surfaceY(s.x, snap) && s.vy > 0) s.life = 0;
    }

    // 泡沫（soda 多 / 暴力）
    const foamTarget = recipe.sparkling > 90 || (violent && recipe.sparkling > 30) ? 16 : 0;
    foamAcc += dt * 2;
    while (foams.length < foamTarget && foamAcc >= 0.2) {
      foamAcc -= 0.2;
      foams.push({ dx: (Math.random() - 0.5) * 100, r: 2 + Math.random() * 3.4, seed: Math.random() * 10 });
    }
    if (foams.length > foamTarget) foams.splice(0, foams.length - foamTarget);

  }

  /* ---------------- 基本形状 ---------------- */
  function blobPath(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, seed: number, wob = 0.28, n = 10, sx = 1, sy = 1) {
    ctx.beginPath();
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2;
      const rr = r * (1 + wob * noise1(seed + i * 2.3));
      const px = x + Math.cos(a) * rr * sx;
      const py = y + Math.sin(a) * rr * sy;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }

  function glassClip(ctx: CanvasRenderingContext2D) {
    ctx.beginPath();
    ctx.moveTo(CX - RIM_RX, RIM_Y - 4);
    ctx.lineTo(CX - BOT_RX, BOT_Y - 16);
    ctx.quadraticCurveTo(CX - BOT_RX, BOT_Y, CX - BOT_RX + 16, BOT_Y);
    ctx.lineTo(CX + BOT_RX - 16, BOT_Y);
    ctx.quadraticCurveTo(CX + BOT_RX, BOT_Y, CX + BOT_RX, BOT_Y - 16);
    ctx.lineTo(CX + RIM_RX, RIM_Y - 4);
    ctx.closePath();
    ctx.clip();
  }

  function cupOuterPath(ctx: CanvasRenderingContext2D) {
    const wall = 4;
    ctx.beginPath();
    ctx.moveTo(CX - RIM_RX - wall, RIM_Y + 1);
    ctx.lineTo(CX - BOT_RX - wall, BASE_Y - 12);
    ctx.quadraticCurveTo(CX - BOT_RX - wall, BASE_Y, CX - BOT_RX + 10, BASE_Y + 1);
    ctx.lineTo(CX + BOT_RX - 10, BASE_Y + 1);
    ctx.quadraticCurveTo(CX + BOT_RX + wall, BASE_Y, CX + BOT_RX + wall, BASE_Y - 12);
    ctx.lineTo(CX + RIM_RX + wall, RIM_Y + 1);
  }

  /** 无品牌标准塑料杯：以断续折射和薄壁压线表达材质，不使用霓虹描边。 */
  function drawCupShell(ctx: CanvasRenderingContext2D, light: number) {
    const wall = 4;
    const lightShift = light * 18;
    ctx.save();

    cupOuterPath(ctx);
    ctx.closePath();
    const body = ctx.createLinearGradient(CX - RIM_RX, 0, CX + RIM_RX, 0);
    body.addColorStop(0, 'rgba(214,235,250,0.07)');
    body.addColorStop(0.22, 'rgba(255,255,255,0.015)');
    body.addColorStop(0.72, 'rgba(151,195,231,0.025)');
    body.addColorStop(1, 'rgba(208,232,249,0.065)');
    ctx.fillStyle = body;
    ctx.fill();

    cupOuterPath(ctx);
    ctx.strokeStyle = 'rgba(221,239,252,0.72)';
    ctx.lineWidth = 1.65;
    ctx.stroke();

    // 卷边保持极窄，和液面共享同一平视透视。
    ctx.beginPath();
    ctx.ellipse(CX, RIM_Y, RIM_RX + 10, 3.1, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(232,245,253,0.075)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(238,248,255,0.86)';
    ctx.lineWidth = 1.55;
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(CX, RIM_Y + 1.2, RIM_RX + 1, 1.25, 0, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(129,178,218,0.34)';
    ctx.lineWidth = 0.9;
    ctx.stroke();

    // 断续高光比完整发光轮廓更接近薄塑料折射。
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(250,253,255,0.70)';
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(CX - RIM_RX + 13 + lightShift, RIM_Y + 22);
    ctx.quadraticCurveTo(CX - RIM_RX + 8 + lightShift, RIM_Y + 92, CX - RIM_RX + 17 + lightShift, RIM_Y + 155);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(245,252,255,0.42)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(CX - BOT_RX + 10 + lightShift, BASE_Y - 96);
    ctx.quadraticCurveTo(CX - BOT_RX + 9 + lightShift, BASE_Y - 52, CX - BOT_RX + 17 + lightShift, BASE_Y - 26);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(113,172,219,0.28)';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(CX + RIM_RX - 14 + lightShift * 0.35, RIM_Y + 40);
    ctx.quadraticCurveTo(CX + RIM_RX - 12 + lightShift * 0.35, RIM_Y + 198, CX + BOT_RX - 16 + lightShift * 0.35, BASE_Y - 55);
    ctx.stroke();

    // 量产杯的轻微容量刻线，仅靠近杯壁，不形成新的图形中心。
    ctx.strokeStyle = 'rgba(213,234,249,0.30)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 4; i++) {
      const y = RIM_Y + 126 + i * 48;
      const rx = rxAt(y);
      ctx.beginPath();
      ctx.moveTo(CX + rx - 15, y);
      ctx.lineTo(CX + rx - 4, y);
      ctx.stroke();
    }

    // 杯底压塑结构与接触线。
    ctx.beginPath();
    ctx.moveTo(CX - BOT_RX + 7, BOT_Y - 1);
    ctx.quadraticCurveTo(CX, BOT_Y + 7, CX + BOT_RX - 7, BOT_Y - 1);
    ctx.strokeStyle = 'rgba(220,239,251,0.48)';
    ctx.lineWidth = 1.15;
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(CX, BASE_Y - 1, BOT_RX * 0.82, 3.2, 0, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(225,242,252,0.34)';
    ctx.stroke();
    ctx.restore();
  }

  /* ---------------- draw ---------------- */
  function draw(ctx: CanvasRenderingContext2D, snap: Snap) {
    const { model, recipe, photo } = snap;
    const inPhoto = snap.phase === 'serving' || snap.phase === 'photo' || snap.phase === 'shutter';

    // —— 暖调摄影棚：深棕黑底衬出橙色液体 ——
    // 背景/桌面按 viewPad 延展到画布边缘，避免宽屏两侧露出未绘制的平色带
    const padX = snap.viewPadX ?? 0;
    const padY = snap.viewPadY ?? 0;
    if (inPhoto) {
      ctx.fillStyle = photo.bg;
      ctx.fillRect(-padX, -padY, STAGE.W + padX * 2, STAGE.H + padY * 2);
      const vg = ctx.createRadialGradient(CX, 300, 45, CX, 330, 620);
      vg.addColorStop(0, 'rgba(255,196,140,0.20)');
      vg.addColorStop(0.5, 'rgba(150,88,40,0.10)');
      vg.addColorStop(1, 'rgba(10,5,2,0.40)');
      ctx.fillStyle = vg;
      ctx.fillRect(-padX, -padY, STAGE.W + padX * 2, STAGE.H + padY * 2);
    } else {
      ctx.fillStyle = '#160b04';
      ctx.fillRect(-padX, -padY, STAGE.W + padX * 2, STAGE.H + padY * 2);
      const halo = ctx.createRadialGradient(CX, 320, 18, CX, 350, 510);
      halo.addColorStop(0, 'rgba(255,140,64,0.28)');
      halo.addColorStop(0.48, 'rgba(150,72,24,0.20)');
      halo.addColorStop(1, 'rgba(22,11,4,0)');
      ctx.fillStyle = halo;
      ctx.fillRect(-padX, -padY, STAGE.W + padX * 2, STAGE.H + padY * 2);
    }

    // —— 桌面（含视差位移） ——
    ctx.save();
    ctx.translate(0, compCur.tableDy * 0.4);
    const tg = ctx.createLinearGradient(0, TABLE_Y, 0, STAGE.H);
    tg.addColorStop(0, inPhoto ? 'rgba(14,7,3,0.42)' : '#241307');
    tg.addColorStop(0.25, inPhoto ? 'rgba(11,5,2,0.58)' : '#1a0d05');
    tg.addColorStop(1, inPhoto ? 'rgba(6,3,1,0.78)' : '#0e0602');
    ctx.fillStyle = tg;
    ctx.fillRect(-padX, TABLE_Y, STAGE.W + padX * 2, STAGE.H - TABLE_Y + padY);
    ctx.fillStyle = 'rgba(255,196,148,0.15)';
    ctx.fillRect(-padX, TABLE_Y, STAGE.W + padX * 2, 1);
    // 杯底环境影与紧贴接触影共同建立重量。
    const sh = ctx.createRadialGradient(CX + compCur.ox * 0.5, BASE_Y + 5, 5, CX + compCur.ox * 0.5, BASE_Y + 5, 112);
    sh.addColorStop(0, 'rgba(2,1,0,0.68)');
    sh.addColorStop(0.42, 'rgba(96,48,16,0.16)');
    sh.addColorStop(1, 'rgba(2,1,0,0)');
    ctx.fillStyle = sh;
    ctx.beginPath();
    ctx.ellipse(CX + compCur.ox * 0.5, BASE_Y + 6, 112, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(2,1,0,0.62)';
    ctx.beginPath();
    ctx.ellipse(CX + compCur.ox * 0.5, BASE_Y + 2, BOT_RX * 0.66, 3.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // —— 杯体组变换（2.5D 视差） ——
    ctx.save();
    ctx.translate(CX + compCur.ox, BASE_Y + compCur.oy + compCur.shiftY);
    ctx.rotate(compCur.rot);
    ctx.scale(compCur.zoom, compCur.zoom);
    ctx.translate(-CX, -BASE_Y);

    ctx.save();
    glassClip(ctx);

    const surfBase = BOT_Y - (h.o + h.g + h.c);
    const hasLiquid = h.o + h.g + h.c > 4;

    if (hasLiquid) {
      // —— 下层：基底液（橙汁 / 水 / 糖浆 / 气泡水的实际综合色） ——
      const light = inPhoto ? photo.light : -0.4;
      const baseHighlight = lerp([232, 246, 249], [255, 200, 120], model.pigment);
      const baseShadow = lerp([116, 151, 166], [60, 30, 10], model.pigment);
      const og = ctx.createLinearGradient(CX - 80 + light * 40, 0, CX + 80 + light * 40, 0);
      og.addColorStop(0, rgba(model.orange, model.opacity * 0.82));
      og.addColorStop(0.5, rgba(lerp(model.orange, baseHighlight, 0.18), model.opacity));
      og.addColorStop(1, rgba(lerp(model.orange, baseShadow, 0.2), model.opacity * 0.92));
      ctx.fillStyle = og;
      ctx.beginPath();
      const oTop = BOT_Y - h.o;
      ctx.moveTo(CX - RIM_RX, oTop);
      for (let x = -RIM_RX; x <= RIM_RX; x += 8) ctx.lineTo(CX + x, oTop + 1.1 * Math.sin(x / 30 + t * 1.1));
      ctx.lineTo(CX + RIM_RX, BOT_Y + 4);
      ctx.lineTo(CX - RIM_RX, BOT_Y + 4);
      ctx.closePath();
      ctx.fill();

      // —— 渐变/浑浊带 ——
      if (h.g > 2) {
        const gTop = oTop - h.g;
        const overlap = Math.min(14, h.g * 0.22);
        const gg = ctx.createLinearGradient(0, gTop - overlap, 0, oTop + overlap);
        gg.addColorStop(0, rgba(model.coffee, 0.88));
        gg.addColorStop(0.2, rgba(lerp(model.coffee, model.orange, 0.18), 0.9));
        gg.addColorStop(0.78, rgba(lerp(model.coffee, model.orange, 0.82), 0.9));
        gg.addColorStop(1, rgba(model.orange, model.opacity));
        ctx.fillStyle = gg;
        ctx.fillRect(CX - RIM_RX, gTop - overlap, RIM_RX * 2, h.g + overlap * 2);
      }

      // —— 上层：浓缩（核心深棕 → 层底柔和琥珀过渡，边缘不规则） ——
      if (h.c > 2 && !model.muddy) {
        const cTop = surfBase;
        const cBot = oTop - h.g;
        const cg = ctx.createLinearGradient(0, cTop, 0, cBot);
        const amber = lerp(model.coffee, model.orange, 0.55);
        cg.addColorStop(0, rgba(lerp(model.coffee, [10, 5, 2], 0.25), 0.98));
        cg.addColorStop(0.55, rgba(model.coffee, 0.97));
        cg.addColorStop(0.85, rgba(lerp(model.coffee, amber, 0.5), 0.95));
        cg.addColorStop(1, rgba(amber, 0.9));
        ctx.fillStyle = cg;
        ctx.beginPath();
        ctx.moveTo(CX - RIM_RX, cTop - 2);
        ctx.lineTo(CX + RIM_RX, cTop - 2);
        ctx.lineTo(CX + RIM_RX, cBot);
        // 层底波浪边（柔和过渡，不是硬线）
        for (let x = RIM_RX; x >= -RIM_RX; x -= 8) {
          ctx.lineTo(CX + x, cBot + 2.2 * Math.sin(x / 22 + t * 0.7) + 1.2 * noise1(x * 0.06 + t * 0.3));
        }
        ctx.closePath();
        ctx.fill();
        // crema：顶面浅金棕薄层（细而克制，不盖住咖啡层）
        ctx.fillStyle = 'rgba(192,138,82,0.32)';
        ctx.beginPath();
        ctx.ellipse(CX, cTop + 1.5, rxAt(cTop) * 0.8, compCur.surfRy * 0.35 + 1, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // —— 持久流体场（替代旧版圆形墨团和静态渐变） ——
    fluid.draw(ctx, {
      model,
      surfaceY: surfBase,
      light: inPhoto ? photo.light : -0.35,
      // 曝光由整张 Canvas 统一处理，避免只有液体变亮而杯体和背景不变。
      exposure: 1,
    });

    // —— 果肉 ——
    for (const p of pulps) {
      ctx.fillStyle = `rgba(232,145,46,${0.5 + 0.2 * noise1(p.seed)})`;
      blobPath(ctx, p.x, p.y, p.r, p.seed, 0.4, 6, 1, 0.8);
      ctx.fill();
    }

    // —— 冰块（大体积、圆角、内部雾气；避免线框水晶感） ——
    for (const ice of ices) {
      ctx.save();
      ctx.translate(ice.x, ice.y);
      ctx.rotate(ice.rot);
      const s = ice.s;
      ctx.beginPath();
      ctx.roundRect(-s * 0.62, -s * 0.54, s * 1.24, s * 1.08, s * 0.16);
      const iceGradient = ctx.createLinearGradient(-s, -s, s, s);
      iceGradient.addColorStop(0, 'rgba(252,254,255,0.64)');
      iceGradient.addColorStop(0.42, 'rgba(181,216,241,0.27)');
      iceGradient.addColorStop(1, 'rgba(104,153,211,0.18)');
      ctx.fillStyle = iceGradient;
      ctx.fill();
      ctx.strokeStyle = 'rgba(244,250,255,0.62)';
      ctx.lineWidth = 0.9;
      ctx.stroke();
      // 透明内芯与顶缘折射。
      ctx.beginPath();
      ctx.roundRect(-s * 0.42, -s * 0.34, s * 0.78, s * 0.68, s * 0.2);
      ctx.fillStyle = 'rgba(241,248,252,0.10)';
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-s * 0.43, -s * 0.35);
      ctx.quadraticCurveTo(0, -s * 0.52, s * 0.39, -s * 0.32);
      ctx.strokeStyle = 'rgba(255,255,255,0.46)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(-s * 0.12, s * 0.08, s * 0.24, s * 0.17, -0.25, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(250,252,252,0.12)';
      ctx.fill();
      ctx.restore();
    }

    // —— 气泡 ——
    ctx.fillStyle = 'rgba(255,241,216,0.65)';
    for (const b of bubbles) {
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // —— 泡沫层 ——
    if (foams.length > 0 && hasLiquid) {
      for (const f of foams) {
        const fx = CX + f.dx;
        const fy = surfaceY(fx, snap) - 2 - (f.seed % 3);
        ctx.fillStyle = `rgba(255,244,224,${0.5 + 0.2 * Math.sin(t + f.seed)})`;
        ctx.beginPath();
        ctx.arc(fx, fy, f.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // —— 液面 ——
    if (hasLiquid) {
      ctx.beginPath();
      for (let x = -RIM_RX; x <= RIM_RX; x += 6) {
        const y = surfaceY(CX + x, snap);
        if (x === -RIM_RX) ctx.moveTo(CX + x, y);
        else ctx.lineTo(CX + x, y);
      }
      // 液面椭圆（TOP 构图可读）
      ctx.strokeStyle = 'rgba(255,250,240,0.5)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      if (compCur.surfRy > 10 && !model.muddy) {
        const surfaceLight = lerp([229, 244, 248], [255, 220, 160], model.pigment);
        ctx.fillStyle = rgba(h.c > 2 ? lerp(model.coffee, [192, 138, 82], 0.25) : lerp(model.orange, surfaceLight, 0.2), 0.85);
        ctx.beginPath();
        ctx.ellipse(CX, surfBase, rxAt(surfBase) * 0.96, compCur.surfRy, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      // 波纹
      for (const r of ripples) {
        ctx.strokeStyle = `rgba(255,250,240,${r.alpha})`;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.ellipse(r.x, r.y, r.r, r.r * 0.3, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // —— 飞溅/尾滴 ——
    for (const s of splashes) {
      ctx.fillStyle = rgba(s.color, clamp(s.life, 0, 1) * 0.85);
      ctx.beginPath();
      ctx.ellipse(s.x, s.y, s.r, s.r * 1.3, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore(); // glassClip

    drawCupShell(ctx, inPhoto ? photo.light : -0.35);

    // —— 满杯溢出：越过卷边、沿杯壁下坠，并在杯底形成可持续的小水洼。 ——
    if (spill > 0.015) {
      const spillColor = h.c > 6 ? lerp(model.coffee, model.orange, 0.32) : model.orange;
      const pulse = 0.5 + 0.5 * Math.sin(t * 3.1);
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      ctx.filter = 'blur(7px)';
      ctx.fillStyle = rgba(spillColor, 0.13 * spill);
      ctx.beginPath();
      ctx.ellipse(CX, BASE_Y + 9, 76 + spill * 82, 7 + spill * 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // 两道贴壁细流：窄、连续并带高光，避免离散椭圆像污渍。
      const drawRivulet = (side: -1 | 1, reach: number, phase: number) => {
        const wetColor = lerp(spillColor, [236, 151, 62], 0.42);
        const y0 = RIM_Y + 3;
        const y1 = Math.min(BASE_Y - 14, y0 + reach);
        const x0 = CX + side * (RIM_RX - 3);
        const x1 = CX + side * (rxAt(y1) + 1.5);
        const sway = Math.sin(t * 2.2 + phase) * 1.7;
        const stream = ctx.createLinearGradient(0, y0, 0, y1);
        stream.addColorStop(0, rgba(lerp(wetColor, [255, 220, 166], 0.28), 0.8));
        stream.addColorStop(0.62, rgba(wetColor, 0.64));
        stream.addColorStop(1, rgba(wetColor, 0.16));
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.bezierCurveTo(
          x0 + side * (3 + sway),
          y0 + reach * 0.24,
          x1 - side * (2 - sway),
          y0 + reach * 0.7,
          x1,
          y1,
        );
        ctx.strokeStyle = stream;
        ctx.lineWidth = 3.8 + spill * 2.4;
        ctx.lineCap = 'round';
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(x0 - side * 1.1, y0 + 2);
        ctx.quadraticCurveTo(x0 + side * 1.8, (y0 + y1) * 0.52, x1 - side * 0.7, y1 - 3);
        ctx.strokeStyle = `rgba(255,241,215,${0.22 + spill * 0.18})`;
        ctx.lineWidth = 0.85;
        ctx.stroke();

      };
      drawRivulet(-1, 78 + spill * 92 + pulse * 7, 0.4);
      drawRivulet(1, 106 + spill * 124 + pulse * 9, 2.1);

      // 杯沿上越过卷边的薄液桥。
      ctx.strokeStyle = rgba(lerp(spillColor, [255, 221, 170], 0.18), 0.58 + spill * 0.18);
      ctx.lineCap = 'round';
      ctx.lineWidth = 3.6 + spill * 1.5;
      ctx.beginPath();
      ctx.arc(CX - RIM_RX + 5, RIM_Y + 6, 7, Math.PI * 0.68, Math.PI * 1.58);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(CX + RIM_RX - 5, RIM_Y + 6, 7, -Math.PI * 0.58, Math.PI * 0.32);
      ctx.stroke();

      // 桌面水洼。
      const puddle = ctx.createRadialGradient(CX, BASE_Y + 8, 6, CX, BASE_Y + 8, 90 + spill * 65);
      puddle.addColorStop(0, rgba(spillColor, 0.3 * spill));
      puddle.addColorStop(0.55, rgba(spillColor, 0.13 * spill));
      puddle.addColorStop(1, rgba(spillColor, 0));
      ctx.fillStyle = puddle;
      ctx.beginPath();
      ctx.ellipse(CX, BASE_Y + 9, 88 + spill * 60, 8 + spill * 8, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // —— 倒液水流（杯外部分不裁切） ——
    if (pour.key && t - pour.since > 0.12) {
      drawStream(ctx, snap);
    }

    ctx.restore(); // 杯体组变换

    // —— 摄影棚顶光：进入 photo 时打灯，shutter 期间保持灯位 ——
    if (snap.phase === 'photo' || snap.phase === 'shutter') {
      drawSpotlight(ctx, snap, padX, padY);
    }
  }

  /* ---------------- 摄影棚顶光（入场编舞 + 常驻光位） ----------------
   * 编舞（约 1.05s，只播一次）：全场压暗 0.12s → 暖白顶光锥自舞台上沿外打下，
   * 光池在桌面摊开，四角 vignette 同步收暗，灯亮瞬间带一次钨丝式轻微闪烁。
   * 灯光滑杆 = 顶光摆位/倾斜（并继续驱动杯体高光方向）；
   * 曝光滑杆 = 灯光强度与光锥开口（画布整体 brightness 滤镜保持不变）。
   * ------------------------------------------------------------- */
  function drawSpotlight(ctx: CanvasRenderingContext2D, snap: Snap, padX: number, padY: number) {
    const age = photoEnterAt < 0 ? 99 : t - photoEnterAt;
    const raw = snap.reduced ? 1 : clamp((age - 0.12) / 0.93, 0, 1);
    const env = 1 - Math.pow(1 - raw, 2);
    // 钨丝灯点亮的一次性呼吸闪烁，约 0.6s 内衰减到稳定
    const flicker = snap.reduced ? 1 : 1 + 0.09 * Math.sin(age * 41) * Math.exp(-age * 5);
    const expK = clamp((snap.photo.exposure - 0.5) / 1.3, 0, 1);
    const I = (0.55 + 0.7 * expK) * env * flicker;
    const lean = snap.photo.light;
    const srcX = CX + lean * 230; // 灯位随灯光滑杆左右摆动
    const poolX = CX + lean * 80;
    const poolRx = (150 + 70 * expK) * (0.55 + 0.45 * env); // 曝光同时撑开光锥开口
    const fullW = STAGE.W + padX * 2;
    const fullH = STAGE.H + padY * 2;

    // 收暗四角：随灯光就位逐渐压上
    const corner = ctx.createRadialGradient(CX, 330, 250, CX, 360, 770);
    corner.addColorStop(0, 'rgba(6,3,1,0)');
    corner.addColorStop(0.62, `rgba(6,3,1,${0.15 * env})`);
    corner.addColorStop(1, `rgba(6,3,1,${0.5 * env})`);
    ctx.fillStyle = corner;
    ctx.fillRect(-padX, -padY, fullW, fullH);

    ctx.save();
    ctx.globalCompositeOperation = 'screen';

    // 地面光池：暖白金椭圆，落在杯底桌面
    const pool = ctx.createRadialGradient(poolX, BASE_Y + 10, 8, poolX, BASE_Y + 10, poolRx);
    pool.addColorStop(0, `rgba(255,236,198,${0.4 * I})`);
    pool.addColorStop(0.55, `rgba(255,196,130,${0.16 * I})`);
    pool.addColorStop(1, 'rgba(255,180,110,0)');
    ctx.fillStyle = pool;
    ctx.beginPath();
    ctx.ellipse(poolX, BASE_Y + 10, poolRx, poolRx * 0.16, 0, 0, Math.PI * 2);
    ctx.fill();

    // 顶光光锥：从舞台上沿之外打下，罩住杯身与光池
    const topY = -padY - 80;
    const cone = ctx.createLinearGradient(0, topY, 0, TABLE_Y + 30);
    cone.addColorStop(0, `rgba(255,244,220,${0.34 * I})`);
    cone.addColorStop(0.55, `rgba(255,228,176,${0.13 * I})`);
    cone.addColorStop(1, 'rgba(255,214,150,0)');
    ctx.filter = 'blur(12px)';
    ctx.fillStyle = cone;
    ctx.beginPath();
    ctx.moveTo(srcX - 30, topY);
    ctx.lineTo(srcX + 30, topY);
    ctx.lineTo(poolX + poolRx * 0.92, TABLE_Y + 26);
    ctx.lineTo(poolX - poolRx * 0.92, TABLE_Y + 26);
    ctx.closePath();
    ctx.fill();

    // 灯芯亮核：更窄更亮的一道，落到杯口附近
    const core = ctx.createLinearGradient(0, topY, 0, RIM_Y + 130);
    core.addColorStop(0, `rgba(255,250,234,${0.3 * I})`);
    core.addColorStop(1, 'rgba(255,240,210,0)');
    ctx.filter = 'blur(7px)';
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.moveTo(srcX - 12, topY);
    ctx.lineTo(srcX + 12, topY);
    ctx.lineTo(CX + lean * 40 + 52, RIM_Y + 130);
    ctx.lineTo(CX + lean * 40 - 52, RIM_Y + 130);
    ctx.closePath();
    ctx.fill();

    // 顶部光源辉点（画外顶灯的漏光）
    ctx.filter = 'blur(16px)';
    ctx.fillStyle = `rgba(255,246,224,${0.5 * I})`;
    ctx.beginPath();
    ctx.ellipse(srcX, -padY - 26, 62, 48, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 入场压暗：全场先暗，随顶光打下同步提亮
    if (env < 1) {
      ctx.fillStyle = `rgba(5,2,1,${(1 - env) * 0.9})`;
      ctx.fillRect(-padX, -padY, fullW, fullH);
    }
  }

  /* ---------------- 倒液水流 ----------------
   * 形态：水从倾斜管口以初速射出，受重力形成平滑抛物线（抛物流精确解），
   * 替代旧版贝塞尔+正弦抖动（S 形/折棍感的来源）。
   * 给定管口 M、出流方向 dir（沿管口朝向）、落点 C（pour.px 处液面）与重力 G，
   * 反解初速使轨迹恰好穿过 C —— 水流始终落在波纹/凹陷/晕染的同一落点上。
   * 宽度沿程渐细（下落加速的拉伸感），法向摆动收敛到毫米级；末端入水溅开。 */
  function drawStream(ctx: CanvasRenderingContext2D, snap: Snap) {
    const key = pour.key!;
    const col = LIQ_COLOR[key] || LIQ_COLOR.water;
    const recipe = snap.recipe;
    const violent = recipe.pourSpeed === 'violent';
    const slow = recipe.pourSpeed === 'slow';
    // 只有瓶口进入画面；瓶身始终留在舞台上沿之外。
    const M = { x: CX - 50, y: 34 };
    const dir = { x: Math.sin(pour.tilt), y: Math.cos(pour.tilt) }; // 初速方向 = 管口朝向（斜向杯心）
    const sy = surfaceY(pour.px, snap);
    const C = { x: pour.px, y: sy };
    const age = t - pour.since;
    const grow = clamp(age / 0.3, 0, 1); // 水锋沿抛物线推进，直至触及液面

    // 抛物流求解：P(τ) = M + s·dir·τ + ½·G·τ² 恰好经过 C，解初速 s 与全程时长 tau
    const G = 980; // 视觉重力 px/s²
    const L = (C.x - M.x) / dir.x; // = s·tau（水平位移约束）
    const tau = Math.sqrt(Math.max(0.04, (2 * Math.max(24, C.y - M.y - dir.y * L)) / G));
    const spd = L / tau;

    // 这里是液柱的半径而非线宽。按出口与黏度控制尺度，避免所有原料都像消防水管。
    const wBase = key === 'syrup' ? 4.15 : key === 'espresso' ? 4.25 : key === 'water' ? 3.05 : key === 'sparkling' ? 3.2 : 4.8;
    const wMul = violent ? 1.5 : slow ? 0.74 : 1;
    const swayAmp = snap.reduced ? 0 : violent ? 2.4 : slow ? 0.5 : 1.05;

    const N = 30;
    const pts: { x: number; y: number; w: number; ang: number }[] = [];
    for (let i = 0; i <= N; i++) {
      const u = (i / N) * grow;
      const tt = u * tau;
      const px = M.x + spd * dir.x * tt;
      const py = M.y + spd * dir.y * tt + 0.5 * G * tt * tt;
      // 切向 = 瞬时速度方向；法向微摆垂直于流向、沿程略微放大，管口处恒为 0
      const vx = spd * dir.x;
      const vy = spd * dir.y + G * tt;
      const vl = Math.hypot(vx, vy) || 1;
      const sway = swayAmp * Math.pow(u, 1.25) * Math.sin(t * 2.2 + u * 5.4 + pour.since * 3.1);
      // 宽度沿程渐细：出口略粗，加速下落后拉伸变细，仅叠加极轻呼吸
      const w =
        wBase *
        wMul *
        (1.06 - 0.34 * Math.pow(u, 0.85)) *
        (1 + (snap.reduced ? 0 : 0.045 * Math.sin(t * 6.5 - u * 9)));
      pts.push({ x: px - (vy / vl) * sway, y: py + (vx / vl) * sway, w, ang: Math.atan2(vy, vx) });
    }

    const strokeBand = (scaleW: number, alpha: number, xOff = 0) => {
      ctx.beginPath();
      for (let i = 0; i <= N; i++) {
        const p = pts[i];
        if (i === 0) ctx.moveTo(p.x - p.w * scaleW + xOff, p.y);
        else ctx.lineTo(p.x - p.w * scaleW + xOff, p.y);
      }
      for (let i = N; i >= 0; i--) {
        const p = pts[i];
        ctx.lineTo(p.x + p.w * scaleW + xOff, p.y);
      }
      ctx.closePath();
      ctx.fillStyle = rgba(col, alpha);
      ctx.fill();
    };
    // 液柱外围柔光，使它读成有体积的透明介质，而不是一根描边。
    ctx.save();
    ctx.filter = 'blur(3px)';
    ctx.globalCompositeOperation = 'screen';
    strokeBand(1.5, key === 'espresso' ? 0.16 : key === 'water' || key === 'sparkling' ? 0.14 : 0.22);
    ctx.restore();
    // 两侧羽化边缘 + 主体
    strokeBand(1.34, 0.12);
    strokeBand(1.14, 0.26);
    strokeBand(1, key === 'water' || key === 'sparkling' ? 0.32 : key === 'espresso' ? 0.78 : 0.84);
    // 中间细高光带（贴左侧，随主体宽度变化）
    ctx.beginPath();
    for (let i = 0; i <= N; i++) {
      const p = pts[i];
      const xo = p.x - p.w * 0.32;
      if (i === 0) ctx.moveTo(xo - p.w * 0.1, p.y);
      else ctx.lineTo(xo - p.w * 0.1, p.y);
    }
    for (let i = N; i >= 0; i--) {
      const p = pts[i];
      const xo = p.x - p.w * 0.32;
      ctx.lineTo(xo + p.w * 0.1, p.y);
    }
    ctx.closePath();
    ctx.fillStyle = key === 'water' || key === 'sparkling'
      ? 'rgba(245,252,255,0.22)'
      : 'rgba(255,250,240,0.36)';
    ctx.fill();

    // 瓶口聚集的一滴（沿管口朝向挂在口缘）
    if (age < 0.35) {
      ctx.fillStyle = rgba(col, 0.85);
      ctx.beginPath();
      ctx.ellipse(M.x + dir.x * 5, M.y + dir.y * 5, 3 + age * 8, (3 + age * 8) * 1.4, -pour.tilt, 0, Math.PI * 2);
      ctx.fill();
    }
    // 生长期的水锋：一颗沿切向拉伸的领头液滴
    if (grow < 1) {
      const tip = pts[N];
      ctx.fillStyle = rgba(col, 0.8);
      ctx.beginPath();
      ctx.ellipse(tip.x, tip.y, tip.w * 0.95, tip.w * 1.65, tip.ang - Math.PI / 2, 0, Math.PI * 2);
      ctx.fill();
    }
    // 入水溅开：两三根短促的皇冠喷溅，随时间明灭
    if (grow >= 0.98 && !snap.reduced) {
      ctx.lineCap = 'round';
      for (let j = 0; j < 3; j++) {
        const sideJ = j - 1;
        const flick = 0.55 + 0.45 * Math.sin(t * 17 + j * 2.4 + pour.since);
        const reach = 5.5 + 3.5 * noise1(t * 4.2 + j * 9.7) + (violent ? 3 : 0);
        ctx.beginPath();
        ctx.moveTo(C.x + sideJ * 2.5, C.y + 1);
        ctx.quadraticCurveTo(
          C.x + sideJ * (4 + reach * 0.7),
          C.y - reach * 1.15,
          C.x + sideJ * (6 + reach),
          C.y - reach * 0.35,
        );
        ctx.strokeStyle = rgba(col, 0.1 + (0.4 - j * 0.07) * flick);
        ctx.lineWidth = 1.15;
        ctx.stroke();
      }
    }
    // espresso 末端墨水状分叉
    if (key === 'espresso') {
      ctx.strokeStyle = rgba(col, 0.5);
      ctx.lineWidth = 1.1;
      for (let j = 0; j < 2; j++) {
        ctx.beginPath();
        ctx.moveTo(C.x, C.y - 8);
        ctx.quadraticCurveTo(C.x + (j === 0 ? -7 : 7), C.y - 2, C.x + (j === 0 ? -11 : 11), C.y + 6);
        ctx.stroke();
      }
    }
    // 沿液柱附着的高光液珠（沿切向拉伸），令水流更像连续的 metaball 而非线条。
    for (let j = 4; j < N - 2; j += 6) {
      const p = pts[j];
      const pulse = snap.reduced ? 0.88 : 0.84 + 0.12 * Math.sin(t * 11 - j * 0.8);
      const rot = p.ang - Math.PI / 2;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, p.w * 0.68 * pulse, p.w * 0.96 * pulse, rot, 0, Math.PI * 2);
      ctx.fillStyle = rgba(col, key === 'water' || key === 'sparkling' ? 0.18 : 0.24);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(p.x - p.w * 0.24, p.y - p.w * 0.2, p.w * 0.14, p.w * 0.34, rot, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,251,241,0.46)';
      ctx.fill();
    }
    // 偶尔分离的小液滴（沿局部流速飞出）
    if (!snap.reduced && Math.random() < (violent ? 0.045 : 0.012)) {
      const u = 0.3 + Math.random() * 0.4;
      const p = pts[Math.floor(u * N)];
      splashes.push({
        x: p.x + 4,
        y: p.y,
        vx: spd * dir.x * 0.5 + (Math.random() - 0.3) * 24,
        vy: 40 + Math.random() * 40,
        life: 0.8,
        r: 1.6,
        color: col,
      });
    }

    // 画外瓶身 + 画内瓶口：金属倾倒嘴整体左倾（顶部偏左、出口沿 dir 朝杯心）。
    ctx.save();
    ctx.translate(M.x, M.y);
    ctx.rotate(-pour.tilt + (snap.reduced ? 0 : violent ? Math.sin(t * 18) * 0.008 : 0));
    const metal = ctx.createLinearGradient(-8, 0, 8, 0);
    metal.addColorStop(0, '#46536a');
    metal.addColorStop(0.28, '#dce9f3');
    metal.addColorStop(0.58, '#73839a');
    metal.addColorStop(0.82, '#f5fbff');
    metal.addColorStop(1, '#4b5a70');
    ctx.beginPath();
    ctx.roundRect(-7.5, -38, 15, 38, 3.5);
    ctx.fillStyle = metal;
    ctx.fill();
    ctx.strokeStyle = 'rgba(229,242,252,0.54)';
    ctx.lineWidth = 0.8;
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, 0, 9.5, 3.4, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#263247';
    ctx.fill();
    ctx.strokeStyle = 'rgba(229,242,252,0.72)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, 0.4, 5.6, 1.7, 0, 0, Math.PI * 2);
    ctx.fillStyle = rgba(col, 0.88);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.48)';
    ctx.fillRect(-4.7, -34, 1.15, 23);
    ctx.restore();
  }

  return {
    update,
    draw,
    comp: () => compCur,
  };
}
