import { useStore } from '../state/store';

const BG_SWATCHES = ['#2a1608', '#59351d', '#7a5a38', '#8c7b52', '#f0e4d0'];

export default function PhotoUI() {
  const photo = useStore((s) => s.photo);
  const locked = useStore((s) => s.locked);
  const { setPhoto, startShutter } = useStore.getState();

  return (
    <div className="photo-ui photo-ui-simple">
      <button className="back-link" onClick={() => useStore.setState({ phase: 'mixing', locked: false })}>
        ← 回去重调
      </button>

      <div className="photo-sliders photo-sliders-simple">
        <label>
          <span>灯光 LIGHT</span>
          <input type="range" min={-1} max={1} step={0.05} value={photo.light} onChange={(e) => setPhoto({ light: Number(e.target.value) })} />
        </label>
        <label>
          <span>曝光 EXP</span>
          <input type="range" min={0.5} max={1.8} step={0.05} value={photo.exposure} onChange={(e) => setPhoto({ exposure: Number(e.target.value) })} />
        </label>
      </div>

      <div className="photo-extras">
        <span className="photo-extra-label">SET COLOR</span>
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

      <button className="btn serve big" disabled={locked} onClick={startShutter}>
        ◉ SHOOT 拍照
      </button>
      <p className="photo-tip">保持纯平视构图，调整光线后即可拍照。</p>
    </div>
  );
}
