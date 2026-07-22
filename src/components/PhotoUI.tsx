import { useEffect } from 'react';
import { useStore } from '../state/store';
import * as sound from '../lib/sound';

// playStagelight 由音效工程师同步实现；未导出时静默跳过，保证构建可用
const playStagelight = (sound as { playStagelight?: () => void }).playStagelight;

const BG_SWATCHES = ['#2a1608', '#59351d', '#7a5a38', '#8c7b52', '#f0e4d0'];

export default function PhotoUI() {
  const photo = useStore((s) => s.photo);
  const locked = useStore((s) => s.locked);
  const { setPhoto, startShutter } = useStore.getState();

  // 进入摄影棚：顶光就位音效（只播一次，与舞台上的打灯编舞同步）
  useEffect(() => {
    playStagelight?.();
  }, []);

  return (
    <div className="photo-ui photo-studio">
      <div className="photo-console">
        <div className="photo-group">
          <span className="photo-group-label">LIGHTING · 灯光台</span>
          <div className="photo-sliders photo-sliders-simple">
            <label>
              <span>KEY 顶光摆位</span>
              <input type="range" min={-1} max={1} step={0.05} value={photo.light} onChange={(e) => setPhoto({ light: Number(e.target.value) })} />
            </label>
            <label>
              <span>EXP 曝光强度</span>
              <input type="range" min={0.5} max={1.8} step={0.05} value={photo.exposure} onChange={(e) => setPhoto({ exposure: Number(e.target.value) })} />
            </label>
          </div>
        </div>

        <div className="photo-group photo-group-set">
          <span className="photo-group-label">SET · 布景</span>
          <div className="bg-swatches">
            {BG_SWATCHES.map((c) => (
              <button
                key={c}
                className={`swatch ${photo.bg === c ? 'on' : ''}`}
                style={{ background: c }}
                onClick={() => setPhoto({ bg: c })}
                aria-label={`背景 ${c}`}
              />
            ))}
          </div>
        </div>
      </div>

      <button className="btn serve big" disabled={locked} onClick={startShutter}>
        ◉ SHOOT 拍照
      </button>
      <p className="photo-tip">顶光已就位 —— 调好灯光与布景，按下快门。</p>
    </div>
  );
}
