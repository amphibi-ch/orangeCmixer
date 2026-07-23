import { useRef } from 'react';
import { useStore } from '../state/store';
import { LIMITS, type Evaluation, type Recipe } from '../types';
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

const MIXING_TAUNTS = {
  empty: [
    '杯子还空着，灵感也堵车了？',
    '盯着空杯不会自动长出橙C。',
    '台子都开了，你倒是倒点什么。',
    '空杯很 clean，作品很 absent。',
  ],
  overflow: [
    '杯沿已经说够了，你还在加。',
    '桌子也想喝一口？倒这么满。',
    '量杯被你当都市传说了。',
    '再倒一滴，抹布就是下一位主角。',
  ],
  syrup: [
    'Babe，糖浆不是免单区。',
    '甜度已经拿到绝对控股。',
    '牙医刚关注了这杯。',
    '糖浆放下。慢慢后退。',
    '这还是咖啡吗，还是液体糖葫芦？',
  ],
  soda: [
    '气泡已经比评论区先炸了。',
    'Bruh，杯口快进入喷发阶段。',
    '你调的是橙C，还是桌面喷泉？',
    '这杯需要盖子，也需要冷静。',
  ],
  burnt: [
    '深烘再过萃，豆子欠你什么？',
    '闻到一股咖啡机的求救信号。',
    '苦味已经开始按疗程收费了。',
    '萃取键松开吧，它不会招供的。',
  ],
  stirred: [
    '分层刚站稳，你一棍给它搅没了。',
    'Are we layering or are we panicking?',
    '这一下搅得很均匀，也很遗憾。',
    '层次感：已读，不回。',
  ],
  violent: [
    '慢一点，咖啡不是你的仇人。',
    '这个水流是在报复杯子吗？',
    '倒得很猛，分层走得很安详。',
    '调饮料，不是给液体做坠落测试。',
  ],
  coffee: [
    '咖啡倒这么多，是有心事？',
    '橙汁的戏份快被你剪没了。',
    '浓缩：这杯现在归我管。',
    '一口提神，两口见祖宗。',
    '橙C在哪？标题里吗？',
  ],
  orange: [
    '这杯和美式的联系有点勉强。',
    '咖啡只是来橙汁里盖了个章。',
    '浓缩少得像付费彩蛋。',
    '早餐橙汁完成度不错，美式呢？',
  ],
  water: [
    '水已经发言太久了。',
    '风味被你稀释到需要考古。',
    'H₂O served，橙C友情出演。',
    '这杯清爽得像忘了放味道。',
  ],
  pulp: [
    '果肉再多一点，吸管要申请清障。',
    '喝咖啡还附带咀嚼任务？',
    '杯底生态系统逐渐完整。',
    '这不是果肉感，这是果肉占领。',
  ],
  noIce: [
    '一块冰都没有，拿信念托分层？',
    '冰块缺席，咖啡直接自由落体。',
    '无冰可以，漂亮分层不太可以。',
    '杯里没有缓冲区，只有事故通道。',
  ],
  ice: [
    '饮料是给冰块填缝的吗？',
    '杯子挺满，液体没分到几个座位。',
    '冰量很豪爽，橙C很象征性。',
    '喝两口，剩下开始嚼。',
  ],
  acid: [
    '酸橙配浅烘，你的牙同意了吗？',
    '两种酸正面相撞，谁都没刹车。',
    '醒是会醒，酸醒的。',
    '这一杯喝完，五官自动集合。',
  ],
  stable: [
    'Okay，暂时没有需要报警的地方。',
    '目前还挺能打，别手欠。',
    '这杯有点东西。保持住。',
    'She might serve. 先别乱动。',
  ],
  muddy: [
    '分层正在离家出走。',
    '这个颜色开始回避镜头了。',
    '咖啡和橙汁谈崩了，看得出来。',
    '层次感没有，心理阴影有一点。',
  ],
  default: [
    '比例还在观望，你最好也谨慎一点。',
    '目前不好说，杯子表情挺复杂。',
    '继续。它还没决定要不要翻车。',
    'Coffee over ice. Drama pending.',
  ],
} as const;

function tauntFrom(pool: readonly string[], r: Recipe): string {
  const seed =
    Math.floor(r.orangeJuice / 25) * 3 +
    Math.floor(r.espresso / 10) * 5 +
    Math.floor(r.syrup / 3) * 7 +
    Math.floor(r.water / 20) * 11 +
    Math.floor(r.sparkling / 25) * 13 +
    Math.floor(r.ice / 20) * 17;
  return pool[Math.abs(seed) % pool.length];
}

