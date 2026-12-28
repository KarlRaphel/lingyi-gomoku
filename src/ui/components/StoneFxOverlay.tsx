import type { CSSProperties } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import type { ActiveFx } from '../../store/gameStore.ts';

interface StoneFxOverlayProps {
  boardSize: number;
  activeFx: ActiveFx | null;
  escalationLevel: number; // 0 = normal, 1 = turn 40+, 2 = turn 50+, 3 = turn 60+
}

// Deterministic rising ember seeds so particles never jump across re-renders
const EMBER_SPECS = [
  { left: 7, size: 3.5, dur: 4.1, delay: 0.0, drift: 14 },
  { left: 16, size: 2.5, dur: 3.6, delay: 1.2, drift: -12 },
  { left: 25, size: 4.0, dur: 4.7, delay: 0.5, drift: 18 },
  { left: 34, size: 2.8, dur: 3.8, delay: 2.1, drift: -10 },
  { left: 43, size: 3.2, dur: 4.3, delay: 0.9, drift: 16 },
  { left: 52, size: 4.2, dur: 3.5, delay: 1.7, drift: -15 },
  { left: 61, size: 2.6, dur: 4.5, delay: 0.3, drift: 12 },
  { left: 70, size: 3.6, dur: 3.9, delay: 2.5, drift: -18 },
  { left: 79, size: 3.0, dur: 4.2, delay: 1.1, drift: 10 },
  { left: 88, size: 4.0, dur: 3.7, delay: 0.6, drift: -14 },
  { left: 94, size: 2.6, dur: 4.4, delay: 1.9, drift: 8 },
  { left: 12, size: 3.2, dur: 3.4, delay: 2.8, drift: 15 },
  { left: 29, size: 3.8, dur: 4.0, delay: 1.5, drift: -16 },
  { left: 48, size: 2.8, dur: 3.3, delay: 0.8, drift: 19 },
  { left: 66, size: 4.2, dur: 4.6, delay: 2.2, drift: -11 },
  { left: 84, size: 3.4, dur: 3.5, delay: 1.4, drift: 13 },
  { left: 21, size: 4.5, dur: 3.2, delay: 0.4, drift: -20 },
  { left: 57, size: 3.8, dur: 3.1, delay: 2.0, drift: 17 },
  { left: 75, size: 4.4, dur: 3.6, delay: 0.2, drift: -13 },
  { left: 39, size: 3.2, dur: 3.8, delay: 2.6, drift: 11 },
];

const EIGHT_DIRS = [0, 45, 90, 135, 180, 225, 270, 315];
const SIX_DIRS = [0, 60, 120, 180, 240, 300];
const FOUR_DIAG = [45, 135, 225, 315];

