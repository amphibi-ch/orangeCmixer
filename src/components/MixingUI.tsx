import { useRef } from 'react';
import { useStore } from '../state/store';
import { LIMITS, type Recipe } from '../types';
import { playPour, playIce, playFizz } from '../lib/sound';

type LiquidKey = 'orangeJuice' | 'espresso' | 'syrup' | 'water' | 'sparkling';

const LIQUIDS: { key: LiquidKey; label: string; unit: string }[] = [
  { key: 'orangeJuice', label: '橙汁 OJ', unit: 'ml' },
  { key: 'espresso', label: '浓缩 ESPRESSO', unit: 'ml' },
  { key: 'syrup', label: '糖浆 SYRUP', unit: 'ml' },
  { key: 'water', label: '水 WATER', unit: 'ml' },
  { key: 'sparkling', label: '气泡水 SODA', unit: 'ml' },
];

function Seg<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { v: T; t: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div className="seg-row">
      <span className="seg-label">{label}</span>
      <div className="seg">
        {options.map((o) => (
          <button key={o.v} className={value === o.v ? 'on' : ''} onClick={() => onChange(o.v)}>
            {o.t}
          </button>
        ))}
      </div>
    </div>
  );
}

function campLine(r: Recipe, layer: number, flavor: number): string {
  if (r.syrup > 15) return 'Girl，先放下那瓶糖浆。';
  if (r.espresso > 60) return '咖啡倒这么多，是有心事？';
  if (r.stirred) return 'Are we layering or are we panicking?';
  if (r.pourSpeed === 'violent' && r.espresso > 0) return '慢一点，咖啡不是你的仇人。';
  if (r.sparkling > 120) return '气泡在杯子里开股东大会了。';
  if (r.orangeJuice + r.espresso === 0) return '空杯状态。先倒点什么，diva。';
  if (layer >= 70 && flavor >= 60) return '这杯目前情绪稳定。She might serve.';
  if (layer < 40 && r.orangeJuice + r.espresso > 60) return '分层正在离家出走……';
  return 'Coffee over ice. 开始调配。';
}

export default function MixingUI() {
  const recipe = useStore((s) => s.recipe);
  const evaluation = useStore((s) => s.evaluation);
  const locked = useStore((s) => s.locked);
  const hint = useStore((s) => s.hint);
  const { set, setPouring, reset, randomChaos, serve, dismissHint } = useStore.getState();
  const pourTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const onLiquid = (key: LiquidKey, v: number) => {
    const prev = recipe[key];
    set({ [key]: v } as Partial<Recipe>);
    if (v > prev) {
      setPouring(key);
      if (key === 'sparkling') playFizz();
      else playPour(0.5);
      if (pourTimer.current) clearTimeout(pourTimer.current);
      pourTimer.current = setTimeout(() => setPouring(null), 550);
    } else if (v < prev) {
      // 调低用量是编辑配方，不是一次反向倾倒：立即撤掉瓶口与水流，
      // 只让 Canvas 中的液面继续平滑收敛到新的高度。
      if (pourTimer.current) clearTimeout(pourTimer.current);
      pourTimer.current = null;
      setPouring(null);
    }
  };

  const empty = recipe.orangeJuice + recipe.espresso + recipe.water + recipe.sparkling === 0;

  return (
    <div className="mixing-ui">
      {hint && (
        <button className="hint-card" onClick={dismissHint}>
          <strong>怎么玩：</strong>拖动滑杆倒料 → 看流体现场发挥 → <b>SERVE</b> 去拍照 → 发到 C-GRAM 看评论区发疯。
          <span className="hint-close">知道了 ✕</span>
        </button>
      )}

      <div className="camp-line">{campLine(recipe, evaluation.layerScore, evaluation.flavorScore)}</div>

      <div className="controls-panel">
        <div className="sliders">
          {LIQUIDS.map((l) => (
            <label key={l.key} className="slider-row">
              <span className="slider-label">{l.label}</span>
              <input
                type="range"
                min={0}
                max={LIMITS[l.key]}
                value={recipe[l.key]}
                onChange={(e) => onLiquid(l.key, Number(e.target.value))}
              />
              <span className="slider-val">
                {recipe[l.key]}
                {l.unit}
              </span>
            </label>
          ))}
          <label className="slider-row">
            <span className="slider-label">冰量 ICE</span>
            <input
              type="range"
              min={0}
              max={100}
              value={recipe.ice}
              onChange={(e) => {
                set({ ice: Number(e.target.value) });
                playIce();
              }}
            />
            <span className="slider-val">{recipe.ice}%</span>
          </label>
        </div>

        <div className="segments">
          <Seg label="橙汁" options={[{ v: 'sweet', t: '甜橙' }, { v: 'sour', t: '偏酸' }]} value={recipe.orangeType} onChange={(v) => set({ orangeType: v })} />
          <Seg label="冰型" options={[{ v: 'cube', t: '整冰' }, { v: 'crushed', t: '碎冰' }]} value={recipe.iceType} onChange={(v) => set({ iceType: v })} />
          <Seg label="果肉" options={[{ v: 'none', t: '无' }, { v: 'little', t: '少' }, { v: 'lots', t: '多' }]} value={recipe.pulp} onChange={(v) => set({ pulp: v })} />
          <Seg label="烘焙" options={[{ v: 'light', t: '浅' }, { v: 'medium', t: '中深' }, { v: 'dark', t: '深' }]} value={recipe.roast} onChange={(v) => set({ roast: v })} />
          <Seg label="萃取" options={[{ v: 'normal', t: '正常' }, { v: 'over', t: '过萃' }]} value={recipe.extraction} onChange={(v) => set({ extraction: v })} />
          <Seg label="倒速" options={[{ v: 'slow', t: '慢' }, { v: 'normal', t: '正常' }, { v: 'violent', t: '暴力' }]} value={recipe.pourSpeed} onChange={(v) => set({ pourSpeed: v })} />
          <Seg label="顺序" options={[{ v: 'last', t: '咖啡最后' }, { v: 'first', t: '咖啡先倒' }]} value={recipe.coffeeLast ? 'last' : 'first'} onChange={(v) => set({ coffeeLast: v === 'last' })} />
          <Seg label="搅拌" options={[{ v: 'no', t: '不搅' }, { v: 'yes', t: '搅！' }]} value={recipe.stirred ? 'yes' : 'no'} onChange={(v) => set({ stirred: v === 'yes' })} />
        </div>
      </div>

      <div className="action-bar">
        <button className="btn ghost" onClick={reset} disabled={locked}>
          RESET
        </button>
        <button className="btn chaos" onClick={randomChaos} disabled={locked}>
          RANDOM CHAOS
        </button>
        <button className="btn serve" onClick={serve} disabled={locked || empty} title={empty ? '杯子里还是空的' : ''}>
          SERVE →
        </button>
      </div>
    </div>
  );
}
