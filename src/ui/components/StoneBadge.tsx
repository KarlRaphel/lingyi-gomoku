import { motion } from 'motion/react';
import { STONE_DEFS, type PlayerId, type StoneKind } from '../../engine/index.ts';

interface StoneBadgeProps {
  owner: PlayerId;
  kind: StoneKind;
  frozenTurns?: number;
  isLastMove?: boolean;
  isInspected?: boolean;
  sizeClass?: string;
  animateIn?: boolean;
}

export function StoneBadge({
  owner,
  kind,
  frozenTurns = 0,
  isLastMove = false,
  isInspected = false,
  sizeClass = 'w-full h-full',
  animateIn = false,
}: StoneBadgeProps) {
  const def = STONE_DEFS[kind];
  const isSpecial = kind !== 'plain';
  const isBlack = owner === 'black';

  return (
    <motion.div
      initial={animateIn ? { scale: 0.45, opacity: 0.3 } : false}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ type: 'spring', stiffness: 480, damping: 30 }}
      className={`relative rounded-full flex items-center justify-center select-none ${sizeClass} ${
        isBlack ? 'stone-black' : 'stone-white'
      }`}
    >
      {/* Restrained carved inlay ring for special stones (no harsh neon outline) */}
      {isSpecial && (
        <span
          className="absolute inset-[11%] rounded-full pointer-events-none"
          style={{
            border: `1.25px solid ${def.accentHex}`,
            opacity: isBlack ? 0.78 : 0.65,
          }}
        />
      )}

      {/* Carved serif seal glyph */}
      {isSpecial ? (
        <span
          className="font-serif-title font-black leading-none pointer-events-none"
          style={{
            fontSize: 'clamp(9px, 50%, 17px)',
            color: isBlack ? '#f8f0db' : def.accentHex,
            textShadow: isBlack ? `0 1px 4px ${def.accentHex}aa` : '0 1px 0 rgba(255,255,255,0.65)',
          }}
        >
          {def.glyph}
        </span>
      ) : (
        <span
          className="w-[14%] h-[14%] rounded-full pointer-events-none"
          style={{
            background: isBlack ? 'rgba(255,255,255,0.14)' : 'rgba(60,48,24,0.12)',
          }}
        />
      )}

      {/* Frozen frost crystal overlay */}
      {frozenTurns > 0 && (
        <div
          className="absolute inset-[-1px] rounded-full flex items-end justify-end pointer-events-none"
          style={{
            background: 'radial-gradient(circle, rgba(160,234,252,0.2), rgba(44,169,188,0.55))',
            border: '1.25px solid rgba(152,235,255,0.85)',
          }}
        >
          <span
            className="px-1 rounded-full text-[8px] font-bold leading-tight"
            style={{ background: '#0e4c5c', color: '#e4fbff' }}
          >
            {frozenTurns}
          </span>
        </div>
      )}

      {/* Inspected stone crisp gold focus ring */}
      {isInspected && (
        <span
          className="absolute -inset-[3px] rounded-full pointer-events-none"
          style={{
            border: '2px solid var(--accent-2)',
            boxShadow: '0 0 12px rgba(210,178,98,0.75)',
          }}
        />
      )}

      {/* Last move restrained indicator dot/ring */}
      {isLastMove && !isInspected && frozenTurns === 0 && (
        <span
          className="absolute -inset-[2px] rounded-full pointer-events-none"
          style={{
            border: '1.5px solid var(--accent-2)',
            opacity: 0.85,
          }}
        />
      )}
    </motion.div>
  );
}
