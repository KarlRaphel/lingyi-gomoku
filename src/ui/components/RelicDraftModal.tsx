import { motion } from 'motion/react';
import { RELIC_DEFS, type PendingRelicDraft, type RelicId } from '../../engine/index.ts';

interface RelicDraftModalProps {
  draft: PendingRelicDraft;
  playerName: string;
  canChoose: boolean;
  aiSelectedRelic: RelicId | null;
  onChoose: (relic: RelicId) => void;
  onSkipAiWait?: () => void;
}

export function RelicDraftModal({
  draft,
  playerName,
  canChoose,
  aiSelectedRelic,
  onChoose,
  onSkipAiWait,
}: RelicDraftModalProps) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-sm"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 8 }}
        transition={{ type: 'spring', stiffness: 360, damping: 28 }}
        className="glass-panel rounded-3xl p-5 sm:p-6 max-w-2xl w-full"
      >
        <div className="text-center mb-4 space-y-1.5">
          {/* Trigger reason pill (Requirement 5) */}
          <div className="flex items-center justify-center gap-2 flex-wrap">
            <span
              className="inline-block text-[11px] px-3 py-0.5 rounded-full font-semibold"
              style={{ background: 'rgba(207,169,86,0.2)', color: 'var(--accent-2)' }}
            >
              {draft.reason === 'low_hp' ? '绝境赐福' : '棋势里程碑'} · {draft.triggerDetail}
            </span>
          </div>

          <h2 className="font-serif-title text-xl sm:text-2xl font-bold">
            {canChoose
              ? `${playerName}，择一秘宝`
              : aiSelectedRelic
                ? `${playerName} 择取了【${RELIC_DEFS[aiSelectedRelic].name}】`
                : `${playerName} 正在斟酌秘宝…`}
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {draft.choices.map((rid) => {
            const def = RELIC_DEFS[rid];
            const isAiPicked = aiSelectedRelic === rid;
            const dimmed = aiSelectedRelic !== null && !isAiPicked;

            return (
              <motion.button
                key={rid}
                type="button"
                disabled={!canChoose}
                animate={{
                  scale: isAiPicked ? 1.03 : 1,
                  opacity: dimmed ? 0.38 : 1,
                }}
                whileTap={canChoose ? { scale: 0.97 } : undefined}
                transition={{ type: 'spring', stiffness: 420, damping: 26 }}
                onClick={() => canChoose && onChoose(rid)}
                className="hover-lift text-left rounded-2xl p-4 flex flex-col justify-between gap-3 relative cursor-pointer disabled:cursor-default"
                style={{
                  background: 'var(--surface-raised)',
                  border: isAiPicked
                    ? '2px solid var(--accent-2)'
                    : `1.5px solid ${def.accentHex}66`,
                  boxShadow: isAiPicked
                    ? '0 0 0 2px rgba(207,169,86,0.35), 0 12px 26px rgba(0,0,0,0.28)'
                    : `0 6px 18px ${def.accentHex}18`,
                }}
              >
                {isAiPicked && (
                  <motion.span
                    initial={{ scale: 0.6, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    className="absolute -top-2.5 right-3 px-2.5 py-0.5 rounded-full text-[10px] font-bold shadow-md"
                    style={{ background: 'var(--accent-2)', color: '#131008' }}
                  >
                    AI 已择取
                  </motion.span>
                )}

                <div>
                  <div className="flex items-center justify-between gap-2 mb-2.5">
                    <span
                      className="w-10 h-10 rounded-xl flex items-center justify-center font-serif-title text-xl font-black"
                      style={{
                        background: `${def.accentHex}22`,
                        color: def.accentHex,
                        border: `1px solid ${def.accentHex}55`,
                      }}
                    >
                      {def.glyph}
                    </span>
                    <span
                      className="text-[11px] px-2 py-0.5 rounded-full font-semibold"
                      style={{ background: `${def.accentHex}1e`, color: def.accentHex }}
                    >
                      {def.tag}
                    </span>
                  </div>
                  <h3 className="font-serif-title text-base font-bold">{def.name}</h3>
                  <p className="text-xs leading-relaxed mt-1.5" style={{ color: 'var(--ink-soft)' }}>
                    {def.summary}
                  </p>
                </div>

                {canChoose && (
                  <div
                    className="text-center text-xs font-semibold py-1.5 rounded-xl"
                    style={{ background: `${def.accentHex}22`, color: def.accentHex }}
                  >
                    择取
                  </div>
                )}
              </motion.button>
            );
          })}
        </div>

        {/* Allow player to skip AI relic display pause if desired */}
        {!canChoose && onSkipAiWait && (
          <div className="mt-4 text-center">
            <button
              type="button"
              onClick={onSkipAiWait}
              className="btn-press text-xs px-4 py-1.5 rounded-full cursor-pointer"
              style={{ background: 'rgba(140,130,110,0.16)', color: 'var(--ink-soft)' }}
            >
              跳过等待
            </button>
          </div>
        )}
      </motion.div>
    </motion.div>
  );
}
