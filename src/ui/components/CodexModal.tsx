import { useState } from 'react';
import { motion } from 'motion/react';
import { ALL_RELIC_IDS, ALL_STONE_KINDS, RELIC_DEFS, STONE_DEFS } from '../../engine/index.ts';
import { StoneBadge } from './StoneBadge.tsx';
import { UpdateCheckRow } from './UpdateCheckRow.tsx';

interface CodexModalProps {
  onClose: () => void;
}

export function CodexModal({ onClose }: CodexModalProps) {
  const [tab, setTab] = useState<'rules' | 'stones' | 'relics'>('rules');

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/55 backdrop-blur-sm"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 380, damping: 30 }}
        onClick={(e) => e.stopPropagation()}
        className="glass-panel rounded-3xl w-full max-w-3xl max-h-[86dvh] flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 py-4 flex items-center justify-between border-b" style={{ borderColor: 'var(--hairline)' }}>
          <div className="flex items-center gap-3">
            <h2 className="font-serif-title text-lg sm:text-xl font-bold">棋谱图鉴与规则</h2>
            <div className="flex rounded-full p-0.5 text-xs" style={{ background: 'rgba(140,130,110,0.16)' }}>
              {(
                [
                  ['rules', '规则与伤害'],
                  ['stones', '10 种棋子'],
                  ['relics', '12 件秘宝'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTab(id)}
                  className="px-3 py-1 rounded-full font-semibold transition-colors cursor-pointer"
                  style={
                    tab === id
                      ? { background: 'var(--accent)', color: 'var(--accent-ink)' }
                      : { color: 'var(--ink-soft)' }
                  }
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="btn-press px-3 py-1 rounded-full text-xs font-semibold cursor-pointer"
            style={{ background: 'rgba(140,130,110,0.2)' }}
          >
            关闭
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto scroll-pane space-y-4 text-sm">
          {tab === 'rules' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-2xl p-4" style={{ background: 'var(--surface-raised)', border: '1px solid var(--hairline)' }}>
                  <h3 className="font-serif-title font-bold text-base mb-1.5">核心胜负与连线消融</h3>
                  <ul className="text-xs space-y-1.5 leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
                    <li>• 双方起始 <strong>30 HP</strong>，率先将对手血量归零获胜。</li>
                    <li>• 每回合从 <strong>2 颗随机棋子</strong> 中任选 1 颗落子，并可预览下 1 颗；每 4 回合充能 1 次免费「重抽」。</li>
                    <li>• 形成 ≥5 颗连线时立刻爆发伤害与连线能力，随后参与连线的己方棋子<strong>化光消融</strong>（磐石子原地留存为凡子）。</li>
                  </ul>
                </div>

                <div className="rounded-2xl p-4" style={{ background: 'var(--surface-raised)', border: '1px solid var(--hairline)' }}>
                  <h3 className="font-serif-title font-bold text-base mb-1.5">多线指数伤害公式</h3>
                  <ul className="text-xs space-y-1.5 leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
                    <li>• <strong>单线基础伤</strong>：5 连 = <strong>6 伤</strong>，每超长 1 颗 +2 伤（6 连 = 8，7 连 = 10）。</li>
                    <li>• <strong>倍击子增幅</strong>：同线第 1 颗 <strong>×2.0</strong>，后续每多 1 颗 <strong>+0.5×</strong>。</li>
                    <li>• <strong>多线指数倍率（1.5^(k-1)）</strong>：
                      <span className="block mt-1 font-mono text-[11px]" style={{ color: 'var(--ink)' }}>
                        单连 ×1.0 (6) → 双连 ×1.5 (18) → 三连 ×2.25 (41 斩杀!)
                      </span>
                    </li>
                  </ul>
                </div>
              </div>

              <div className="rounded-2xl p-4" style={{ background: 'var(--surface-raised)', border: '1px solid var(--hairline)' }}>
                <h3 className="font-serif-title font-bold text-base mb-1.5">对局特色机制</h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
                  <div>
                    <strong style={{ color: 'var(--ink)' }}>后手补偿</strong>
                    <p className="mt-1">白方后手开局获赠 <strong>+4 护盾</strong> 与 <strong>1 次立即可用的重抽</strong>；黑方前 2 回合不抽取连星子。</p>
                  </div>
                  <div>
                    <strong style={{ color: 'var(--ink)' }}>绝境赐福 &amp; 无尽劫境</strong>
                    <p className="mt-1">常规对局跌破 22/12 HP 与第 10 手触发秘宝三选一；无尽模式 8 关击败「太虚劫主」即通关结算，续战「劫 1」起难度指数飙升。</p>
                  </div>
                  <div>
                    <strong style={{ color: 'var(--ink)' }}>天劫升温 &amp; 洗盘</strong>
                    <p className="mt-1">第 40 手起每 10 手所有连线基础伤 <strong>+2</strong>；60 手起护盾缓慢衰减；满盘自动洗去外围两圈重开战局。</p>
                  </div>
                </div>
              </div>
            </>
          )}

          {tab === 'stones' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {ALL_STONE_KINDS.map((kind) => {
                const def = STONE_DEFS[kind];
                return (
                  <div
                    key={kind}
                    className="rounded-2xl p-3 flex items-start gap-3"
                    style={{ background: 'var(--surface-raised)', border: '1px solid var(--hairline)' }}
                  >
                    <div className="w-10 h-10 shrink-0 mt-0.5">
                      <StoneBadge owner="black" kind={kind} />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-serif-title font-bold text-sm">{def.name}</span>
                        <span
                          className="text-[10px] px-1.5 py-0.5 rounded font-semibold"
                          style={{ background: `${def.accentHex}22`, color: def.accentHex }}
                        >
                          权重 {def.weight}%
                        </span>
                      </div>
                      <p className="text-xs leading-relaxed mt-1" style={{ color: 'var(--ink-soft)' }}>
                        {def.detail}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'relics' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {ALL_RELIC_IDS.map((rid) => {
                const def = RELIC_DEFS[rid];
                return (
                  <div
                    key={rid}
                    className="rounded-2xl p-3 flex items-start gap-3"
                    style={{ background: 'var(--surface-raised)', border: `1px solid ${def.accentHex}44` }}
                  >
                    <span
                      className="w-9 h-9 rounded-xl shrink-0 flex items-center justify-center font-serif-title font-bold text-base"
                      style={{ background: `${def.accentHex}22`, color: def.accentHex }}
                    >
                      {def.glyph}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-serif-title font-bold text-sm">{def.name}</span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded" style={{ background: `${def.accentHex}20`, color: def.accentHex }}>
                          {def.tag}
                        </span>
                      </div>
                      <p className="text-xs leading-relaxed mt-1" style={{ color: 'var(--ink-soft)' }}>
                        {def.summary}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <UpdateCheckRow />
        </div>
      </motion.div>
    </div>
  );
}
