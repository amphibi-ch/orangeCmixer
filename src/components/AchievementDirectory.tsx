import { useEffect, useRef } from 'react';
import {
  ACHIEVEMENT_CATALOG,
  achievementProgressLabel,
} from '../lib/achievements';
import { useStore } from '../state/store';

interface AchievementDirectoryProps {
  open: boolean;
  onClose: () => void;
}

export default function AchievementDirectory({ open, onClose }: AchievementDirectoryProps) {
  const progress = useStore((s) => s.achievementProgress);
  const closeRef = useRef<HTMLButtonElement>(null);
  const unlockedCount = Object.keys(progress.unlocked).length;

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
      if (event.key === 'Tab') {
        event.preventDefault();
        closeRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  return (
    <div
      className={`achievement-directory-shell ${open ? 'open' : ''}`}
      aria-hidden={!open}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className="achievement-directory"
        role="dialog"
        aria-modal="true"
        aria-labelledby="achievement-directory-title"
      >
        <header className="achievement-directory-head">
          <div>
            <span className="achievement-directory-eyebrow">C-MIX SERVICE RECORD</span>
            <h2 id="achievement-directory-title">成就目录</h2>
          </div>
          <div className="achievement-directory-score">
            <b>{unlockedCount}</b>
            <span>/ {ACHIEVEMENT_CATALOG.length}<small>UNLOCKED</small></span>
          </div>
          <button ref={closeRef} onClick={onClose} aria-label="关闭成就目录">×</button>
        </header>

        <div className="achievement-ledger">
          {ACHIEVEMENT_CATALOG.map((achievement) => {
            const unlockedAt = progress.unlocked[achievement.id];
            const unlocked = Boolean(unlockedAt);
            return (
              <article
                key={achievement.id}
                className={`achievement-entry achievement-${achievement.tone} ${unlocked ? 'unlocked' : 'locked'}`}
              >
                <span className="achievement-entry-code">{achievement.code}</span>
                <span className="achievement-entry-mark" aria-hidden>{unlocked ? '◆' : '◇'}</span>
                <div className="achievement-entry-copy">
                  <h3>{achievement.name}</h3>
                  <p>{unlocked ? achievement.description : achievement.criterion}</p>
                  {unlocked && <small>{achievement.criterion}</small>}
                </div>
                <div className="achievement-entry-status">
                  <b>{achievementProgressLabel(achievement, progress)}</b>
                  {unlockedAt && (
                    <time dateTime={unlockedAt}>
                      {new Date(unlockedAt).toLocaleDateString('zh-CN')}
                    </time>
                  )}
                </div>
              </article>
            );
          })}
        </div>
        <footer className="achievement-directory-foot">
          进度保存在当前浏览器 · {progress.totalPosts} POSTS RECORDED
        </footer>
      </section>
    </div>
  );
}
