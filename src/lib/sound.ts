/**
 * WebAudio 程序化合成音效：倒液、冰块、快门、发送、气泡、摄影棚顶灯。
 * 无外部音频文件。所有播放入口先检查 muted。
 * 设计原则：液体感 = 共鸣腔 + 气泡 + 流速变化，避免"滤波白噪声"式的电流嘶声。
 * 包络约定：不做大值硬切，起音/收尾统一走 0.0001 起点的短 exponentialRamp，防爆音。
 */
import { useStore } from '../state/store';

let ctx: AudioContext | null = null;
let master: GainNode | null = null;

function ac(): { c: AudioContext; m: GainNode } | null {
  if (typeof window === 'undefined') return null;
  const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  if (!ctx) {
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume();
  return { c: ctx, m: master! };
}

const muted = () => useStore.getState().muted;

function noiseBuffer(c: AudioContext, seconds: number): AudioBuffer {
  const buf = c.createBuffer(1, c.sampleRate * seconds, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return buf;
}

/** 短促正弦 blip（气泡/爆点通用）：音高微降，5ms 软起音，指数衰减 */
function plip(
  c: AudioContext,
  dest: AudioNode,
  t: number,
  freq: number,
  peak: number,
  dur: number,
  drop = 0.7,
) {
  const o = c.createOscillator();
  o.type = 'sine';
  o.frequency.setValueAtTime(freq, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(40, freq * drop), t + dur);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(dest);
  o.start(t);
  o.stop(t + dur + 0.02);
}

/**
 * 倒液声：共鸣腔（bandpass 共振峰随流速摆动）+ 随机气泡 plip + 高架构波削嘶声。
 * 结构：初始冲击 → 稳定流的柔和沙沙 → 收尾气泡上涌变密。
 */
export function playPour(seconds = 0.7) {
  if (muted()) return;
  const a = ac();
  if (!a) return;
  const { c, m: master } = a;
  const t0 = c.currentTime;

  // —— 流动主体：噪声过 bandpass，中心频率模拟共振峰移动 ——
  // 冲击瞬间共振峰偏高（液面飞溅），随后回落，收尾再微微上抬（液面接近瓶口）
  const src = c.createBufferSource();
  src.buffer = noiseBuffer(c, seconds + 0.1);
  const bp = c.createBiquadFilter();
  bp.type = 'bandpass';
  bp.Q.value = 1.1;
  bp.frequency.setValueAtTime(620, t0);
  bp.frequency.linearRampToValueAtTime(1150, t0 + seconds * 0.18); // 冲击段共振峰冲高
  bp.frequency.linearRampToValueAtTime(760, t0 + seconds * 0.6); // 稳定流缓缓下沉
  bp.frequency.linearRampToValueAtTime(980, t0 + seconds); // 收尾液面变浅，共鸣略升
  // 高架构波（负增益）削掉 2kHz 以上的嘶声尾部，只留中低频水声
  const shelf = c.createBiquadFilter();
  shelf.type = 'highshelf';
  shelf.frequency.value = 2100;
  shelf.gain.value = -14;
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(0.42, t0 + 0.06); // 初始冲击
  g.gain.exponentialRampToValueAtTime(0.3, t0 + seconds * 0.55); // 稳定流略收
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
  src.connect(bp).connect(shelf).connect(g).connect(master);
  src.start(t0);
  src.stop(t0 + seconds + 0.1);

  // —— 气泡层：随机间隔的低频 plip，越到收尾越密（液面气泡上涌） ——
  const bubbleCount = Math.max(6, Math.round(seconds * 16));
  let t = t0 + 0.05 + Math.random() * 0.05;
  for (let i = 0; i < bubbleCount; i++) {
    const progress = (t - t0) / seconds; // 0..1，控制密度曲线
    const freq = 240 + Math.random() * 420; // 低频气泡腔体共鸣
    const peak = 0.05 + Math.random() * 0.09;
    const dur = 0.04 + Math.random() * 0.05;
    plip(c, master, t, freq, peak, dur, 0.62); // 音高微降，像气泡破裂
    // 间隔随进度缩短：开头稀疏（80–160ms），收尾密集（25–60ms）
    const gap = (0.16 - 0.11 * progress) * (0.6 + Math.random() * 0.8);
    t += Math.max(0.025, gap);
    if (t > t0 + seconds - 0.03) break;
  }
}

/** 冰块碰杯：两三个短促高频 ping + 噪声碎裂（保持干脆） */
export function playIce() {
  if (muted()) return;
  const a = ac();
  if (!a) return;
  const { c, m: master } = a;
  for (let i = 0; i < 3; i++) {
    const t = c.currentTime + i * (0.06 + Math.random() * 0.05);
    const f = 1800 + Math.random() * 1400;
    const o = c.createOscillator();
    o.type = 'triangle';
    o.frequency.setValueAtTime(f, t);
    o.frequency.exponentialRampToValueAtTime(f * 0.82, t + 0.1); // 轻微下滑更像玻璃
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.22, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
    o.connect(g).connect(master);
    o.start(t);
    o.stop(t + 0.14);
  }
  // 碎裂感：带通短噪声而非纯高通，削掉刺耳尖顶
  const src = c.createBufferSource();
  src.buffer = noiseBuffer(c, 0.08);
  const bp = c.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 4200;
  bp.Q.value = 0.8;
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, c.currentTime);
  g.gain.exponentialRampToValueAtTime(0.12, c.currentTime + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 0.08);
  src.connect(bp).connect(g).connect(master);
  src.start();
}

/** 快门咔嚓：机械双击（保持干脆） */
export function playShutter() {
  if (muted()) return;
  const a = ac();
  if (!a) return;
  const { c, m: master } = a;
  [0, 0.07].forEach((dt, i) => {
    const t = c.currentTime + dt;
    const src = c.createBufferSource();
    src.buffer = noiseBuffer(c, 0.03);
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = i === 0 ? 2600 : 1800;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.6, t + 0.003); // 3ms 软起音防 click
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.035);
    src.connect(bp).connect(g).connect(master);
    src.start(t);
  });
}

