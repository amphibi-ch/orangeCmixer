import { useEffect, useMemo, useRef } from 'react';
import { useStore } from '../state/store';
import { buildLiquidModel, capture45, STAGE } from '../lib/liquid';
import { createEngine, type Snap } from '../lib/engine';
import { playShutter, playSend } from '../lib/sound';

/**
 * 主舞台：单一 Canvas 2D 同步绘制杯体、液体、水流与桌面。
 * 拍照直接截取当前画面，避免分层渲染造成杯口与液面错位。
 */
export default function Stage2D() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const engine = useMemo(createEngine, []);
  const busy = useRef(false);

  const quality = useMemo(() => {
    const cores = navigator.hardwareConcurrency || 8;
    const dpr = window.devicePixelRatio || 1;
    return cores <= 4 || dpr > 2.5 ? 0.5 : 1;
  }, []);

  const phase = useStore((s) => s.phase);

  // 快门：合成截图
  useEffect(() => {
    if (phase !== 'shutter' || busy.current) return;
    busy.current = true;
    const s = useStore.getState();
    const wait = s.reducedMotion ? 260 : 920;
    const timer = setTimeout(async () => {
      const canvas = canvasRef.current;
      let url = '';
      if (canvas) url = capture45(canvas, 0.92, s.photo.exposure);
      playShutter();
      setTimeout(() => {
        playSend();
        useStore.getState().shutterDone(url);
        busy.current = false;
      }, s.reducedMotion ? 80 : 420);
    }, wait);
    return () => clearTimeout(timer);
  }, [phase]);

  // 主循环
  useEffect(() => {
    const canvas = canvasRef.current!;
    const wrap = wrapRef.current!;
    const ctx = canvas.getContext('2d')!;
    let raf = 0;
    let last = performance.now();
    let cssW = 0;
    let cssH = 0;

    const resize = () => {
      const rect = wrap.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      cssW = rect.width;
      cssH = rect.height;
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
    };
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);
    resize();

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const st = useStore.getState();
      const model = buildLiquidModel(st.recipe, st.evaluation);
      const snap: Snap = {
        recipe: st.recipe,
        evaluation: st.evaluation,
        model,
        pouring: st.pouring,
        phase: st.phase,
        photo: st.photo,
        quality,
        reduced: st.reducedMotion,
      };
      engine.update(dt, snap);

      const dpr = Math.min(2, window.devicePixelRatio || 1);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const widthFit = cssW / STAGE.W;
      const heightFit = cssH / STAGE.H;
      // 小屏允许舞台两侧自然裁切，让杯子保持主视觉尺度。
      const s = cssW < 600
        ? Math.min(heightFit, widthFit * 1.45)
        : Math.min(widthFit, heightFit);
      ctx.translate((cssW - STAGE.W * s) / 2, (cssH - STAGE.H * s) / 2);
      ctx.scale(s, s);
      engine.draw(ctx, snap);

      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [engine, quality]);

  const recipe = useStore((s) => s.recipe);
  const photo = useStore((s) => s.photo);
  const liquidMl = recipe.orangeJuice + recipe.espresso + recipe.syrup + recipe.water + recipe.sparkling;
  const iceMl = (recipe.ice / 100) * (recipe.iceType === 'crushed' ? 38 : 64);
  const overflowMl = Math.max(0, Math.round(liquidMl + iceMl - STAGE.fullMl));
  const phaseLabel = phase === 'mixing' ? 'LIVE MIX' : phase === 'serving' ? 'SERVING' : 'PHOTO PROOF';

  const photoExposureActive = phase === 'serving' || phase === 'photo' || phase === 'shutter';

  return (
    <div
      ref={wrapRef}
      className="stage2d"
      style={{ background: phase === 'serving' || phase === 'photo' || phase === 'shutter' ? photo.bg : '#071229' }}
    >
      <canvas
        ref={canvasRef}
        className="stage2d-canvas"
        style={{ filter: photoExposureActive ? `brightness(${photo.exposure})` : 'none' }}
      />
      <div className="stage-readout stage-readout-top" aria-hidden>
        <span>LIQUID STUDY / C–01</span>
        <b>{phaseLabel}</b>
      </div>
      <div className="stage-readout stage-readout-bottom" aria-hidden>
        <span>{Math.min(STAGE.fullMl, Math.round(liquidMl + iceMl))} / {STAGE.fullMl} ML</span>
        <b>{overflowMl > 0 ? `+${overflowMl} ML OVER` : 'FRONT ELEVATION'}</b>
      </div>
    </div>
  );
}
