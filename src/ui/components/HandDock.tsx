import { motion } from 'motion/react';
import { STONE_DEFS, type PlayerState, type StoneKind } from '../../engine/index.ts';
import { StoneBadge } from './StoneBadge.tsx';

interface HandDockProps {
  player: PlayerState;
  selectedIndex: number;
  canAct: boolean;
  swiftBonusActive: boolean;
  onSelect: (idx: number) => void;
  onInspectStoneKind: (kind: StoneKind) => void;
  onReroll: () => void;
  compact?: boolean;
}

export function HandDock({
  player,
  selectedIndex,
  canAct,
  swiftBonusActive,
  onSelect,
  onInspectStoneKind,
  onReroll,
  compact = false,
}: HandDockProps) {
  const nextDef = STONE_DEFS[player.nextStone];

  return (
    <div className={`glass-panel rounded-2xl flex flex-col ${compact ? 'p-2 gap-1.5' : 'p-3 gap-2.5'}`}>
      {/* Compact utility row */}
      <div className="flex items-center justify-between gap-2 px-0.5">
        <button
          type="button"
          onClick={() => onInspectStoneKind(player.nextStone)}
          className="flex items-center gap-1.5 text-[11px] cursor-pointer"
          title={`下颗预览：${nextDef.name}（点击查看能力）`}
        >
          <span style={{ color: 'var(--ink-soft)' }}>
            {swiftBonusActive ? '连星再落' : '下颗'}
          </span>
          <div className="w-4 h-4">
            <StoneBadge owner={player.id} kind={player.nextStone} />
          </div>
          <span className="font-serif-title font-semibold text-xs">{nextDef.shortName}</span>
        </button>

        <button
          type="button"
          disabled={!canAct || player.rerollCharges <= 0}
          onClick={onReroll}
          className="btn-press hover-lift text-[11px] px-2.5 py-0.5 rounded-full font-semibold flex items-center gap-1 shrink-0 disabled:opacity-35 cursor-pointer"
          style={{
            background: player.rerollCharges > 0 ? 'var(--accent)' : 'rgba(140,130,110,0.16)',
            color: player.rerollCharges > 0 ? 'var(--accent-ink)' : 'var(--ink-soft)',
          }}
          title="洗牌重抽当前手牌（快捷键 R）"
        >
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 12a9 9 0 1 1-2.64-6.36L21 8" />
            <path d="M21 3v5h-5" />
          </svg>
          <span className="font-mono">
            {player.rerollCharges > 0 ? `×${player.rerollCharges}` : `${player.rerollCooldown}T`}
          </span>
        </button>
      </div>

      {/* Tactile Stone Tray: 1st tap selects, 2nd tap opens Stone Detail Modal */}
      <div
        className="grid gap-2"
        style={{
          gridTemplateColumns: `repeat(${player.hand.length}, minmax(0, 1fr))`,
        }}
      >
        {player.hand.map((kind, idx) => {
          const def = STONE_DEFS[kind];
          const selected = idx === selectedIndex;

          return (
            <motion.button
              key={`${idx}-${kind}`}
              type="button"
              whileTap={{ scale: 0.96 }}
              animate={{ y: selected ? -1.5 : 0 }}
              transition={{ type: 'spring', stiffness: 450, damping: 28 }}
              onClick={() => {
                if (selected) onInspectStoneKind(kind);
                else onSelect(idx);
              }}
              aria-label={`${def.shortName}，${selected ? '已选中，再点查看能力' : '点击选中'}`}
              className={`rounded-xl relative cursor-pointer transition-colors ${
                compact
                  ? 'py-1.5 px-2.5 flex items-center justify-center gap-2.5'
                  : 'py-2.5 px-2 flex flex-col items-center justify-center gap-1'
              }`}
              style={{
                background: selected ? 'var(--surface-raised)' : 'rgba(140,130,110,0.06)',
                border: selected
                  ? '1.5px solid var(--accent-2)'
                  : '1px solid var(--hairline)',
              }}
            >
              <span className="absolute top-1 left-1.5 text-[9px] font-mono opacity-40">
                {idx + 1}
              </span>
              {selected && (
                <span
                  className="absolute top-1 right-1.5 text-[9px] opacity-65"
                  style={{ color: 'var(--accent-2)' }}
                  title="再点查看详情"
                >
                  详
                </span>
              )}
              <div className={compact ? 'w-9 h-9 shrink-0' : 'w-11 h-11 shrink-0'}>
                <StoneBadge owner={player.id} kind={kind} />
              </div>
              <div className={compact ? 'text-left min-w-0' : 'text-center'}>
                <div className="font-serif-title font-bold text-xs leading-tight">
                  {def.shortName}
                </div>
                <div
                  className="text-[10px] leading-tight font-medium mt-0.5"
                  style={{ color: kind === 'plain' ? 'var(--ink-soft)' : def.accentHex }}
                >
                  {def.tag}
                </div>
              </div>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}
