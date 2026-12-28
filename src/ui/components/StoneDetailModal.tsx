import { motion } from 'motion/react';
import { STONE_DEFS, type PlayerId, type StoneKind } from '../../engine/index.ts';
import { StoneBadge } from './StoneBadge.tsx';

interface StoneDetailModalProps {
  owner: PlayerId;
  kind: StoneKind;
  onClose: () => void;
}

const TIMING_LABEL: Record<string, string> = {
  passive: '被动积势',
  on_place: '落子即发',
  on_line: '成行触发',
  both: '落子 & 成行',
};

const RARITY_LABEL: Record<string, string> = {
  common: '凡品',
  rare: '稀有',
  epic: '珍品',
  legendary: '传说',
};

export function StoneDetailModal({ owner, kind, onClose }: StoneDetailModalProps) {
  const def = STONE_DEFS[kind];

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.15 }}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-sm"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.93, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.94, y: 8 }}
        transition={{ type: 'spring', stiffness: 420, damping: 30 }}
        onClick={(e) => e.stopPropagation()}
        className="glass-panel rounded-3xl p-5 max-w-xs w-full space-y-3.5"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 shrink-0">
              <StoneBadge owner={owner} kind={kind} />
            </div>
            <div>
              <h3 className="font-serif-title font-bold text-base">{def.name}</h3>
              <div className="flex items-center gap-1.5 mt-0.5 text-[10px] font-semibold">
                <span className="px-1.5 py-0.2 rounded" style={{ background: `${def.accentHex}22`, color: def.accentHex }}>
                  {RARITY_LABEL[def.rarity]}
                </span>
                <span className="px-1.5 py-0.2 rounded" style={{ background: 'rgba(140,130,110,0.16)', color: 'var(--ink-soft)' }}>
                  {TIMING_LABEL[def.timing]}
                </span>
                <span style={{ color: 'var(--ink-soft)' }}>权重 {def.weight}%</span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="关闭棋子说明"
            className="btn-press w-7 h-7 rounded-full flex items-center justify-center text-xs cursor-pointer shrink-0"
            style={{ background: 'rgba(140,130,110,0.16)' }}
          >
            ✕
          </button>
        </div>

        <p
          className="text-xs leading-relaxed rounded-2xl p-3.5"
          style={{ background: 'var(--surface-raised)', border: '1px solid var(--hairline)', color: 'var(--ink)' }}
        >
          {def.detail}
        </p>
      </motion.div>
    </motion.div>
  );
}
