import { useEffect, useState } from 'react';
import { useStore } from '../state/store';

export default function AchievementToast() {
  const achievement = useStore((s) => s.achievementQueue[0]);
  const dismissAchievement = useStore((s) => s.dismissAchievement);
  const [motionState, setMotionState] = useState<'hidden' | 'shown' | 'leaving'>('hidden');

  useEffect(() => {
    if (!achievement) return;
    setMotionState('hidden');
    const enterFrame = requestAnimationFrame(() => setMotionState('shown'));
    const beginExit = window.setTimeout(() => setMotionState('leaving'), 2800);
    const finishExit = window.setTimeout(dismissAchievement, 3100);
    return () => {
      cancelAnimationFrame(enterFrame);
      clearTimeout(beginExit);
      clearTimeout(finishExit);
    };
  }, [achievement, dismissAchievement]);

  if (!achievement) return null;

  const dismiss = () => {
    setMotionState('leaving');
    window.setTimeout(dismissAchievement, 240);
  };

  return (
    <aside
      className={`achievement-toast achievement-${achievement.tone} ${motionState}`}
      role="status"
      aria-live="polite"
      aria-atomic="true"
    >
      <span className="achievement-toast-mark" aria-hidden>◆</span>
      <div>
        <span className="achievement-kicker">ACHIEVEMENT UNLOCKED · {achievement.code}</span>
        <b>{achievement.name}</b>
        <small>{achievement.description}</small>
      </div>
      <button onClick={dismiss} aria-label="收起成就通知">×</button>
    </aside>
  );
}
