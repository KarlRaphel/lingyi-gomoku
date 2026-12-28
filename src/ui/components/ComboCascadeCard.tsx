import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import type { DamageBreakdown } from '../../engine/index.ts';
import { sfx } from '../../audio/synth.ts';

interface ComboCascadeCardProps {
  breakdown: DamageBreakdown;
  hasPendingModal?: boolean;
  onDismiss: () => void;
}

interface CascadeStep {
  id: string;
  label: string;
  badge: string;
  color: string;
  runningTotal: number;
}

function buildSteps(b: DamageBreakdown): CascadeStep[] {
  const steps: CascadeStep[] = [];

  let rawBaseSum = 0;
  let pierceBonusSum = 0;
  let extraBonusSum = 0;
  let weightedLineSum = 0;
  let maxDouble = 1;

  for (const l of b.lines) {
    rawBaseSum += l.baseDamage;
    extraBonusSum += l.escalationBonus + l.swordIntentBonus + l.musouBonus;
    pierceBonusSum += l.pierceBonus;
    weightedLineSum += l.lineDamage;
    if (l.doubleMultiplier > maxDouble) maxDouble = l.doubleMultiplier;
  }

  const lineText = b.lineCount === 1 ? `${b.lines[0].length}连` : `${b.lineCount}条连线`;
  steps.push({
    id: 'base',
    label: lineText,
    badge: `+${rawBaseSum}`,
    color: 'var(--ink)',
    runningTotal: rawBaseSum,
  });

  if (extraBonusSum > 0) {
    steps.push({
      id: 'extra',
      label: '剑意/劫势',
      badge: `+${extraBonusSum}`,
      color: '#e08e26',
      runningTotal: rawBaseSum + extraBonusSum,
    });
  }

  if (pierceBonusSum > 0) {
    steps.push({
      id: 'pierce',
      label: '破军穿甲',
      badge: `+${pierceBonusSum}`,
      color: '#a85cd6',
      runningTotal: rawBaseSum + extraBonusSum + pierceBonusSum,
    });
  }

  if (maxDouble > 1) {
    steps.push({
      id: 'double',
      label: '无双倍击',
      badge: `×${maxDouble}`,
      color: '#e59424',
      runningTotal: weightedLineSum,
    });
  }

  if (b.comboMultiplier > 1) {
    const afterCombo = Math.round(weightedLineSum * b.comboMultiplier);
    steps.push({
      id: 'combo',
      label: b.lineCount >= 3 ? `${b.lineCount}连绝杀` : '双连指数',
      badge: `×${b.comboMultiplier}`,
      color: '#e8b244',
      runningTotal: afterCombo,
    });
  }

  if (b.lastStandMultiplier > 1) {
    steps.push({
      id: 'last_stand',
      label: '破釜沉舟',
      badge: '+35%',
      color: '#d94d7f',
      runningTotal: Math.round(weightedLineSum * b.comboMultiplier * b.lastStandMultiplier),
    });
  }

  if (b.damageMultiplier > 1) {
    steps.push({
      id: 'damage_mult',
      label: '破劫锋芒',
      badge: `×${Number(b.damageMultiplier.toFixed(2))}`,
      color: '#d9534f',
      runningTotal: Math.round(
        weightedLineSum * b.comboMultiplier * b.lastStandMultiplier * b.damageMultiplier,
      ),
    });
  }

  if (b.swiftMultiplier < 1) {
    steps.push({
      id: 'swift',
      label: '神行连动',
      badge: '×0.75',
      color: 'var(--ink-soft)',
      runningTotal: b.rawTotal,
    });
  }

  return steps;
}

