/**
 * WebAudio 程序化合成音效：倒液、冰块、快门、发送、气泡。
 * 无外部音频文件。所有播放入口先检查 muted。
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

/** 倒液声：滤波噪声，音高随时间下沉 */
export function playPour(seconds = 0.7) {
  if (muted()) return;
  const a = ac();
  if (!a) return;
  const { c, m: master } = a;
  const src = c.createBufferSource();
  src.buffer = noiseBuffer(c, seconds);
  const lp = c.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(1400, c.currentTime);
  lp.frequency.exponentialRampToValueAtTime(500, c.currentTime + seconds);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, c.currentTime);
  g.gain.exponentialRampToValueAtTime(0.5, c.currentTime + 0.08);
  g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + seconds);
  src.connect(lp).connect(g).connect(master);
  src.start();
}

/** 冰块碰杯：两三个短促高频 ping + 噪声碎裂 */
export function playIce() {
  if (muted()) return;
  const a = ac();
  if (!a) return;
  const { c, m: master } = a;
  for (let i = 0; i < 3; i++) {
    const t = c.currentTime + i * (0.06 + Math.random() * 0.05);
    const o = c.createOscillator();
    o.type = 'triangle';
    o.frequency.value = 1800 + Math.random() * 1400;
    const g = c.createGain();
    g.gain.setValueAtTime(0.25, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
    o.connect(g).connect(master);
    o.start(t);
    o.stop(t + 0.14);
  }
  const src = c.createBufferSource();
  src.buffer = noiseBuffer(c, 0.08);
  const hp = c.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 4000;
  const g = c.createGain();
  g.gain.setValueAtTime(0.15, c.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 0.08);
  src.connect(hp).connect(g).connect(master);
  src.start();
}

/** 快门咔嚓：机械双击 */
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
    g.gain.setValueAtTime(0.7, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.035);
    src.connect(bp).connect(g).connect(master);
    src.start(t);
  });
}

/** 发送音：短促上行滑音 + 尾音 */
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
  g.gain.exponentialRampToValueAtTime(0.35, c.currentTime + 0.03);
  g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 0.3);
  o.connect(g).connect(master);
  o.start();
  o.stop(c.currentTime + 0.32);
}

/** 气泡声：细碎爆裂 */
export function playFizz(seconds = 0.5) {
  if (muted()) return;
  const a = ac();
  if (!a) return;
  const { c, m: master } = a;
  const src = c.createBufferSource();
  src.buffer = noiseBuffer(c, seconds);
  const hp = c.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 5200;
  const g = c.createGain();
  g.gain.setValueAtTime(0.06, c.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + seconds);
  src.connect(hp).connect(g).connect(master);
  src.start();
}
