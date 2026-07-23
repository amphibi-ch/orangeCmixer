import { useEffect } from 'react';
import { useStore } from '../state/store';

const RESULT_LABEL: Record<string, string> = {
  success: 'CERTIFIED SERVE ✓',
  muddy_layer: '浑汤事故',
  sour_bitter: '酸苦双杀',
  too_sweet: '糖超标',
  watery: '水感过重',
  burnt_medicine: '焦糖中药',
  pulp_aquarium: '果肉水族馆',
  bubble_chaos: '气泡火山',
  pretty_but_bad: '照骗型选手',
  coffee_overload: '咖啡霸凌',
  orange_overload: '橙汁独大',
};

export default function SNSPost() {
  const post = useStore((s) => s.post);
  const visible = useStore((s) => s.visibleComments);
  const phase = useStore((s) => s.phase);
  const { addComment, remix, finishRemix } = useStore.getState();

  // 评论逐条刷出
  useEffect(() => {
    if (!post || visible >= post.comments.length) return;
    const t = setTimeout(addComment, visible === 0 ? 500 : 650 + Math.random() * 500);
    return () => clearTimeout(t);
  }, [post, visible, addComment]);

  if (!post || (phase !== 'posting' && phase !== 'comments' && phase !== 'remix')) return null;
  const r = post.recipe;
  const ev = post.evaluation;
  const photoFailed = post.photoIssue === 'overexposed';

  const summary: string[] = [
    `橙汁 ${r.orangeJuice}ml（${r.orangeType === 'sour' ? '偏酸' : '甜橙'}）`,
    `浓缩 ${r.espresso}ml（${r.roast === 'light' ? '浅烘' : r.roast === 'medium' ? '中深烘' : '深烘'}${r.extraction === 'over' ? '·过萃' : ''}）`,
    `糖浆 ${r.syrup}ml`,
    r.water > 0 ? `水 ${r.water}ml` : '',
    r.sparkling > 0 ? `气泡水 ${r.sparkling}ml` : '',
    `冰 ${r.ice}%（${r.iceType === 'crushed' ? '碎冰' : '整冰'}）`,
    r.pulp !== 'none' ? `果肉${r.pulp === 'lots' ? '多' : '少'}` : '',
    `${r.pourSpeed === 'slow' ? '慢倒' : r.pourSpeed === 'normal' ? '正常倒' : '暴力倒入'}${r.stirred ? '·已搅拌' : ''}${r.coffeeLast ? '·咖啡最后' : '·咖啡先倒'}`,
  ].filter(Boolean);

  return (
    <div className={`sns-page ${phase === 'remix' ? 'leaving' : ''}`}>
      <div className="sns-topbar">
        <span className="sns-logo">C-GRAM</span>
        <span className="sns-tag">post something expensive</span>
      </div>

      <article className="sns-card">
        <div className="sns-photo-wrap">
          <img src={post.photo} alt="我的橙C美式" className="sns-photo" />
        </div>

        <div className="sns-side">
          <header className="sns-user">
            <span className="avatar">{post.username[1]?.toUpperCase()}</span>
            <div>
              <b>{post.username}</b>
              <small>· just now · C-MIX STUDIO</small>
            </div>
            <span className={`result-badge ${!photoFailed && ev.success ? 'ok' : 'bad'}`}>
              {photoFailed ? 'HIGHLIGHTS BLOWN' : RESULT_LABEL[ev.result]}
            </span>
          </header>

          <div className="sns-meta">
            <span className="likes">♥ {post.likes.toLocaleString()} likes</span>
            <p className="sns-title">{post.title}</p>
            <p className="sns-recipe">{summary.join(' · ')}</p>
          </div>

          {post.achievements.length > 0 && (
            <section className="achievement-list" aria-label="本次解锁成就">
              {post.achievements.map((achievement, index) => (
                <div
                  key={achievement.id}
                  className={`achievement-card achievement-${achievement.tone}`}
                  style={{ animationDelay: `${160 + index * 90}ms` }}
                >
                  <span className="achievement-mark" aria-hidden>◆</span>
                  <div>
                    <span className="achievement-kicker">ACHIEVEMENT UNLOCKED</span>
                    <b>{achievement.name}</b>
                    <small>{achievement.description}</small>
                  </div>
                </div>
              ))}
            </section>
          )}

          <div className="sns-comments">
            {post.comments.slice(0, visible).map((c, i) => (
              <div key={`${c.username}-${i}`} className={`comment-thread ${c.reply ? 'has-reply' : ''}`}>
                <p className="comment">
                  <b>{c.username}</b> {c.text}
                </p>
                {c.reply && (
                  <p className="comment comment-reply">
                    <b>{c.reply.username}</b> {c.reply.text}
                  </p>
                )}
              </div>
            ))}
            {visible < post.comments.length && <p className="comment typing">typing…</p>}
          </div>

          <button className="btn remix" onClick={() => { remix(); setTimeout(finishRemix, 650); }}>
            ↺ REMIX 再调一杯
          </button>
        </div>
      </article>
    </div>
  );
}