function campLine(r: Recipe, ev: Evaluation): string {
  const liquid = r.orangeJuice + r.espresso + r.syrup + r.water + r.sparkling;
  let pool: readonly string[] = MIXING_TAUNTS.default;

  if (liquid === 0) pool = MIXING_TAUNTS.empty;
  else if (liquid > 360) pool = MIXING_TAUNTS.overflow;
  else if (r.syrup > 15) pool = MIXING_TAUNTS.syrup;
  else if (r.sparkling > 120) pool = MIXING_TAUNTS.soda;
  else if (r.roast === 'dark' && r.extraction === 'over') pool = MIXING_TAUNTS.burnt;
  else if (r.stirred) pool = MIXING_TAUNTS.stirred;
  else if (r.pourSpeed === 'violent' && liquid > 0) pool = MIXING_TAUNTS.violent;
  else if (r.espresso > 65 || (r.orangeJuice > 0 && r.espresso / r.orangeJuice > 0.7)) pool = MIXING_TAUNTS.coffee;
  else if (r.orangeJuice > 200 || (r.orangeJuice > 150 && r.espresso < 20)) pool = MIXING_TAUNTS.orange;
  else if (r.water >= 80 || ev.dilution > 45) pool = MIXING_TAUNTS.water;
  else if (r.pulp === 'lots') pool = MIXING_TAUNTS.pulp;
  else if (r.ice < 20 && liquid > 60) pool = MIXING_TAUNTS.noIce;
  else if (r.ice >= 90) pool = MIXING_TAUNTS.ice;
  else if (r.orangeType === 'sour' && r.roast === 'light' && r.syrup < 3) pool = MIXING_TAUNTS.acid;
  else if (ev.layerScore >= 70 && ev.flavorScore >= 60) pool = MIXING_TAUNTS.stable;
  else if (ev.layerScore < 40 && liquid > 60) pool = MIXING_TAUNTS.muddy;

  return tauntFrom(pool, r);
}

export default function MixingUI() {
  const recipe = useStore((s) => s.recipe);
  const evaluation = useStore((s) => s.evaluation);
  const locked = useStore((s) => s.locked);
  const helpOpen = useStore((s) => s.helpOpen);
  const achievementProgress = useStore((s) => s.achievementProgress);
  const { set, setPouring, reset, randomChaos, serve, toggleHelp } = useStore.getState();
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

  const empty =
    recipe.orangeJuice +
      recipe.espresso +
      recipe.syrup +
      recipe.water +
      recipe.sparkling ===
    0;
  const airServeUnlocked = Boolean(achievementProgress.unlocked.air_serve);
  const serveVisuallyInactive = empty && !airServeUnlocked;
  const emptyAttempt = achievementProgress.emptyServeAttempts;
  const campCopy =
    empty && !airServeUnlocked && emptyAttempt > 0
      ? emptyAttempt === 9
        ? '第九次。再按一下，系统可能会先疯。'
        : `空杯 SERVE：${emptyAttempt}/10。你是真的很坚持。`
      : empty && airServeUnlocked
        ? '空气特调已获准出场。制度性崩坏，但恭喜。'
        : campLine(recipe, evaluation);

  return (
    <div className="mixing-ui">
      <div className="mixing-head">
        <div className="camp-line">{campCopy}</div>
        <div className="help-control">
          <button
            className={`help-trigger ${helpOpen ? 'on' : ''}`}
            onClick={toggleHelp}
            aria-label={helpOpen ? '收起流程说明' : '查看流程说明'}
            aria-expanded={helpOpen}
            aria-controls="mix-help"
          >
            ?
          </button>
          {helpOpen && (
            <div id="mix-help" className="help-popover" role="status">
              调配 <span>→</span> 拍照 <span>→</span> 发布
            </div>
          )}
        </div>
      </div>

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
        <button
          className={`btn serve ${serveVisuallyInactive ? 'is-inactive' : ''}`}
          onClick={serve}
          disabled={locked}
          title={empty && !airServeUnlocked ? `空杯尝试 ${emptyAttempt}/10` : ''}
        >
          SERVE →
        </button>
      </div>
    </div>
  );
}
