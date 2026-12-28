import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { sfx } from '../../audio/synth.ts';
import { renderBattleReportCard, type ShareCardOptions } from '../shareCard.ts';

interface ShareCardModalProps extends ShareCardOptions {
  onClose: () => void;
}

export function ShareCardModal({ onClose, ...opts }: ShareCardModalProps) {
  const [imgUrl, setImgUrl] = useState<string | null>(null);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [status, setStatus] = useState<string>('');

  useEffect(() => {
    let active = true;
    let url: string | null = null;
    renderBattleReportCard(opts)
      .then((b) => {
        if (!active) return;
        url = URL.createObjectURL(b);
        setBlob(b);
        setImgUrl(url);
      })
      .catch(() => {
        if (active) setStatus('生成失败，请重试');
      });

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
      window.removeEventListener('keydown', onKey);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSaveOrShare = async () => {
    if (!blob || !imgUrl) return;
    sfx.select();
    const filename = `lingyi-report-t${opts.game.turn}.png`;
    try {
      const file = new File([blob], filename, { type: 'image/png' });
      if (navigator.canShare?.({ files: [file] }) && navigator.share) {
        await navigator.share({
          title: '灵弈 · 战绩录',
          files: [file],
        });
        setStatus('已唤起系统分享');
        return;
      }
    } catch {
      // User cancelled share or unsupported — fall through to direct download
    }
    const a = document.createElement('a');
    a.href = imgUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setStatus('战绩长图已下载（手机也可长按图片保存）');
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[60] flex items-center justify-center p-4"
      style={{ background: 'rgba(6, 14, 11, 0.68)', backdropFilter: 'blur(12px)', WebkitBackdropFilter: 'blur(12px)' }}
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 8 }}
        transition={{ type: 'spring', stiffness: 380, damping: 30 }}
        onClick={(e) => e.stopPropagation()}
        className="glass-panel rounded-3xl p-4 sm:p-5 max-w-md w-full max-h-[90dvh] flex flex-col gap-3 overflow-hidden"
        style={{ background: 'var(--surface-raised)', borderColor: 'rgba(207, 169, 86, 0.4)' }}
      >
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-serif-title font-bold text-base">战绩分享卡</h3>
            <p className="text-[11px]" style={{ color: 'var(--ink-soft)' }}>
              长按图片可直接保存或发送给好友
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭战绩卡"
            className="glass-pill btn-press w-8 h-8 rounded-full flex items-center justify-center cursor-pointer"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="scroll-pane overflow-y-auto flex-1 flex items-center justify-center min-h-0">
          {imgUrl ? (
            <img
              src={imgUrl}
              alt="灵弈战绩分享卡"
              className="w-full max-h-[62dvh] object-contain rounded-2xl shadow-lg"
              style={{ WebkitTouchCallout: 'default', userSelect: 'auto' }}
            />
          ) : (
            <div className="py-16 text-xs" style={{ color: 'var(--ink-soft)' }}>
              正在绘制宣纸战报…
            </div>
          )}
        </div>

        {status && (
          <div className="text-center text-[11px]" style={{ color: 'var(--accent-2)' }}>
            {status}
          </div>
        )}

        <div className="flex gap-2">
          <button
            type="button"
            disabled={!imgUrl}
            onClick={handleSaveOrShare}
            className="btn-press hover-lift flex-1 py-2.5 rounded-2xl font-serif-title font-bold text-sm cursor-pointer disabled:opacity-50"
            style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
          >
            保存 / 分享图片
          </button>
          <button
            type="button"
            onClick={onClose}
            className="btn-press px-4 py-2.5 rounded-2xl text-xs font-semibold cursor-pointer"
            style={{ border: '1px solid var(--hairline)' }}
          >
            返回
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}
