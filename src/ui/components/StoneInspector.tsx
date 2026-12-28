import { motion } from 'motion/react';
import type { ProjectedLineOutcome, StoneInspection } from '../../engine/index.ts';
import { StoneBadge } from './StoneBadge.tsx';

interface StoneInspectorProps {
  info: StoneInspection;
  onClose: () => void;
  compact?: boolean;
}

function OutcomeBadges({ outcome }: { outcome: ProjectedLineOutcome }) {
  return (
    <div className="flex items-center flex-wrap gap-1.5 text-[11px] font-semibold">
      <span className="font-mono font-bold" style={{ color: 'var(--danger)' }}>
        {outcome.rawDamage} 伤
      </span>
      {outcome.doubleMultiplier > 1 && (
        <span className="px-1.5 py-0.2 rounded" style={{ background: 'rgba(224,142,38,0.18)', color: '#d98824' }}>
          倍×{outcome.doubleMultiplier}
        </span>
      )}
      {outcome.comboMultiplier > 1 && (
        <span className="px-1.5 py-0.2 rounded" style={{ background: 'rgba(207,169,86,0.22)', color: 'var(--accent-2)' }}>
          连×{outcome.comboMultiplier}
        </span>
      )}
      {outcome.piercingDamage > 0 && (
        <span className="px-1.5 py-0.2 rounded" style={{ background: 'rgba(155,77,202,0.18)', color: '#a85cd6' }}>
          穿甲
        </span>
      )}
      {outcome.healAmount > 0 && (
        <span style={{ color: 'var(--heal)' }}>+{outcome.healAmount}♥</span>
      )}
      {outcome.shieldGained > 0 && (
        <span style={{ color: 'var(--shield)' }}>+{outcome.shieldGained}盾</span>
      )}
      {outcome.keepsAnchor && (
        <span style={{ color: 'var(--ink-soft)' }}>留场</span>
      )}
    </div>
  );
}

export function StoneInspector({ info, onClose, compact = false }: StoneInspectorProps) {
  const { cell, def, axes, activeAxisCount, bestSingle, projectedMulti } = info;
  const sideLabel = cell.owner === 'black' ? '黑' : '白';

  return (
    <motion.div
      initial={{ opacity: 0, y: 8, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 10, scale: 0.96, transition: { duration: 0.16, ease: [0.22, 1, 0.36, 1] } }}
      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
      className={`glass-panel rounded-2xl ${compact ? 'p-2.5' : 'p-3.5'} space-y-2.5`}
    >
      {/* Stone Identity Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 shrink-0">
            <StoneBadge owner={cell.owner} kind={cell.kind} frozenTurns={cell.frozenTurns} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="font-serif-title font-bold text-sm">{def.shortName}</span>
              <span
                className="text-[10px] px-1.5 py-0.2 rounded-full font-semibold"
                style={{ background: 'rgba(140,130,110,0.16)', color: 'var(--ink-soft)' }}
              >
                {sideLabel}子
              </span>
              {cell.frozenTurns > 0 && (
                <span
                  className="text-[10px] px-1.5 py-0.2 rounded-full font-semibold"
                  style={{ background: 'rgba(44,169,188,0.2)', color: '#2ca9bc' }}
                >
                  冰封 {cell.frozenTurns}T
                </span>
              )}
            </div>
            <div className="text-[11px] mt-0.5 leading-snug" style={{ color: 'var(--ink-soft)' }}>
              {def.summary}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="关闭检视"
          className="btn-press w-6 h-6 rounded-full flex items-center justify-center text-xs shrink-0 cursor-pointer"
          style={{ background: 'rgba(140,130,110,0.16)', color: 'var(--ink-soft)' }}
        >
          ✕
        </button>
      </div>

      {/* 4-Axis Line Progress */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-[11px]">
          <span className="font-semibold">
            {activeAxisCount > 0 ? `已连 ${activeAxisCount} 条活线` : '尚未成势'}
          </span>
          <span style={{ color: 'var(--ink-soft)' }}>四向连珠</span>
        </div>

        <div className="grid grid-cols-4 gap-1.5">
          {axes.map((ax) => {
            const hot = ax.canComplete && ax.contiguousLen >= 3;
            const alive = ax.canComplete && ax.contiguousLen >= 2;
            return (
              <div
                key={ax.direction}
                className="rounded-xl py-1.5 px-1 text-center"
                style={{
                  background: !ax.canComplete
                    ? 'rgba(140,130,110,0.08)'
                    : hot
                      ? 'rgba(207,169,86,0.22)'
                      : alive
                        ? 'rgba(57,168,136,0.14)'
                        : 'rgba(140,130,110,0.1)',
                  border: hot
                    ? '1px solid rgba(207,169,86,0.55)'
                    : alive
                      ? '1px solid rgba(57,168,136,0.38)'
                      : '1px solid transparent',
                  opacity: ax.canComplete ? 1 : 0.45,
                }}
              >
                <div className="text-[10px]" style={{ color: 'var(--ink-soft)' }}>{ax.label}</div>
                <div className="font-mono font-bold text-xs mt-0.5">
                  {ax.canComplete ? `${ax.contiguousLen}/5` : '封死'}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Projected Line-Completion Outcomes */}
      <div
        className="rounded-xl p-2.5 space-y-1.5"
        style={{ background: 'var(--surface-raised)', border: '1px solid var(--hairline)' }}
      >
        {bestSingle ? (
          <>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px]" style={{ color: 'var(--ink-soft)' }}>单线成行</span>
              <OutcomeBadges outcome={bestSingle} />
            </div>

            {projectedMulti && (
              <div
                className="pt-1.5 border-t flex items-center justify-between gap-2"
                style={{ borderColor: 'var(--hairline)' }}
              >
                <span className="text-[11px] font-semibold" style={{ color: 'var(--accent-2)' }}>
                  {projectedMulti.axisCount}线齐成
                </span>
                <OutcomeBadges outcome={projectedMulti.outcome} />
              </div>
            )}
          </>
        ) : (
          <div className="text-[11px] text-center" style={{ color: 'var(--ink-soft)' }}>
            四向均已封堵，需爆裂或策反破局
          </div>
        )}
      </div>
    </motion.div>
  );
}