/** 发送音：短促上行滑音 + 尾音（保持干脆） */
export function playSend() {
  if (muted()) return;
  const a = ac();
  if (!a) return;
  const { c, m: master } = a;
  const o = c.createOscillator();
  o.type = 'sine';
  o.frequency.setValueAtTime(600, c.currentTime);
  o.frequency.exponentialRampToValueAtTime(1800, c.currentTime + 0.16);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, c.currentTime);
  g.gain.exponentialRampToValueAtTime(0.32, c.currentTime + 0.03);
  g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 0.3);
  o.connect(g).connect(master);
  o.start();
  o.stop(c.currentTime + 0.32);
}

/**
 * 评论出现：极轻的干燥 UI tick。
 * 用短带通噪声模拟纸面落字，不做滑音、气泡或长尾；音量远低于快门与发送音。
 */
export function playCommentTick() {
  if (muted()) return;
  const a = ac();
  if (!a) return;
  const { c, m: master } = a;
  const t0 = c.currentTime;

  const src = c.createBufferSource();
  src.buffer = noiseBuffer(c, 0.055);
  const bp = c.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 1350 + Math.random() * 180;
  bp.Q.value = 0.75;
  const shelf = c.createBiquadFilter();
  shelf.type = 'highshelf';
  shelf.frequency.value = 2600;
  shelf.gain.value = -16;
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(0.04, t0 + 0.003);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.048);
  src.connect(bp).connect(shelf).connect(g).connect(master);
  src.start(t0);
  src.stop(t0 + 0.055);
}

/**
 * 气泡声：密集小爆点群，不是高通白噪声。
 * 随机触发的短促高频 blip，疏密随机、音高散布、包络细碎。
 */
export function playFizz(seconds = 0.5) {
  if (muted()) return;
  const a = ac();
  if (!a) return;
  const { c, m: master } = a;
  const t0 = c.currentTime;

  // 极轻的底层水汽声（带通低音量），给爆点一个"附着面"
  const src = c.createBufferSource();
  src.buffer = noiseBuffer(c, seconds);
  const bp = c.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 3400;
  bp.Q.value = 2.2;
  const bed = c.createGain();
  bed.gain.setValueAtTime(0.0001, t0);
  bed.gain.exponentialRampToValueAtTime(0.035, t0 + 0.04);
  bed.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
  src.connect(bp).connect(bed).connect(master);
  src.start(t0);

  // 爆点群：泊松式随机间隔（指数分布），音高 2.2k–6.5k 散布
  let t = t0 + Math.random() * 0.02;
  while (t < t0 + seconds - 0.015) {
    const freq = 2200 + Math.random() * 4300;
    const peak = 0.02 + Math.random() * 0.06; // 单个爆点很小，靠密度出质感
    const dur = 0.008 + Math.random() * 0.022;
    plip(c, master, t, freq, peak, dur, 0.75);
    t += -Math.log(1 - Math.random()) * 0.011 + 0.003; // 平均 ~14ms，疏密自然
  }
}

/**
 * 摄影棚顶灯打开：低频"通"的电源感。
 * 结构：低频正弦轰（60→45Hz 下沉，约 0.5s）+ 起音处的电流接通 click
 * + 一点点金属泛音尾韵。总时长约 0.55s。
 */
export function playStagelight(): void {
  if (muted()) return;
  const a = ac();
  if (!a) return;
  const { c, m: master } = a;
  const t0 = c.currentTime;

  // 电流接通 click：12ms 带通噪声，3ms 软起音
  const click = c.createBufferSource();
  click.buffer = noiseBuffer(c, 0.015);
  const cbp = c.createBiquadFilter();
  cbp.type = 'bandpass';
  cbp.frequency.value = 2800;
  cbp.Q.value = 1.4;
  const cg = c.createGain();
  cg.gain.setValueAtTime(0.0001, t0);
  cg.gain.exponentialRampToValueAtTime(0.14, t0 + 0.003);
  cg.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.014);
  click.connect(cbp).connect(cg).connect(master);
  click.start(t0);

  // 低频电源轰：60Hz 正弦微沉到 45Hz，8ms 起音，0.5s 指数衰减
  const hum = c.createOscillator();
  hum.type = 'sine';
  hum.frequency.setValueAtTime(60, t0);
  hum.frequency.exponentialRampToValueAtTime(45, t0 + 0.4);
  const hg = c.createGain();
  hg.gain.setValueAtTime(0.0001, t0);
  hg.gain.exponentialRampToValueAtTime(0.5, t0 + 0.008);
  hg.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.5);
  hum.connect(hg).connect(master);
  hum.start(t0);
  hum.stop(t0 + 0.55);

  // 金属泛音尾韵：两个高次泛音，很轻，快速消散（灯管/灯罩的金属共鸣感）
  plip(c, master, t0 + 0.01, 2350, 0.045, 0.22, 0.96);
  plip(c, master, t0 + 0.012, 3520, 0.02, 0.14, 0.97);
}
