import { motion } from 'motion/react';
import {
  DEFAULT_COMBO_BASE,
  formatEndlessStageName,
  getEscalationBonus,
  getHandCap,
  RELIC_COMBO_BASE,
  RELIC_DEFS,
  type PlayerState,
} from '../../engine/index.ts';

interface PlayerDetailPopoverProps {
  player: PlayerState;
  turn: number;
  endlessStage?: number;
  onClose: () => void;
}

export function PlayerDetailPopover({
  player,
  turn,
  endlessStage,
  onClose,
}: PlayerDetailPopoverProps) {
  const isBlack = player.id === 'black';
  const comboBase = player.relics.includes('combo_array') ? RELIC_COMBO_BASE : DEFAULT_COMBO_BASE;
  const escalation = getEscalationBonus(turn);
  const lastStandThreshold = Math.max(12, Math.round(player.maxHp * 0.4));
  const lastStandActive = player.relics.includes('last_stand') && player.hp <= lastStandThreshold;
  const handCap = getHandCap(player);
  const dmgMult = player.damageMultiplier ?? 1;

  const buffs: { label: string; value: string; accent: string }[] = [
    { label: '多连底数', value: `×${comboBase}`, accent: 'var(--accent-2)' },
    { label: '手牌槽位', value: `${handCap} 格`, accent: 'var(--ink)' },
  ];
  if (player.bonusLineDamage > 0) {
    buffs.push({ label: '永久剑意', value: `+${player.bonusLineDamage} 伤/线`, accent: '#e08e26' });
  }
  if (dmgMult > 1) {
    buffs.push({ label: '破劫锋芒', value: `×${Number(dmgMult.toFixed(2))} 终伤`, accent: '#d9534f' });
  }
  if (player.startShieldBonus > 0) {
    buffs.push({ label: '玄铁金身', value: `开局 +${player.startShieldBonus} 盾`, accent: 'var(--shield)' });
  }
  if (escalation > 0) {
    buffs.push({ label: '天劫升温', value: `+${escalation} 伤/线`, accent: 'var(--danger)' });
  }
  if (lastStandActive) {
    buffs.push({ label: '破釜沉舟', value: '激活 +35% 伤', accent: '#c94c7a' });
  }
  if (player.relics.includes('heart_piercer')) {
    buffs.push({ label: '绝命穿心', value: '30% 伤害穿盾', accent: '#a85cd6' });
  }
  if (player.relics.includes('longevity')) {
    buffs.push({ label: '长生玉简', value: '回血额外 +2', accent: 'var(--heal)' });
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.16 }}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-sm"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 8 }}
        transition={{ type: 'spring', stiffness: 400, damping: 30 }}
        onClick={(e) => e.stopPropagation()}
        className="glass-panel rounded-3xl w-full max-w-md max-h-[84dvh] flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 py-4 flex items-center justify-between border-b" style={{ borderColor: 'var(--hairline)' }}>
          <div className="flex items-center gap-2.5">
            <span className={`w-7 h-7 rounded-full shrink-0 ${isBlack ? 'stone-black' : 'stone-white'}`} />
            <div>
              <div className="font-serif-title font-bold text-base leading-tight">{player.name}</div>
              <div className="text-[11px] mt-0.5" style={{ color: 'var(--ink-soft)' }}>
                {isBlack ? '黑方' : '白方'}
                {endlessStage ? ` · 无尽${formatEndlessStageName(endlessStage)}` : ''}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭棋手详情"
            className="btn-press w-7 h-7 rounded-full flex items-center justify-center text-xs cursor-pointer"
            style={{ background: 'rgba(140,130,110,0.16)' }}
          >
            ✕
          </button>
        </div>

        {/* Scrollable Details */}
        <div className="p-4 sm:p-5 overflow-y-auto scroll-pane space-y-4">
          {/* Core Vitals */}
          <div className="grid grid-cols-4 gap-2 text-center">
            <div className="rounded-2xl p-2.5" style={{ background: 'var(--surface-raised)', border: '1px solid var(--hairline)' }}>
              <div className="text-[10px]" style={{ color: 'var(--ink-soft)' }}>生命</div>
              <div className="font-mono font-bold text-sm mt-0.5" style={{ color: 'var(--heal)' }}>
                {player.hp}/{player.maxHp}
              </div>
            </div>
            <div className="rounded-2xl p-2.5" style={{ background: 'var(--surface-raised)', border: '1px solid var(--hairline)' }}>
              <div className="text-[10px]" style={{ color: 'var(--ink-soft)' }}>护盾</div>
              <div className="font-mono font-bold text-sm mt-0.5" style={{ color: 'var(--shield)' }}>
                {player.shield}/{player.maxShield}
              </div>
            </div>
            <div className="rounded-2xl p-2.5" style={{ background: 'var(--surface-raised)', border: '1px solid var(--hairline)' }}>
              <div className="text-[10px]" style={{ color: 'var(--ink-soft)' }}>灵气</div>
              <div className="font-mono font-bold text-sm mt-0.5" style={{ color: 'var(--accent-2)' }}>
                {player.aura}/5
              </div>
            </div>
            <div className="rounded-2xl p-2.5" style={{ background: 'var(--surface-raised)', border: '1px solid var(--hairline)' }}>
              <div className="text-[10px]" style={{ color: 'var(--ink-soft)' }}>重抽</div>
              <div className="font-mono font-bold text-sm mt-0.5">
                {player.rerollCharges > 0 ? `×${player.rerollCharges}` : `${player.rerollCooldown}T`}
              </div>
            </div>
          </div>

          {/* Active Buffs */}
          <div className="space-y-1.5">
            <div className="text-xs font-semibold" style={{ color: 'var(--ink-soft)' }}>当前生效增益</div>
            <div className="flex flex-wrap gap-1.5">
              {buffs.map((b) => (
                <span
                  key={b.label}
                  className="text-[11px] px-2.5 py-1 rounded-full font-medium"
                  style={{
                    background: 'var(--surface-raised)',
                    border: '1px solid var(--hairline)',
                  }}
                >
                  <span style={{ color: 'var(--ink-soft)' }}>{b.label} </span>
                  <strong style={{ color: b.accent }}>{b.value}</strong>
                </span>
              ))}
            </div>
          </div>

          {/* Relics List */}
          <div className="space-y-2">
            <div className="text-xs font-semibold" style={{ color: 'var(--ink-soft)' }}>
              已持有秘宝（{player.relics.length}）
            </div>
            {player.relics.length === 0 ? (
              <div className="text-xs py-2 text-center rounded-2xl" style={{ background: 'rgba(140,130,110,0.08)', color: 'var(--ink-soft)' }}>
                尚未获得秘宝（血量跌破阈值或第 10 手触发赐福）
              </div>
            ) : (
              <div className="space-y-2">
                {player.relics.map((rid) => {
                  const def = RELIC_DEFS[rid];
                  return (
                    <div
                      key={rid}
                      className="rounded-2xl p-3 flex items-start gap-2.5"
                      style={{ background: 'var(--surface-raised)', border: `1px solid ${def.accentHex}44` }}
                    >
                      <span
                        className="w-8 h-8 rounded-xl shrink-0 flex items-center justify-center font-serif-title font-bold text-sm"
                        style={{ background: `${def.accentHex}22`, color: def.accentHex }}
                      >
                        {def.glyph}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-serif-title font-bold text-xs">{def.name}</span>
                          <span className="text-[10px] px-1.5 rounded" style={{ background: `${def.accentHex}18`, color: def.accentHex }}>
                            {def.tag}
                          </span>
                        </div>
                        <p className="text-[11px] leading-relaxed mt-0.5" style={{ color: 'var(--ink-soft)' }}>
                          {def.summary}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Concise mechanics reminder for Aura & Escalation */}
          <div
            className="rounded-2xl px-3 py-2 text-[11px] leading-relaxed space-y-1"
            style={{ background: 'rgba(140,130,110,0.08)', color: 'var(--ink-soft)' }}
          >
            <div>
              <strong style={{ color: 'var(--accent-2)' }}>灵气</strong>：落「凡子」未连线 +1，满 5 自动赠 +2 护盾与 +1 重抽。
            </div>
            <div>
              <strong style={{ color: 'var(--danger)' }}>天劫（劫）</strong>：第 40 手起每 10 手所有连线基础伤 +2，60 手起护盾衰减防拖沓。
            </div>
          </div>

          {/* Match Stats */}
          <div className="pt-2 border-t flex items-center justify-between text-[11px]" style={{ borderColor: 'var(--hairline)', color: 'var(--ink-soft)' }}>
            <span>连线 {player.stats.linesFormed} 次</span>
            <span>最高 {player.stats.maxMultiLine} 连</span>
            <span>最高单伤 {player.stats.maxSingleHit}</span>
            <span>总伤 {player.stats.damageDealt}</span>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}
