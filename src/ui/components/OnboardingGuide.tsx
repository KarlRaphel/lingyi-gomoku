import { useState } from 'react';
import { motion } from 'motion/react';
import { sfx } from '../../audio/synth.ts';

const STORAGE_KEY = 'roguelike-gomoku-onboarding-v1';

export function hasCompletedOnboarding(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === '1';
  } catch {
    return true;
  }
}

export function markOnboardingCompleted(): void {
  try {
    localStorage.setItem(STORAGE_KEY, '1');
  } catch { /* ignore */ }
}

const STEPS = [
  {
    badge: '1 / 3 · 精准落子',
    title: '长按棋盘瞄准，松手落子',
    body: '触屏长按可拖动微调落点、滑出棋盘取消；选中手牌棋子再点一次可看技能详情。',
  },
  {
    badge: '2 / 3 · 洞察盘面',
    title: '点已落棋子查连线，点头像看增益',
    body: '轻点盘面上任意棋子可高亮关键位与潜在连线伤害；点击双方头像可查看秘宝与状态。',
  },
  {
    badge: '3 / 3 · 爆发逆转',
    title: '一子多连指数暴伤，绝境触发赐福',
    body: '成五消融对敌造伤，双连/三连伤害按 1.5× / 2.25× 暴涨；血线跌破或第 10 手触发秘宝三选一。',
  },
] as const;

interface OnboardingGuideProps {
  isPortrait: boolean;
  onDismiss: () => void;
}

export function OnboardingGuide({ isPortrait, onDismiss }: OnboardingGuideProps) {
  const [step, setStep] = useState(0);
  const cur = STEPS[step];
  const isLast = step === STEPS.length - 1;

  const finish = () => {
    sfx.select();
    markOnboardingCompleted();
    onDismiss();
  };

  const next = () => {
    sfx.select();
    if (isLast) {
      markOnboardingCompleted();
      onDismiss();
    } else {
      setStep((s) => s + 1);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: isPortrait ? -10 : 12, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: isPortrait ? -8 : 10, scale: 0.96 }}
      transition={{ type: 'spring', stiffness: 400, damping: 30 }}
      className={
        isPortrait
          ? 'fixed left-1/2 -translate-x-1/2 z-40 w-[min(92vw,390px)] pointer-events-auto'
          : 'fixed right-3 bottom-3 z-40 w-[min(42vw,340px)] pointer-events-auto'
      }
      style={
        isPortrait
          ? { top: 'max(46px, calc(env(safe-area-inset-top, 0px) + 40px))' }
          : { bottom: 'max(10px, env(safe-area-inset-bottom, 0px))', right: 'max(12px, env(safe-area-inset-right, 0px))' }
      }
    >
      <div
        className="glass-panel rounded-2xl px-4 py-3 space-y-2"
        style={{
          background: 'var(--surface-raised)',
          borderColor: 'rgba(207, 169, 86, 0.45)',
          boxShadow: '0 14px 34px rgba(0, 0, 0, 0.28)',
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <span
            className="text-[10px] font-bold px-2 py-0.5 rounded-full"
            style={{ background: 'rgba(207, 169, 86, 0.2)', color: 'var(--accent-2)' }}
          >
            {cur.badge}
          </span>
          <button
            type="button"
            onClick={finish}
            className="text-[11px] px-1.5 py-0.5 cursor-pointer"
            style={{ color: 'var(--ink-soft)' }}
          >
            跳过
          </button>
        </div>

        <div>
          <div className="font-serif-title font-bold text-sm leading-snug">{cur.title}</div>
          <p className="text-[11px] leading-relaxed mt-0.5" style={{ color: 'var(--ink-soft)' }}>
            {cur.body}
          </p>
        </div>

        <div className="flex items-center justify-between pt-0.5">
          <div className="flex items-center gap-1.5">
            {STEPS.map((_, idx) => (
              <span
                key={idx}
                className="h-1.5 rounded-full transition-all"
                style={{
                  width: idx === step ? 16 : 6,
                  background: idx === step ? 'var(--accent-2)' : 'var(--hairline)',
                }}
              />
            ))}
          </div>
          <button
            type="button"
            onClick={next}
            className="btn-press px-3.5 py-1 rounded-full text-xs font-serif-title font-bold cursor-pointer"
            style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
          >
            {isLast ? '开始对弈' : '下一步'}
          </button>
        </div>
      </div>
    </motion.div>
  );
}
