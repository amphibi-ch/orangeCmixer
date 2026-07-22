import type { Evaluation, Recipe } from '../types';
import type { LiquidModel } from './liquid';
import { STAGE } from './liquid';

interface FluidStep {
  dt: number;
  time: number;
  recipe: Recipe;
  evaluation: Evaluation;
  model: LiquidModel;
  pouring: string | null;
  pourX: number;
  surfaceY: number;
  swirl: number;
  reduced: boolean;
}

interface FluidDraw {
  model: LiquidModel;
  surfaceY: number;
  light: number;
  exposure: number;
}

const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value));
const smoothstep = (a: number, b: number, value: number) => {
  const x = clamp((value - a) / Math.max(0.0001, b - a));
  return x * x * (3 - 2 * x);
};

/**
 * Small CPU fluid field used as a deterministic WebGL-style fallback.
 * It keeps a persistent velocity/dye grid, semi-Lagrangian advection and a
 * pressure projection. The result is rendered as a soft, glowing colour field
 * and clipped by the glass path in engine.ts.
 */
export class FluidField {
  private readonly width = 88;
  private readonly height = 184;
  private readonly size = this.width * this.height;

  private u = new Float32Array(this.size);
  private v = new Float32Array(this.size);
  private uNext = new Float32Array(this.size);
  private vNext = new Float32Array(this.size);
  private dye = new Float32Array(this.size);
  private dyeNext = new Float32Array(this.size);
  private pressure = new Float32Array(this.size);
  private pressureNext = new Float32Array(this.size);
  private divergence = new Float32Array(this.size);

  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly image: ImageData;
  private lastTotal = 0;
  private lastCoffee = 0;

  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = this.width;
    this.canvas.height = this.height;
    this.ctx = this.canvas.getContext('2d', { alpha: true })!;
    this.image = this.ctx.createImageData(this.width, this.height);
  }

  reset() {
    this.u.fill(0);
    this.v.fill(0);
    this.uNext.fill(0);
    this.vNext.fill(0);
    this.dye.fill(0);
    this.dyeNext.fill(0);
    this.pressure.fill(0);
    this.pressureNext.fill(0);
    this.divergence.fill(0);
    this.lastTotal = 0;
    this.lastCoffee = 0;
  }

  private index(x: number, y: number) {
    return x + y * this.width;
  }

  private sample(field: Float32Array, x: number, y: number) {
    x = clamp(x, 0, this.width - 1);
    y = clamp(y, 0, this.height - 1);
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const x1 = Math.min(this.width - 1, x0 + 1);
    const y1 = Math.min(this.height - 1, y0 + 1);
    const tx = x - x0;
    const ty = y - y0;
    const a = field[this.index(x0, y0)] * (1 - tx) + field[this.index(x1, y0)] * tx;
    const b = field[this.index(x0, y1)] * (1 - tx) + field[this.index(x1, y1)] * tx;
    return a * (1 - ty) + b * ty;
  }

  private activeStart(surfaceY: number) {
    return Math.max(
      0,
      Math.min(
        this.height - 1,
        Math.floor(((surfaceY - STAGE.rimY) / (STAGE.botY - STAGE.rimY)) * this.height),
      ),
    );
  }

  private splat(x: number, y: number, radius: number, dye: number, forceX: number, forceY: number) {
    const minX = Math.max(1, Math.floor(x - radius * 2));
    const maxX = Math.min(this.width - 2, Math.ceil(x + radius * 2));
    const minY = Math.max(1, Math.floor(y - radius * 2));
    const maxY = Math.min(this.height - 2, Math.ceil(y + radius * 2));
    for (let gy = minY; gy <= maxY; gy++) {
      for (let gx = minX; gx <= maxX; gx++) {
        const dx = (gx - x) / radius;
        const dy = (gy - y) / radius;
        const falloff = Math.exp(-(dx * dx + dy * dy) * 1.7);
        const i = this.index(gx, gy);
        this.u[i] += forceX * falloff;
        this.v[i] += forceY * falloff;
        this.dye[i] = clamp(this.dye[i] + (dye - this.dye[i]) * falloff * 0.42);
      }
    }
  }

  private advect(dst: Float32Array, src: Float32Array, dt: number, dissipation: number, start: number) {
    const scaleX = this.width / 72;
    const scaleY = this.height / 150;
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        const i = this.index(x, y);
        if (y < start) {
          dst[i] = 0;
          continue;
        }
        const px = x - this.u[i] * dt * scaleX;
        const py = y - this.v[i] * dt * scaleY;
        dst[i] = this.sample(src, px, py) * dissipation;
      }
    }
  }

  private project(start: number) {
    const w = this.width;
    const h = this.height;
    this.pressure.fill(0);
    for (let y = Math.max(1, start); y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const i = this.index(x, y);
        this.divergence[i] =
          -0.5 *
          (this.u[this.index(x + 1, y)] -
            this.u[this.index(x - 1, y)] +
            this.v[this.index(x, y + 1)] -
            this.v[this.index(x, y - 1)]);
      }
    }
    for (let iter = 0; iter < 5; iter++) {
      for (let y = Math.max(1, start); y < h - 1; y++) {
        for (let x = 1; x < w - 1; x++) {
          const i = this.index(x, y);
          this.pressureNext[i] =
            (this.divergence[i] +
              this.pressure[this.index(x - 1, y)] +
              this.pressure[this.index(x + 1, y)] +
              this.pressure[this.index(x, y - 1)] +
              this.pressure[this.index(x, y + 1)]) /
            4;
        }
      }
      [this.pressure, this.pressureNext] = [this.pressureNext, this.pressure];
    }
    for (let y = Math.max(1, start); y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const i = this.index(x, y);
        this.u[i] -= 0.5 * (this.pressure[this.index(x + 1, y)] - this.pressure[this.index(x - 1, y)]);
        this.v[i] -= 0.5 * (this.pressure[this.index(x, y + 1)] - this.pressure[this.index(x, y - 1)]);
      }
    }
  }

  update(step: FluidStep) {
    const { recipe, model, evaluation } = step;
    const total = model.totalMl;
    if (total <= 0.5) {
      if (this.lastTotal > 0.5) this.reset();
      return;
    }

    const start = this.activeStart(step.surfaceY);
    const dt = Math.min(0.026, step.dt);
    const chaos = evaluation.chaos / 100;
    const layer = evaluation.layerScore / 100;

    // A restrained curl field keeps the liquid alive even after pouring stops.
    const ambient = step.reduced ? 0.22 : 0.65 + chaos * 1.25;
    for (let y = start; y < this.height - 1; y++) {
      const ny = y / this.height;
      for (let x = 1; x < this.width - 1; x++) {
        const nx = x / this.width;
        const i = this.index(x, y);
        const a = Math.sin(nx * 13 + step.time * 0.52) * Math.cos(ny * 9 - step.time * 0.31);
        const b = Math.cos(nx * 7 - step.time * 0.37) * Math.sin(ny * 15 + step.time * 0.28);
        this.u[i] += (a - b) * ambient * dt * 9;
        this.v[i] += (a + b) * ambient * dt * 4.5;

        if (recipe.stirred) {
          const dx = x - this.width * 0.5;
          const dy = y - (start + this.height) * 0.5;
          const dist = Math.max(8, Math.hypot(dx, dy));
          const force = (17 + step.swirl * 8) * Math.exp(-dist / 65) * dt;
          this.u[i] += (-dy / dist) * force;
          this.v[i] += (dx / dist) * force;
        }
        if (recipe.sparkling > 0) {
          this.v[i] -= (recipe.sparkling / 180) * dt * 1.6;
        }
        this.u[i] *= 0.993;
        this.v[i] *= 0.993;
      }
    }

    this.advect(this.uNext, this.u, dt, 0.996, start);
    this.advect(this.vNext, this.v, dt, 0.996, start);
    [this.u, this.uNext] = [this.uNext, this.u];
    [this.v, this.vNext] = [this.vNext, this.v];
    this.project(start);

    const dyeDissipation = recipe.stirred || recipe.pourSpeed === 'violent' ? 0.9993 : 0.99975;
    this.advect(this.dyeNext, this.dye, dt, dyeDissipation, start);
    [this.dye, this.dyeNext] = [this.dyeNext, this.dye];

    // Keep the field tied to the actual recipe while preserving organic edges.
    const coffeeFraction = model.coffeeMl / Math.max(1, model.totalMl);
    const coffeeRows = Math.max(0, (model.coffeeH + model.gradH * 0.55) / (STAGE.botY - STAGE.rimY) * this.height);
    const layerBoundary = start + coffeeRows;
    const muddyTarget = clamp(coffeeFraction * 2.4, 0.08, 0.72);
    const settle = recipe.stirred ? Math.min(1, dt * 4.2) : dt * (layer > 0.62 ? 0.95 : 0.16);
    for (let y = start; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        const i = this.index(x, y);
        let target = 0;
        if (recipe.stirred) {
          // 基底已经是最终混合色；快速抹平旧咖啡染料，只保留短暂速度场纹理。
          target = 0;
        } else if (model.muddy) {
          target = muddyTarget;
        } else if (model.coffeeMl > 0) {
          target = 1 - smoothstep(layerBoundary - 4, layerBoundary + 9 + (1 - layer) * 24, y);
        }
        const marbling = 0.04 * Math.sin(x * 0.21 + y * 0.11 + step.time * 0.4);
        this.dye[i] = clamp(this.dye[i] + (clamp(target + marbling) - this.dye[i]) * settle);
      }
    }

    // A real pour is a continuous series of dye/velocity splats at the impact point.
    if (step.pouring) {
      const x = ((step.pourX - (STAGE.cx - STAGE.rimRx)) / (STAGE.rimRx * 2)) * this.width;
      const y = start + 2;
      const violent = recipe.pourSpeed === 'violent';
      const slow = recipe.pourSpeed === 'slow';
      const radius = violent ? 10 : slow ? 4.5 : 6.5;
      const force = violent ? 72 : slow ? 20 : 42;
      const side = Math.sin(step.time * (violent ? 18 : 5)) * (violent ? 20 : 4);
      const ink = step.pouring === 'espresso' ? 1 : 0;
      this.splat(x, y, radius, ink, side, force);
      // Two smaller satellite splats create branching instead of a single blob.
      this.splat(x - radius * 0.7, y + radius * 0.9, radius * 0.55, ink, -side * 0.35, force * 0.4);
      this.splat(x + radius * 0.65, y + radius * 1.25, radius * 0.45, ink, side * 0.25, force * 0.32);
    }

    // Random-chaos and large programmatic jumps still receive an expressive field.
    if (Math.abs(total - this.lastTotal) > 55 && !step.pouring) {
      const x = this.width * (0.32 + Math.random() * 0.36);
      this.splat(x, start + 5, 12, model.coffeeMl > this.lastCoffee ? 1 : muddyTarget, 22 - Math.random() * 44, 48);
    }

    for (let y = 0; y < start; y++) {
      for (let x = 0; x < this.width; x++) {
        const i = this.index(x, y);
        this.u[i] = this.v[i] = this.dye[i] = 0;
      }
    }
    this.lastTotal = total;
    this.lastCoffee = model.coffeeMl;
  }

  draw(target: CanvasRenderingContext2D, draw: FluidDraw) {
    const { model } = draw;
    if (model.totalMl <= 0.5) return;

    const start = this.activeStart(draw.surfaceY);
    const pixels = this.image.data;
    const orange = model.orange;
    const coffee = model.coffee;
    const exposure = clamp(draw.exposure, 0.55, 1.65);

    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        const i = this.index(x, y);
        const p = i * 4;
        if (y < start) {
          pixels[p + 3] = 0;
          continue;
        }
        const c = smoothstep(0.04, 0.92, this.dye[i]);
        const left = this.dye[this.index(Math.max(0, x - 1), y)];
        const right = this.dye[this.index(Math.min(this.width - 1, x + 1), y)];
        const up = this.dye[this.index(x, Math.max(start, y - 1))];
        const down = this.dye[this.index(x, Math.min(this.height - 1, y + 1))];
        const edge = clamp((Math.abs(right - left) + Math.abs(down - up)) * 2.4);
        const speed = clamp((Math.abs(this.u[i]) + Math.abs(this.v[i])) / 26);
        const caustic = (0.5 + 0.5 * Math.sin(x * 0.23 + y * 0.16 + this.u[i] * 0.06)) * speed;

        let r = orange[0] * (1 - c) + coffee[0] * c;
        let g = orange[1] * (1 - c) + coffee[1] * c;
        let b = orange[2] * (1 - c) + coffee[2] * c;
        // 清水使用冷白折射；只有含橙汁/糖浆时才逐渐转为琥珀色边光。
        r += edge * (14 + model.pigment * 74) + caustic * 22;
        g += edge * (16 + model.pigment * 32) + caustic * 10;
        b += edge * (19 - model.pigment * 2) + caustic * 5;
        const sideLight = clamp(1 - Math.abs(x / this.width - (0.42 + draw.light * 0.16)) * 2.1);
        r += sideLight * 10;
        g += sideLight * 6;

        pixels[p] = clamp((r / 255) * exposure) * 255;
        pixels[p + 1] = clamp((g / 255) * exposure) * 255;
        pixels[p + 2] = clamp((b / 255) * exposure) * 255;
        pixels[p + 3] = clamp(model.opacity + edge * 0.18, 0.14, 0.98) * 255;
      }
    }
    this.ctx.putImageData(this.image, 0, 0);

    const x = STAGE.cx - STAGE.rimRx;
    const y = STAGE.rimY;
    const w = STAGE.rimRx * 2;
    const h = STAGE.botY - STAGE.rimY;
    target.save();
    target.imageSmoothingEnabled = true;
    target.imageSmoothingQuality = 'high';
    target.globalCompositeOperation = 'screen';
    target.globalAlpha = 0.08 + model.pigment * 0.12;
    target.filter = 'blur(8px) saturate(1.15)';
    target.drawImage(this.canvas, x - 5, y, w + 10, h);
    target.restore();

    target.save();
    target.imageSmoothingEnabled = true;
    target.imageSmoothingQuality = 'high';
    target.filter = 'saturate(1.08) contrast(1.05)';
    target.drawImage(this.canvas, x, y, w, h);
    target.restore();
  }
}