export function ComboCascadeCard({ breakdown, hasPendingModal = false, onDismiss }: ComboCascadeCardProps) {
  const steps = buildSteps(breakdown);
  const [revealed, setRevealed] = useState(1);

  useEffect(() => {
    setRevealed(1);
    sfx.comboStep(0);

    const stepInterval = 280;
    const totalStages = steps.length + 1;
    const timers: ReturnType<typeof setTimeout>[] = [];

    for (let i = 2; i <= totalStages; i++) {
      timers.push(
        setTimeout(() => {
          setRevealed(i);
          if (i <= steps.length) {
            sfx.comboStep(i - 1);
          } else {
            sfx.comboImpact(breakdown.lineCount);
          }
        }, (i - 1) * stepInterval),
      );
    }
    return () => timers.forEach(clearTimeout);
  }, [breakdown, steps.length]);

  const showFinal = revealed > steps.length;
  const activeRunning = showFinal
    ? breakdown.rawTotal
    : steps[Math.min(revealed - 1, steps.length - 1)]?.runningTotal ?? breakdown.rawTotal;

  const isEpic = breakdown.lineCount >= 2 || breakdown.rawTotal >= 18;
  const isLegendary = breakdown.lineCount >= 3 || breakdown.rawTotal >= 30;

  const title =
    breakdown.lineCount >= 3
      ? `${breakdown.lineCount} 连绝杀`
      : breakdown.lineCount === 2
        ? '双连爆发'
        : breakdown.rawTotal >= 12
          ? '重击成行'
          : '五连成行';

  const heroColor = isLegendary
    ? '#f0b849'
    : isEpic
      ? '#e59424'
      : 'var(--danger)';

  return (
    <motion.div
      initial={{ opacity: 0, y: -18, scale: 0.86 }}
      animate={{
        opacity: 1,
        y: 0,
        scale: showFinal && isEpic ? [1, 1.05, 1] : 1,
      }}
      exit={{ opacity: 0, y: -12, scale: 0.92, transition: { duration: 0.2 } }}
      transition={{ type: 'spring', stiffness: 420, damping: 24 }}
      onClick={onDismiss}
      className={`glass-panel relative overflow-hidden rounded-3xl px-5 py-3.5 cursor-pointer min-w-[250px] max-w-[350px] ${
        isEpic ? 'combo-card-epic' : 'shadow-2xl'
      }`}
      style={{
        borderColor: isEpic ? '#e8b244' : 'var(--accent)',
      }}
    >
      {/* Diagonal metallic sheen sweep */}
      <span
        aria-hidden="true"
        className="combo-sheen pointer-events-none absolute inset-y-0 left-0 w-1/3"
        style={{
          background:
            'linear-gradient(90deg, transparent, rgba(255, 238, 178, 0.36), transparent)',
        }}
      />

      {/* Top Row: Title + Giant Escalating Damage Counter */}
      <div className="flex items-baseline justify-between gap-4 relative z-10">
        <div className="flex items-center gap-1.5">
          <span
            className="w-2 h-2 rounded-full"
            style={{ background: heroColor, boxShadow: `0 0 8px ${heroColor}` }}
          />
          <span className="font-serif-title font-black text-base tracking-wider">
            {title}
          </span>
        </div>

        <motion.div
          key={`${revealed}-${activeRunning}`}
          initial={{ scale: 1.55, y: -4 }}
          animate={{ scale: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 520, damping: 18 }}
          className="font-serif-title font-black text-3xl leading-none tabular-nums"
          style={{
            color: heroColor,
            textShadow: isEpic ? '0 2px 14px rgba(232,178,68,0.45)' : 'none',
          }}
        >
          {activeRunning}
          <span className="text-xs font-sans font-bold ml-1 opacity-85">伤</span>
        </motion.div>
      </div>

      {/* Cascading Multiplier / Bonus Chips */}
      <div className="mt-2.5 flex items-center flex-wrap gap-1.5 relative z-10">
        {steps.slice(0, revealed).map((st, idx) => (
          <motion.span
            key={st.id}
            initial={{ opacity: 0, scale: 0.65, y: 6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ type: 'spring', stiffness: 500, damping: 20 }}
            className="inline-flex items-center gap-1 text-[11px] px-2.5 py-0.5 rounded-full font-semibold"
            style={{
              background: idx === 0 ? 'rgba(140,130,110,0.16)' : `${st.color}26`,
              color: st.color,
              border: `1px solid ${idx === 0 ? 'var(--hairline)' : `${st.color}66`}`,
            }}
          >
            <span>{st.label}</span>
            <span className="font-mono font-black">{st.badge}</span>
          </motion.span>
        ))}
      </div>

      {/* Final Impact Landing Strip */}
      {showFinal && (
        <motion.div
          initial={{ opacity: 0, y: 6, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ type: 'spring', stiffness: 420, damping: 24 }}
          className="mt-2.5 pt-2.5 border-t flex items-center justify-between gap-2 text-xs font-bold relative z-10"
          style={{ borderColor: 'var(--hairline)' }}
        >
          <div className="flex items-center gap-2 flex-wrap">
            <span
              className="px-2 py-0.5 rounded-lg font-mono"
              style={{ background: 'rgba(184,59,50,0.18)', color: 'var(--danger)' }}
            >
              敌 -{breakdown.hpLost} HP
            </span>
            {breakdown.shieldBlocked > 0 && (
              <span className="text-[11px] font-medium" style={{ color: 'var(--ink-soft)' }}>
                盾挡 {breakdown.shieldBlocked}
              </span>
            )}
            {breakdown.piercingDamage > 0 && (
              <span className="text-[11px]" style={{ color: '#a85cd6' }}>
                穿甲 {breakdown.piercingDamage}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0 text-[11px]">
            {breakdown.healAmount > 0 && (
              <span style={{ color: 'var(--heal)' }}>+{breakdown.healAmount}♥</span>
            )}
            {breakdown.shieldGained > 0 && (
              <span style={{ color: 'var(--shield)' }}>+{breakdown.shieldGained}盾</span>
            )}
          </div>
        </motion.div>
      )}

      {/* Subtle tap-to-skip indicator */}
      <div className="mt-1.5 text-right text-[10px] opacity-55 relative z-10" style={{ color: 'var(--ink-soft)' }}>
        {hasPendingModal ? '结算后进入赐福 · 轻触跳过' : '轻触收起'}
      </div>
    </motion.div>
  );
}
