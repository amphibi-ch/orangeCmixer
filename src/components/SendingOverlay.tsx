import { useEffect, useRef } from 'react';
import { useStore } from '../state/store';

/**
 * 第三幕：Glamour 照片处理 + 发送动画。
 * 裁切框 → 曝光/对比度/颗粒处理 → 铬银进度线 → 推入 → SENT。
 * 约 1.9 秒，无星星闪粉。
 */
export default function SendingOverlay() {
  const phase = useStore((s) => s.phase);
  const post = useStore((s) => s.post);
  const reduced = useStore((s) => s.reducedMotion);
  const fired = useRef(false);

  useEffect(() => {
    if (phase !== 'sending' || fired.current) return;
    fired.current = true;
    const t = setTimeout(
      () => {
        useStore.getState().sendingDone();
        fired.current = false;
      },
      reduced ? 420 : 1950,
    );
    return () => clearTimeout(t);
  }, [phase, reduced]);

  if (phase !== 'sending' || !post) return null;

  return (
    <div className="sending-overlay">
      <div className="send-photo-wrap">
        <img src={post.photo} alt="橙C美式成片" className="send-photo" />
        {/* 锐利裁切框 */}
        <span className="crop c1" />
        <span className="crop c2" />
        <span className="crop c3" />
        <span className="crop c4" />
        {/* 铬银进度线 */}
        <div className="chrome-line" />
      </div>
      <div className="send-status">
        <span className="send-processing">PROCESSING · 曝光 / 对比度 / 颗粒</span>
        <span className="send-sent">SENT ✓</span>
      </div>
    </div>
  );
}
