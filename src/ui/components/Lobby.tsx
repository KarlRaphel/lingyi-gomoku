import { useState } from 'react';
import { motion } from 'motion/react';
import { formatEndlessStageName, type AIDifficulty, type BoardSize } from '../../engine/index.ts';
import { APP_VERSION } from '../../pwa/registerPwa.ts';
import { useGameStore } from '../../store/gameStore.ts';
import { StoneBadge } from './StoneBadge.tsx';

interface LobbyProps {
  onOpenCodex: () => void;
  onOpenTip?: () => void;
}

export function Lobby({ onOpenCodex, onOpenTip }: LobbyProps) {
  const {
    difficulty,
    boardSize,
    enableRelics,
    humanSide,
    pvpPrivacyCurtain,
    blackName,
    whiteName,
    endlessRecord,
    theme,
    muted,
    hasSavedMatch,
    toggleTheme,
    setAudio,
    volume,
    setLobbyOptions,
    startAIMatch,
    startLocalPvpMatch,
    startEndlessMatch,
    resumeSavedMatch,
  } = useGameStore();

  const [activeTab, setActiveTab] = useState<'ai' | 'endless' | 'pvp'>('ai');

  return (
    <div
      className="app-viewport flex flex-col overflow-hidden"
      style={{
        paddingTop: 'max(8px, env(safe-area-inset-top))',
        paddingBottom: 'max(12px, env(safe-area-inset-bottom))',
        paddingLeft: 'max(12px, env(safe-area-inset-left))',
        paddingRight: 'max(12px, env(safe-area-inset-right))',
      }}
    >
      {/* Subtle geometric board compass backdrop */}
      <svg
        className="pointer-events-none fixed inset-0 w-full h-full opacity-70"
        viewBox="0 0 1000 600"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <circle cx="500" cy="300" r="240" fill="none" stroke="var(--compass-line)" strokeWidth="1" />
        <rect x="335" y="135" width="330" height="330" transform="rotate(45 500 300)" fill="none" stroke="var(--compass-line)" strokeWidth="1" />
      </svg>

      {/* Safe-area-aware Top Bar (matches GameStage so status bar icons NEVER overlap!) */}
      <header className="shrink-0 h-11 px-1 sm:px-2 flex items-center justify-end gap-1.5 relative z-20">
        <a
          href="https://github.com/KarlRaphel/lingyi-gomoku"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="GitHub 开源仓库"
          title="GitHub 开源仓库"
          className="glass-pill btn-press w-8 h-8 rounded-full flex items-center justify-center cursor-pointer"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844a9.59 9.59 0 0 1 2.504.337c1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.02 10.02 0 0 0 22 12.017C22 6.484 17.522 2 12 2Z" />
          </svg>
        </a>
        {onOpenTip && (
          <button
            type="button"
            onClick={onOpenTip}
            aria-label="赞赏支持"
            title="赞赏支持"
            className="glass-pill btn-press w-8 h-8 rounded-full flex items-center justify-center cursor-pointer"
            style={{ color: 'var(--accent-2)' }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M7 10v12" />
              <path d="M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88Z" />
            </svg>
          </button>
        )}
        <button
          type="button"
          onClick={onOpenCodex}
          className="glass-pill btn-press rounded-full px-3 h-8 text-xs font-medium cursor-pointer"
        >
          图鉴
        </button>
        <button
          type="button"
          onClick={() => setAudio(!muted, volume)}
          aria-label="切换音效"
          className="glass-pill btn-press w-8 h-8 rounded-full flex items-center justify-center cursor-pointer"
        >
          {muted ? (
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M11 5L6 9H2v6h4l5 4V5z" />
              <line x1="23" y1="9" x2="17" y2="15" />
              <line x1="17" y1="9" x2="23" y2="15" />
            </svg>
          ) : (
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M11 5L6 9H2v6h4l5 4V5z" />
              <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
            </svg>
          )}
        </button>
        <button
          type="button"
          onClick={toggleTheme}
          aria-label="切换明暗主题"
          className="glass-pill btn-press w-8 h-8 rounded-full flex items-center justify-center cursor-pointer"
        >
          {theme === 'dark' ? (
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="4" />
              <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
            </svg>
          ) : (
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
            </svg>
          )}
        </button>
      </header>

      {/* Scrollable Centered Single-Axis Content */}
      <div className="flex-1 min-h-0 flex items-center justify-center overflow-y-auto scroll-pane relative z-10 py-2">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 320, damping: 28 }}
          className="w-full max-w-md flex flex-col items-center gap-5 my-auto"
        >
          {/* Brand mark */}
          <div className="flex flex-col items-center text-center gap-1.5">
            <div className="flex items-center -space-x-2">
              <div className="w-10 h-10"><StoneBadge owner="black" kind="double" /></div>
              <div className="w-10 h-10"><StoneBadge owner="white" kind="heal" /></div>
            </div>
            <h1 className="font-serif-title text-3xl sm:text-4xl font-black tracking-tight mt-0.5">
              灵弈
            </h1>
            <p className="text-xs tracking-[0.22em]" style={{ color: 'var(--ink-soft)' }}>
              策略五子棋 · {APP_VERSION}
            </p>
          </div>

          {/* Clean Single Glass Surface */}
          <div className="glass-panel rounded-3xl w-full p-5 space-y-4">
            {/* 3-way Segmented Mode Control */}
            <div className="grid grid-cols-3 p-1 rounded-2xl" style={{ background: 'rgba(140,130,110,0.14)' }}>
              {(
                [
                  ['ai', '单机人机'],
                  ['endless', '无尽闯关'],
                  ['pvp', '本地双人'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className="btn-press py-2 rounded-xl font-serif-title font-bold text-xs sm:text-sm cursor-pointer transition-colors"
                  style={
                    activeTab === id
                      ? { background: 'var(--surface-raised)', color: 'var(--ink)', boxShadow: '0 2px 8px rgba(0,0,0,0.12)' }
                      : { color: 'var(--ink-soft)' }
                  }
                >
                  {label}
                </button>
              ))}
            </div>

            {activeTab === 'ai' && (
              <div className="space-y-3.5">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs font-medium" style={{ color: 'var(--ink-soft)' }}>难度</span>
                  <div className="grid grid-cols-3 gap-1.5 flex-1 max-w-[240px]">
                    {(
                      [
                        ['easy', '新兵'],
                        ['normal', '谋士'],
                        ['master', '宗师'],
                      ] as [AIDifficulty, string][]
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setLobbyOptions({ difficulty: id })}
                        className="btn-press py-1.5 rounded-xl text-xs font-serif-title font-bold cursor-pointer"
                        style={
                          difficulty === id
                            ? { background: 'var(--accent)', color: 'var(--accent-ink)' }
                            : { background: 'rgba(140,130,110,0.12)', color: 'var(--ink)' }
                        }
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs font-medium" style={{ color: 'var(--ink-soft)' }}>执子</span>
                  <div className="grid grid-cols-2 gap-1.5 flex-1 max-w-[240px]">
                    <button
                      type="button"
                      onClick={() => setLobbyOptions({ humanSide: 'black' })}
                      className="btn-press py-1.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                      style={
                        humanSide === 'black'
                          ? { border: '1.5px solid var(--accent-2)', background: 'rgba(207,169,86,0.14)' }
                          : { background: 'rgba(140,130,110,0.1)' }
                      }
                    >
                      <span className="w-3 h-3 rounded-full stone-black" />
                      <span>黑先</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setLobbyOptions({ humanSide: 'white' })}
                      className="btn-press py-1.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                      style={
                        humanSide === 'white'
                          ? { border: '1.5px solid var(--accent-2)', background: 'rgba(207,169,86,0.14)' }
                          : { background: 'rgba(140,130,110,0.1)' }
                      }
                    >
                      <span className="w-3 h-3 rounded-full stone-white" />
                      <span>白后 +4盾</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'endless' && (
              <div className="space-y-2.5">
                <div
                  className="rounded-2xl p-3.5 text-xs leading-relaxed space-y-1.5"
                  style={{ background: 'rgba(140,130,110,0.1)' }}
                >
                  <div className="font-serif-title font-bold text-sm" style={{ color: 'var(--accent-2)' }}>
                    八关征途 · 无尽劫境
                  </div>
                  <p style={{ color: 'var(--ink-soft)' }}>
                    斩破第 8 关「太虚劫主」即可通关；续战劫境后，强敌随劫数指数飙升。
                  </p>
                </div>
                {(endlessRecord.bestStage > 0 || endlessRecord.bestSingleHit > 0 || endlessRecord.clears > 0) && (
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs px-1" style={{ color: 'var(--ink-soft)' }}>
                    <span>
                      最高：<strong style={{ color: 'var(--ink)' }}>{formatEndlessStageName(Math.max(1, endlessRecord.bestStage))}</strong>
                      {endlessRecord.clears > 0 ? `（通关 ${endlessRecord.clears} 次）` : ''}
                    </span>
                    <span>最高一击：<strong style={{ color: 'var(--accent-2)' }}>{endlessRecord.bestSingleHit} 伤</strong></span>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'pvp' && (
              <div className="space-y-3.5">
                <div className="grid grid-cols-2 gap-2">
                  <div className="flex items-center gap-1.5 rounded-xl px-2.5 py-1.5" style={{ background: 'rgba(140,130,110,0.12)' }}>
                    <span className="w-3 h-3 rounded-full stone-black shrink-0" />
                    <input
                      type="text"
                      maxLength={8}
                      value={blackName}
                      onChange={(e) => setLobbyOptions({ blackName: e.target.value })}
                      className="w-full bg-transparent text-xs focus:outline-none"
                      style={{ userSelect: 'text' }}
                    />
                  </div>
                  <div className="flex items-center gap-1.5 rounded-xl px-2.5 py-1.5" style={{ background: 'rgba(140,130,110,0.12)' }}>
                    <span className="w-3 h-3 rounded-full stone-white shrink-0" />
                    <input
                      type="text"
                      maxLength={8}
                      value={whiteName}
                      onChange={(e) => setLobbyOptions({ whiteName: e.target.value })}
                      className="w-full bg-transparent text-xs focus:outline-none"
                      style={{ userSelect: 'text' }}
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs font-medium" style={{ color: 'var(--ink-soft)' }}>换手</span>
                  <div className="grid grid-cols-2 gap-1.5 flex-1 max-w-[240px]">
                    <button
                      type="button"
                      onClick={() => setLobbyOptions({ pvpPrivacyCurtain: false })}
                      className="btn-press py-1.5 rounded-xl text-xs font-semibold cursor-pointer"
                      style={
                        !pvpPrivacyCurtain
                          ? { border: '1.5px solid var(--accent-2)', background: 'rgba(207,169,86,0.14)' }
                          : { background: 'rgba(140,130,110,0.1)' }
                      }
                    >
                      明牌直下
                    </button>
                    <button
                      type="button"
                      onClick={() => setLobbyOptions({ pvpPrivacyCurtain: true })}
                      className="btn-press py-1.5 rounded-xl text-xs font-semibold cursor-pointer"
                      style={
                        pvpPrivacyCurtain
                          ? { border: '1.5px solid var(--accent-2)', background: 'rgba(207,169,86,0.14)' }
                          : { background: 'rgba(140,130,110,0.1)' }
                      }
                    >
                      防窥交接
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Board size & Relics inline */}
            <div className="pt-2 border-t flex items-center justify-between gap-2" style={{ borderColor: 'var(--hairline)' }}>
              <div className="flex items-center gap-1">
                {([11, 13, 15] as BoardSize[]).map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setLobbyOptions({ boardSize: sz })}
                    className="btn-press px-2 py-1 rounded-lg text-[11px] font-mono font-semibold cursor-pointer"
                    style={
                      boardSize === sz
                        ? { background: 'var(--accent)', color: 'var(--accent-ink)' }
                        : { background: 'rgba(140,130,110,0.12)', color: 'var(--ink-soft)' }
                    }
                  >
                    {sz}路
                  </button>
                ))}
              </div>

              {activeTab !== 'endless' ? (
                <button
                  type="button"
                  onClick={() => setLobbyOptions({ enableRelics: !enableRelics })}
                  className="btn-press px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer"
                  style={
                    enableRelics
                      ? { background: 'rgba(207,169,86,0.2)', color: 'var(--accent-2)' }
                      : { background: 'rgba(140,130,110,0.12)', color: 'var(--ink-soft)' }
                  }
                >
                  秘宝 {enableRelics ? '开' : '关'}
                </button>
              ) : (
                <span className="text-[11px] font-semibold" style={{ color: 'var(--accent-2)' }}>
                  12 秘宝全开
                </span>
              )}
            </div>

            {/* Primary CTA */}
            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={
                  activeTab === 'ai'
                    ? startAIMatch
                    : activeTab === 'endless'
                      ? startEndlessMatch
                      : startLocalPvpMatch
                }
                className="btn-press hover-lift flex-1 py-3 rounded-2xl font-serif-title font-bold text-base cursor-pointer"
                style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
              >
                {activeTab === 'ai'
                  ? '开始对局'
                  : activeTab === 'endless'
                    ? '开启无尽闯关'
                    : '开启双人局'}
              </button>
              {hasSavedMatch && (
                <button
                  type="button"
                  onClick={resumeSavedMatch}
                  className="btn-press hover-lift px-4 py-3 rounded-2xl font-serif-title font-bold text-sm cursor-pointer"
                  style={{ border: '1.5px solid var(--accent-2)' }}
                >
                  续局
                </button>
              )}
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
