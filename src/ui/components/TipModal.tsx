import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { sfx } from '../../audio/synth.ts';
import { UpdateCheckRow } from './UpdateCheckRow.tsx';

interface TipModalProps {
  onClose: () => void;
}

const CHANNELS = [
  {
    id: 'wechat' as const,
    label: '微信赞赏',
    shortLabel: '微信',
    src: '/gomoku/tip-wechat.png',
    dotColor: '#246c58',
    ringColor: 'rgba(36, 108, 88, 0.28)',
    hint: '微信扫一扫或长按识别',
  },
  {
    id: 'alipay' as const,
    label: '支付宝',
    shortLabel: '支付宝',
    src: '/gomoku/tip-alipay.png',
    dotColor: '#2c6fae',
    ringColor: 'rgba(44, 111, 174, 0.28)',
    hint: '支付宝扫一扫或长按保存',
  },
] as const;

export function TipModal({ onClose }: TipModalProps) {
  const [activeTab, setActiveTab] = useState<'wechat' | 'alipay'>('wechat');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18 }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: 'rgba(6, 14, 11, 0.56)', backdropFilter: 'blur(12px)', WebkitBackdropFilter: 'blur(12px)' }}
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 8 }}
        transition={{ type: 'spring', stiffness: 380, damping: 30 }}
        className="glass-panel rounded-3xl w-full max-w-lg max-h-[88dvh] flex flex-col overflow-hidden"
        style={{
          background: 'var(--surface-raised)',
          borderColor: 'rgba(207, 169, 86, 0.36)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between px-5 py-3.5 border-b"
          style={{ borderColor: 'var(--hairline)' }}
        >
          <div className="flex items-center gap-2">
            <span
              className="w-7 h-7 rounded-full flex items-center justify-center"
              style={{ background: 'rgba(207, 169, 86, 0.18)', color: 'var(--accent-2)' }}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M7 10v12" />
                <path d="M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88Z" />
              </svg>
            </span>
            <div>
              <h2 className="font-serif-title font-bold text-base sm:text-lg leading-tight">
                赞赏支持
              </h2>
              <p className="text-[11px]" style={{ color: 'var(--ink-soft)' }}>
                若《灵弈》伴你度过一段好时光，欢迎请作者喝杯茶
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="关闭赞赏窗口"
            className="glass-pill btn-press w-8 h-8 rounded-full flex items-center justify-center cursor-pointer shrink-0"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Body */}
        <div className="scroll-pane overflow-y-auto p-4 sm:p-5">
          {/* Narrow phones: segmented tab switcher for large, effortless single-QR scan */}
          <div className="sm:hidden space-y-3">
            <div
              className="grid grid-cols-2 p-1 rounded-2xl"
              style={{ background: 'rgba(140, 130, 110, 0.14)' }}
            >
              {CHANNELS.map((ch) => (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => {
                    sfx.select();
                    setActiveTab(ch.id);
                  }}
                  className="btn-press py-1.5 rounded-xl font-serif-title font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                  style={
                    activeTab === ch.id
                      ? { background: 'var(--surface-raised)', color: 'var(--ink)', boxShadow: '0 2px 8px rgba(0,0,0,0.1)' }
                      : { color: 'var(--ink-soft)' }
                  }
                >
                  <span className="w-2 h-2 rounded-full" style={{ background: ch.dotColor }} />
                  {ch.label}
                </button>
              ))}
            </div>

            {CHANNELS.filter((c) => c.id === activeTab).map((ch) => (
              <div
                key={ch.id}
                className="rounded-2xl p-4 flex flex-col items-center gap-2.5 border"
                style={{
                  background: '#fbf7ec',
                  borderColor: ch.ringColor,
                  boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.9), 0 6px 18px rgba(32, 24, 10, 0.1)',
                }}
              >
                <img
                  src={ch.src}
                  alt={ch.label}
                  className="w-52 h-52 rounded-xl object-contain"
                  style={{ WebkitTouchCallout: 'default', userSelect: 'auto' }}
                />
                <div className="text-[11px] font-medium" style={{ color: '#5c5340' }}>
                  {ch.hint}
                </div>
              </div>
            ))}
          </div>

          {/* Medium / Landscape / Desktop: harmonious side-by-side rice-paper cards */}
          <div className="hidden sm:grid grid-cols-2 gap-4">
            {CHANNELS.map((ch) => (
              <div
                key={ch.id}
                className="rounded-2xl p-3.5 flex flex-col items-center gap-2 border"
                style={{
                  background: '#fbf7ec',
                  borderColor: ch.ringColor,
                  boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.92), 0 8px 20px rgba(32, 24, 10, 0.12)',
                }}
              >
                <div className="flex items-center gap-1.5 pt-0.5">
                  <span className="w-2 h-2 rounded-full" style={{ background: ch.dotColor }} />
                  <span className="font-serif-title font-bold text-sm tracking-wide" style={{ color: '#1b2722' }}>
                    {ch.label}
                  </span>
                </div>
                <img
                  src={ch.src}
                  alt={ch.label}
                  className="w-44 h-44 rounded-xl object-contain"
                  style={{ WebkitTouchCallout: 'default', userSelect: 'auto' }}
                />
                <span className="text-[11px]" style={{ color: '#6b614d' }}>
                  {ch.hint}
                </span>
              </div>
            ))}
          </div>

          <p className="text-center text-[11px] mt-3.5" style={{ color: 'var(--ink-soft)' }}>
            纯离线开源小游，无广告无内购 · 感谢每一份心意
          </p>

          <UpdateCheckRow />
        </div>
      </motion.div>
    </motion.div>
  );
}
