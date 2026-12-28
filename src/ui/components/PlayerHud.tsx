import { motion } from 'motion/react';
import { RELIC_DEFS, type PlayerState } from '../../engine/index.ts';

interface PlayerHudProps {
  player: PlayerState;
  isActive: boolean;
  isShaking?: boolean;
  compact?: boolean;
  statusTag?: string;
  onInspectPlayer?: () => void;
}

export function PlayerHud({
  player,
  isActive,
  isShaking = false,
  compact = false,
  statusTag,
  onInspectPlayer,
}: PlayerHudProps) {
  const hpPct = Math.max(0, Math.min(100, (player.hp / player.maxHp) * 100));
  const isBlack = player.id === 'black';
  const maxVisibleRelics = compact ? 3 : 4;
  const visibleRelics = player.relics.slice(0, maxVisibleRelics);
  const overflowRelics = Math.max(0, player.relics.length - maxVisibleRelics);

  return (
    <motion.button
      type="button"
      onClick={onInspectPlayer}
      animate={isShaking ? { x: [0, -6, 6, -4, 4, 0] } : { x: 0 }}
      transition={{ duration: 0.34 }}
      title="点击查看棋手状态、增益与秘宝详情"
      className={`glass-panel btn-press hover-lift w-full text-left rounded-2xl transition-colors cursor-pointer ${
        compact ? 'px-2.5 py-2' : 'px-3.5 py-2.5'
      }`}
      style={{
        borderColor: isActive ? 'var(--accent-2)' : 'var(--hairline)',
      }}
    >
      {/* Top row: Avatar Stone + Name + Relic mini-tags (compact) + HP/Shield */}
      <div className="flex items-center justify-between gap-1.5">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className={`w-3.5 h-3.5 rounded-full shrink-0 ${isBlack ? 'stone-black' : 'stone-white'}`} />
          <span className="font-serif-title font-bold text-xs sm:text-sm truncate">{player.name}</span>
          {statusTag && (
            <span
              className="w-1.5 h-1.5 rounded-full shrink-0"
              style={{ background: isActive ? 'var(--accent)' : 'transparent' }}
            />
          )}
        </div>

        <div className="flex items-center gap-1 tabular-nums font-bold text-xs shrink-0">
          <span style={{ color: hpPct <= 35 ? 'var(--danger)' : 'var(--ink)' }}>
            {player.hp}
            <span className="text-[10px] font-normal opacity-55">/{player.maxHp}</span>
          </span>
          {player.shield > 0 && (
            <span
              className="px-1.5 py-0.5 rounded-full text-[10px] leading-none font-semibold tabular-nums"
              style={{ background: 'rgba(59,130,196,0.18)', color: 'var(--shield)' }}
            >
              盾{player.shield}
            </span>
          )}
        </div>
      </div>

      {/* Sleek HP Bar */}
      <div className="h-1.5 mt-1.5 rounded-full overflow-hidden bg-black/15">
        <motion.div
          className="h-full rounded-full"
          animate={{ width: `${hpPct}%` }}
          transition={{ type: 'spring', stiffness: 260, damping: 30 }}
          style={{
            background:
              hpPct <= 35
                ? 'linear-gradient(90deg, #b8322c, #e56256)'
                : 'linear-gradient(90deg, var(--heal), #4ed19a)',
          }}
        />
      </div>

      {/* Bottom row: Aura beads + Relic badges (shown on both landscape & compact portrait!) */}
      <div className="mt-1.5 flex items-center justify-between gap-1.5 min-h-[18px]">
        <div className="flex items-center gap-1 shrink-0">
          {Array.from({ length: 5 }, (_, i) => (
            <span
              key={i}
              className="w-1.5 h-1.5 rounded-full transition-colors"
              style={{
                background: i < player.aura ? 'var(--accent-2)' : 'rgba(140,130,110,0.22)',
              }}
            />
          ))}
          {player.bonusLineDamage > 0 && (
            <span
              className="ml-1 text-[10px] leading-none px-1.5 py-0.5 rounded tabular-nums font-bold"
              style={{ background: 'rgba(224,142,38,0.18)', color: '#e08e26' }}
            >
              剑+{player.bonusLineDamage}
            </span>
          )}
          {(player.damageMultiplier ?? 1) > 1 && (
            <span
              className="text-[10px] leading-none px-1.5 py-0.5 rounded tabular-nums font-bold"
              style={{ background: 'rgba(217,83,79,0.2)', color: '#d9534f' }}
            >
              锋×{Number((player.damageMultiplier ?? 1).toFixed(2))}
            </span>
          )}
        </div>

        {visibleRelics.length > 0 && (
          <div className="flex items-center gap-1 flex-wrap justify-end">
            {visibleRelics.map((rid) => {
              const def = RELIC_DEFS[rid];
              return (
                <span
                  key={rid}
                  className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded-md text-[10px] font-semibold"
                  style={{
                    background: `${def.accentHex}20`,
                    border: `1px solid ${def.accentHex}55`,
                    color: def.accentHex,
                  }}
                >
                  <span className="font-serif-title font-bold">{def.glyph}</span>
                  {!compact && <span className="max-w-[42px] truncate">{def.name.slice(0, 2)}</span>}
                </span>
              );
            })}
            {overflowRelics > 0 && (
              <span
                className="text-[10px] px-1 rounded font-mono font-bold"
                style={{ background: 'rgba(140,130,110,0.18)', color: 'var(--ink-soft)' }}
              >
                +{overflowRelics}
              </span>
            )}
          </div>
        )}
      </div>
    </motion.button>
  );
}
