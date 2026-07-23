import { useCallback, useEffect, useRef, useState } from 'react';
import { useStore } from './state/store';
import Stage2D from './components/Stage2D';
import MixingUI from './components/MixingUI';
import PhotoUI from './components/PhotoUI';
import SendingOverlay from './components/SendingOverlay';
import SNSPost from './components/SNSPost';
import AchievementDirectory from './components/AchievementDirectory';
import AchievementToast from './components/AchievementToast';
import { ACHIEVEMENT_CATALOG } from './lib/achievements';

export default function App() {
  const phase = useStore((s) => s.phase);
  const muted = useStore((s) => s.muted);
  const reduced = useStore((s) => s.reducedMotion);
  const achievementProgress = useStore((s) => s.achievementProgress);
  const [directoryOpen, setDirectoryOpen] = useState(false);
  const directoryTriggerRef = useRef<HTMLButtonElement>(null);
  const unlockedCount = Object.keys(achievementProgress.unlocked).length;

  const closeDirectory = useCallback(() => {
    setDirectoryOpen(false);
    requestAnimationFrame(() => directoryTriggerRef.current?.focus());
  }, []);

  // serving 过渡：调配台退场后进入拍照
  useEffect(() => {
    if (phase !== 'serving') return;
    const t = setTimeout(() => useStore.getState().enterPhoto(), reduced ? 100 : 900);
    return () => clearTimeout(t);
  }, [phase, reduced]);

  const inSns = phase === 'posting' || phase === 'comments' || phase === 'remix';
  const showStage = !inSns;

  useEffect(() => {
    if (inSns) setDirectoryOpen(false);
  }, [inSns]);

  return (
    <div className={`app ${reduced ? 'reduced' : ''}`}>
      {/* 发帖页有 C-GRAM 自己的品牌头，全局顶栏让位，避免双品牌头 */}
      {!inSns && (
        <header className="topbar">
          <div className="brand">
            <h1>C-MIX STUDIO</h1>
            <span className="sub">橙C美式调配器 · Orange C Americano Atelier</span>
          </div>
          <div className="topbar-actions">
            <button
              ref={directoryTriggerRef}
              className="achievement-nav"
              onClick={() => setDirectoryOpen(true)}
              aria-haspopup="dialog"
              aria-expanded={directoryOpen}
            >
              <span aria-hidden>◆</span>
              <b>ACHIEVEMENTS</b>
              <i>{unlockedCount}/{ACHIEVEMENT_CATALOG.length}</i>
            </button>
            <button className="mute" onClick={() => useStore.getState().toggleMute()} title={muted ? '取消静音' : '静音'}>
              {muted ? '🔇 MUTED' : '🔊 SOUND'}
            </button>
          </div>
        </header>
      )}

      <main className="stage">
        {showStage && <Stage2D />}

        {phase === 'shutter' && (
          <>
            <div className="focus-frame">
              <span />
              <i>AF · ORANGE-C</i>
            </div>
            <div className="flash" />
          </>
        )}

        <SendingOverlay />
        <SNSPost />
      </main>

      {!inSns && (
        <footer className="dock">
          {phase === 'mixing' && <MixingUI />}
          {phase === 'serving' && <div className="serving-note">SERVING… 准备拍照。</div>}
          {phase === 'photo' && <PhotoUI />}
        </footer>
      )}

      <div className="grain" aria-hidden />
      <div className="vignette" aria-hidden />
      <AchievementDirectory open={directoryOpen && !inSns} onClose={closeDirectory} />
      <AchievementToast />
    </div>
  );
}