export function StoneFxOverlay({ boardSize, activeFx, escalationLevel }: StoneFxOverlayProps) {
  const cellPct = 100 / boardSize;
  const cx = (col: number) => (col + 0.5) * cellPct;
  const cy = (row: number) => (row + 0.5) * cellPct;

  const emberCount = escalationLevel >= 3 ? 20 : escalationLevel === 2 ? 14 : escalationLevel === 1 ? 8 : 0;

  return (
    <>
      {/* Escalation ("天劫") Rising Ember Particle Field */}
      {emberCount > 0 && (
        <div className="absolute inset-0 overflow-hidden rounded-2xl pointer-events-none z-10">
          {EMBER_SPECS.slice(0, emberCount).map((e, i) => (
            <span
              key={i}
              className="ember-particle"
              style={
                {
                  left: `${e.left}%`,
                  width: `${e.size}px`,
                  height: `${e.size}px`,
                  background:
                    escalationLevel >= 3
                      ? i % 2 === 0
                        ? '#ff7842'
                        : '#ffd166'
                      : escalationLevel === 2
                        ? '#f59842'
                        : '#e8b244',
                  boxShadow:
                    escalationLevel >= 2
                      ? '0 0 8px rgba(255, 120, 56, 0.85)'
                      : '0 0 6px rgba(232, 178, 68, 0.7)',
                  '--ember-dur': `${e.dur}s`,
                  '--ember-delay': `${e.delay}s`,
                  '--ember-drift': `${e.drift}px`,
                } as CSSProperties
              }
            />
          ))}
        </div>
      )}

      {/* Stone-Specific Placement & Skill VFX Layer */}
      <AnimatePresence>
        {activeFx?.placedCoord && activeFx.placedKind && (
          <motion.svg
            key={`stone-fx-${activeFx.id}`}
            initial={{ opacity: 1 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="absolute inset-0 w-full h-full pointer-events-none z-20"
            viewBox="0 0 100 100"
          >
            {(() => {
              const px = cx(activeFx.placedCoord.c);
              const py = cy(activeFx.placedCoord.r);
              const kind = activeFx.placedKind;

              // 1. BOMB: Grand Thunder-Blast (White Flash + Dual Crimson-Gold Shockwaves + 8 Lightning Bolts + Debris Sparks)
              if (kind === 'bomb') {
                const rad = cellPct * 1.65;
                return (
                  <g>
                    {/* Core blazing flash */}
                    <motion.circle
                      cx={px}
                      cy={py}
                      fill="#fff6d6"
                      initial={{ r: cellPct * 0.2, opacity: 1 }}
                      animate={{ r: cellPct * 1.15, opacity: 0 }}
                      transition={{ duration: 0.34, ease: 'easeOut' }}
                    />
                    {/* Outer fiery blast ring */}
                    <motion.circle
                      cx={px}
                      cy={py}
                      fill="rgba(230, 82, 54, 0.26)"
                      stroke="#ff6a45"
                      strokeWidth={1.6}
                      initial={{ r: cellPct * 0.3, opacity: 0.98 }}
                      animate={{ r: rad, opacity: 0 }}
                      transition={{ duration: 0.58, ease: 'easeOut' }}
                    />
                    {/* Secondary golden pressure wave */}
                    <motion.circle
                      cx={px}
                      cy={py}
                      fill="none"
                      stroke="#ffd166"
                      strokeWidth={1.1}
                      initial={{ r: cellPct * 0.15, opacity: 0.95 }}
                      animate={{ r: rad * 1.18, opacity: 0 }}
                      transition={{ duration: 0.68, delay: 0.06, ease: 'easeOut' }}
                    />
                    {/* 8 radial jagged thunderbolts */}
                    {EIGHT_DIRS.map((deg, idx) => {
                      const a = (deg * Math.PI) / 180;
                      const midA = a + (idx % 2 === 0 ? 0.16 : -0.16);
                      const x1 = px + Math.cos(a) * cellPct * 0.25;
                      const y1 = py + Math.sin(a) * cellPct * 0.25;
                      const xm = px + Math.cos(midA) * cellPct * 0.95;
                      const ym = py + Math.sin(midA) * cellPct * 0.95;
                      const x2 = px + Math.cos(a) * rad * 1.05;
                      const y2 = py + Math.sin(a) * rad * 1.05;
                      return (
                        <motion.path
                          key={`bolt-${idx}`}
                          d={`M ${x1} ${y1} L ${xm} ${ym} L ${x2} ${y2}`}
                          fill="none"
                          stroke={idx % 2 === 0 ? '#ffe082' : '#ff7b54'}
                          strokeWidth={0.95}
                          strokeLinecap="round"
                          initial={{ pathLength: 0, opacity: 1 }}
                          animate={{ pathLength: 1, opacity: 0 }}
                          transition={{ duration: 0.45, delay: 0.02 * (idx % 3), ease: 'easeOut' }}
                        />
                      );
                    })}
                    {/* Fiery sparks bursting out of every destroyed stone */}
                    {activeFx.bombDestroyed?.map((pt, dIdx) => {
                      const dx = cx(pt.c);
                      const dy = cy(pt.r);
                      return (
                        <g key={`bd-${dIdx}`}>
                          <motion.circle
                            cx={dx}
                            cy={dy}
                            fill="#ff9e44"
                            initial={{ r: cellPct * 0.45, opacity: 0.95 }}
                            animate={{ r: cellPct * 0.85, opacity: 0 }}
                            transition={{ duration: 0.42, ease: 'easeOut' }}
                          />
                          {SIX_DIRS.map((deg, sIdx) => {
                            const radA = (deg * Math.PI) / 180;
                            return (
                              <motion.circle
                                key={sIdx}
                                r={0.75}
                                fill={sIdx % 2 === 0 ? '#ffd166' : '#ff5a36'}
                                initial={{ cx: dx, cy: dy, opacity: 1 }}
                                animate={{
                                  cx: dx + Math.cos(radA) * cellPct * 0.95,
                                  cy: dy + Math.sin(radA) * cellPct * 0.95,
                                  opacity: 0,
                                }}
                                transition={{ duration: 0.52, delay: 0.04, ease: 'easeOut' }}
                              />
                            );
                          })}
                        </g>
                      );
                    })}
                    {/* Cracked anchor golden shards */}
                    {activeFx.bombCrackedAnchors?.map((pt, aIdx) => (
                      <motion.circle
                        key={`ca-${aIdx}`}
                        cx={cx(pt.c)}
                        cy={cy(pt.r)}
                        fill="none"
                        stroke="#d2b262"
                        strokeWidth={1.2}
                        strokeDasharray="2 1.5"
                        initial={{ r: cellPct * 0.35, opacity: 1 }}
                        animate={{ r: cellPct * 0.85, opacity: 0 }}
                        transition={{ duration: 0.5, ease: 'easeOut' }}
                      />
                    ))}
                  </g>
                );
              }

              // 2. FREEZE: Rotating 6-Point Frost Snowflake Crystal + Ice Beams to Frozen Targets
              if (kind === 'freeze') {
                const arm = cellPct * 1.15;
                return (
                  <g>
                    <motion.circle
                      cx={px}
                      cy={py}
                      fill="rgba(72, 208, 238, 0.2)"
                      stroke="#7be8ff"
                      strokeWidth={1.1}
                      initial={{ r: cellPct * 0.2, opacity: 0.95 }}
                      animate={{ r: cellPct * 1.35, opacity: 0 }}
                      transition={{ duration: 0.65, ease: 'easeOut' }}
                    />
                    {SIX_DIRS.map((deg, i) => {
                      const a = (deg * Math.PI) / 180;
                      return (
                        <motion.line
                          key={i}
                          x1={px}
                          y1={py}
                          x2={px + Math.cos(a) * arm}
                          y2={py + Math.sin(a) * arm}
                          stroke="#c8f6ff"
                          strokeWidth={0.85}
                          strokeLinecap="round"
                          initial={{ pathLength: 0, opacity: 1 }}
                          animate={{ pathLength: 1, opacity: 0 }}
                          transition={{ duration: 0.55, ease: 'easeOut' }}
                        />
                      );
                    })}
                    {activeFx.freezeTargets?.map((pt, idx) => {
                      const tx = cx(pt.c);
                      const ty = cy(pt.r);
                      return (
                        <g key={`ft-${idx}`}>
                          <motion.line
                            x1={px}
                            y1={py}
                            x2={tx}
                            y2={ty}
                            stroke="#7be8ff"
                            strokeWidth={1.1}
                            initial={{ pathLength: 0, opacity: 0.95 }}
                            animate={{ pathLength: 1, opacity: 0 }}
                            transition={{ duration: 0.45, ease: 'easeOut' }}
                          />
                          <motion.circle
                            cx={tx}
                            cy={ty}
                            fill="none"
                            stroke="#a8f2ff"
                            strokeWidth={1.35}
                            initial={{ r: cellPct * 0.95, opacity: 0.95 }}
                            animate={{ r: cellPct * 0.44, opacity: 0 }}
                            transition={{ duration: 0.52, ease: 'easeInOut' }}
                          />
                        </g>
                      );
                    })}
                  </g>
                );
              }

              // 3. CORRUPT: Crimson-Violet Soul Tendril Arc + Conversion Vortex
              if (kind === 'corrupt') {
                const target = activeFx.corruptTarget;
                const tx = target ? cx(target.c) : px;
                const ty = target ? cy(target.r) : py;
                return (
                  <g>
                    <motion.circle
                      cx={px}
                      cy={py}
                      fill="rgba(184, 50, 106, 0.2)"
                      stroke="#e55a96"
                      strokeWidth={1.2}
                      initial={{ r: cellPct * 0.2, opacity: 0.95 }}
                      animate={{ r: cellPct * 1.25, opacity: 0 }}
                      transition={{ duration: 0.6, ease: 'easeOut' }}
                    />
                    {target && (
                      <>
                        <motion.line
                          x1={px}
                          y1={py}
                          x2={tx}
                          y2={ty}
                          stroke="#f06aa8"
                          strokeWidth={1.6}
                          strokeLinecap="round"
                          initial={{ pathLength: 0, opacity: 1 }}
                          animate={{ pathLength: 1, opacity: 0 }}
                          transition={{ duration: 0.45, ease: 'easeOut' }}
                        />
                        <motion.circle
                          cx={tx}
                          cy={ty}
                          fill="rgba(218, 72, 138, 0.3)"
                          stroke="#ffd1e8"
                          strokeWidth={1.4}
                          initial={{ r: cellPct * 0.15, opacity: 1 }}
                          animate={{ r: cellPct * 1.05, opacity: 0 }}
                          transition={{ duration: 0.62, delay: 0.1, ease: 'easeOut' }}
                        />
                      </>
                    )}
                  </g>
                );
              }

              // 4. DOUBLE: Crossed Golden Musou Sword-Slash Glint
              if (kind === 'double') {
                const len = cellPct * 1.35;
                return (
                  <g>
                    <motion.circle
                      cx={px}
                      cy={py}
                      fill="none"
                      stroke="#f2b238"
                      strokeWidth={1.2}
                      initial={{ r: cellPct * 0.25, opacity: 0.95 }}
                      animate={{ r: cellPct * 1.15, opacity: 0 }}
                      transition={{ duration: 0.56, ease: 'easeOut' }}
                    />
                    {FOUR_DIAG.map((deg, i) => {
                      const a = (deg * Math.PI) / 180;
                      return (
                        <motion.line
                          key={i}
                          x1={px - Math.cos(a) * len * 0.3}
                          y1={py - Math.sin(a) * len * 0.3}
                          x2={px + Math.cos(a) * len}
                          y2={py + Math.sin(a) * len}
                          stroke="#ffe184"
                          strokeWidth={1.1}
                          strokeLinecap="round"
                          initial={{ pathLength: 0, opacity: 1 }}
                          animate={{ pathLength: 1, opacity: 0 }}
                          transition={{ duration: 0.48, delay: i * 0.03, ease: 'easeOut' }}
                        />
                      );
                    })}
                  </g>
                );
              }

              // 5. SHIELD: Golden-Azure Resonant Bell Waves
              if (kind === 'shield') {
                return (
                  <g>
                    {[0, 0.12].map((delay, i) => (
                      <motion.circle
                        key={i}
                        cx={px}
                        cy={py}
                        fill="none"
                        stroke={i === 0 ? '#5aa3e6' : '#a8d5ff'}
                        strokeWidth={1.3 - i * 0.3}
                        initial={{ r: cellPct * 0.28, opacity: 0.95 }}
                        animate={{ r: cellPct * (1.2 + i * 0.35), opacity: 0 }}
                        transition={{ duration: 0.62, delay, ease: 'easeOut' }}
                      />
                    ))}
                  </g>
                );
              }

              // 6. HEAL: Jade Lotus Ripple + Rising Vitality Motes
              if (kind === 'heal') {
                return (
                  <g>
                    <motion.circle
                      cx={px}
                      cy={py}
                      fill="rgba(69, 191, 138, 0.16)"
                      stroke="#45bf8a"
                      strokeWidth={1.15}
                      initial={{ r: cellPct * 0.25, opacity: 0.9 }}
                      animate={{ r: cellPct * 1.25, opacity: 0 }}
                      transition={{ duration: 0.62, ease: 'easeOut' }}
                    />
                    {[-0.45, 0, 0.45].map((off, i) => (
                      <motion.circle
                        key={i}
                        r={0.75}
                        fill="#8bf0c2"
                        initial={{ cx: px + off * cellPct, cy: py + 0.2 * cellPct, opacity: 1 }}
                        animate={{ cx: px + off * cellPct * 1.2, cy: py - 1.2 * cellPct, opacity: 0 }}
                        transition={{ duration: 0.65, delay: i * 0.06, ease: 'easeOut' }}
                      />
                    ))}
                  </g>
                );
              }

              // 7. PIERCE: Violet-Gold 4-Way Piercing Needles
              if (kind === 'pierce') {
                const len = cellPct * 1.45;
                return (
                  <g>
                    {[0, 90, 180, 270].map((deg, i) => {
                      const a = (deg * Math.PI) / 180;
                      return (
                        <motion.line
                          key={i}
                          x1={px}
                          y1={py}
                          x2={px + Math.cos(a) * len}
                          y2={py + Math.sin(a) * len}
                          stroke="#c584f5"
                          strokeWidth={1.15}
                          strokeLinecap="round"
                          initial={{ pathLength: 0, opacity: 1 }}
                          animate={{ pathLength: 1, opacity: 0 }}
                          transition={{ duration: 0.46, ease: 'easeOut' }}
                        />
                      );
                    })}
                    <motion.circle
                      cx={px}
                      cy={py}
                      fill="none"
                      stroke="#e5c7ff"
                      strokeWidth={1}
                      initial={{ r: cellPct * 0.2, opacity: 0.95 }}
                      animate={{ r: cellPct * 1.05, opacity: 0 }}
                      transition={{ duration: 0.5, ease: 'easeOut' }}
                    />
                  </g>
                );
              }

              // 8. ANCHOR: Heavy Earth-Seal Square Shockwave
              if (kind === 'anchor') {
                const half = cellPct * 0.85;
                return (
                  <g>
                    <motion.rect
                      x={px - half}
                      y={py - half}
                      width={half * 2}
                      height={half * 2}
                      rx={1.5}
                      fill="none"
                      stroke="#c9a15d"
                      strokeWidth={1.35}
                      initial={{ scale: 0.5, opacity: 1 }}
                      animate={{ scale: 1.35, opacity: 0 }}
                      style={{ transformOrigin: `${px}px ${py}px` }}
                      transition={{ duration: 0.58, ease: 'easeOut' }}
                    />
                  </g>
                );
              }

              // 9. SWIFT: Twin Golden Speed Arcs
              if (kind === 'swift') {
                return (
                  <g>
                    {[0, 0.1].map((delay, i) => (
                      <motion.circle
                        key={i}
                        cx={px}
                        cy={py}
                        fill="none"
                        stroke="#f5d156"
                        strokeWidth={1.25}
                        strokeDasharray="6 4"
                        initial={{ r: cellPct * 0.3, opacity: 1, rotate: 0 }}
                        animate={{ r: cellPct * (1.25 + i * 0.3), opacity: 0, rotate: 110 }}
                        style={{ transformOrigin: `${px}px ${py}px` }}
                        transition={{ duration: 0.6, delay, ease: 'easeOut' }}
                      />
                    ))}
                  </g>
                );
              }

              // 10. PLAIN: Subtle Ink/Jade Stone Ripple (+ Golden Aura Burst when 5/5 triggers!)
              return (
                <g>
                  <motion.circle
                    cx={px}
                    cy={py}
                    fill="none"
                    stroke="var(--accent-2)"
                    strokeWidth={0.8}
                    initial={{ r: cellPct * 0.32, opacity: 0.65 }}
                    animate={{ r: cellPct * 0.95, opacity: 0 }}
                    transition={{ duration: 0.42, ease: 'easeOut' }}
                  />
                  {activeFx.auraBurstPlayer && (
                    <motion.circle
                      cx={px}
                      cy={py}
                      fill="rgba(232, 178, 68, 0.16)"
                      stroke="#ffd166"
                      strokeWidth={1.5}
                      initial={{ r: cellPct * 0.3, opacity: 1 }}
                      animate={{ r: cellPct * 2.2, opacity: 0 }}
                      transition={{ duration: 0.72, ease: 'easeOut' }}
                    />
                  )}
                </g>
              );
            })()}
          </motion.svg>
        )}
      </AnimatePresence>
    </>
  );
}
