import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ENDLESS_MAIN_STAGES,
  formatEndlessStageName,
  getEndlessStageMeta,
  getEscalationBonus,
  inspectBoardStone,
  opponentOf,
  type Coord,
  type PlayerId,
  type StoneKind,
} from '../../engine/index.ts';
import { sfx } from '../../audio/synth.ts';
import { useGameStore } from '../../store/gameStore.ts';
import { BoardView } from './BoardView.tsx';
import { ComboCascadeCard } from './ComboCascadeCard.tsx';
import { HandDock } from './HandDock.tsx';
import { hasCompletedOnboarding, OnboardingGuide } from './OnboardingGuide.tsx';
import { PlayerDetailPopover } from './PlayerDetailPopover.tsx';
import { PlayerHud } from './PlayerHud.tsx';
import { RelicDraftModal } from './RelicDraftModal.tsx';
import { ShareCardModal } from './ShareCardModal.tsx';
import { StoneDetailModal } from './StoneDetailModal.tsx';
import { StoneInspector } from './StoneInspector.tsx';

interface GameStageProps {
  onOpenCodex: () => void;
}

function measureViewport(): { isPortrait: boolean; isShortLand: boolean } {
  if (typeof window === 'undefined') return { isPortrait: false, isShortLand: false };
  const w = window.visualViewport?.width ?? window.innerWidth;
  const h = window.visualViewport?.height ?? window.innerHeight;
  const isPortrait = h > w * 1.04;
  const isShortLand = !isPortrait && h <= 460;
  return { isPortrait, isShortLand };
}

export function GameStage({ onOpenCodex }: GameStageProps) {
  const {
    game,
    mode,
    difficulty,
    humanSide,
    pvpHandoffPending,
    selectedHandIndex,
    aiThinking,
    aiSelectedRelicPreview,
    endlessMainClearPending,
    endlessRewards,
    endlessRecord,
    undoStack,
    activeFx,
    fxBlocksModals,
    theme,
    muted,
    volume,
    toggleTheme,
    setAudio,
    selectHandIndex,
    placeAt,
    rerollHand,
    undoLastMove,
    chooseRelic,
    continueEndlessAfterClear,
    claimEndlessReward,
    confirmPvpHandoff,
    skipAiRelicWait,
    dismissFx,
    restartMatch,
    returnToLobby,
  } = useGameStore();

  const [vp, setVp] = useState(measureViewport);
  const { isPortrait, isShortLand } = vp;
  const [boardPx, setBoardPx] = useState<number>(360);
  const boardSlotRef = useRef<HTMLElement | null>(null);

  const [inspectedCoord, setInspectedCoord] = useState<Coord | null>(null);
  const [inspectedPlayerId, setInspectedPlayerId] = useState<PlayerId | null>(null);
  const [inspectedHandKind, setInspectedHandKind] = useState<{ owner: PlayerId; kind: StoneKind } | null>(null);
  const [showLogDrawer, setShowLogDrawer] = useState(false);
  const [showEscalationTip, setShowEscalationTip] = useState(false);
  const [reviewingFinalBoard, setReviewingFinalBoard] = useState(false);
  const [showShareCard, setShowShareCard] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(() => !hasCompletedOnboarding());

  const matchKey = `${game?.config.seed ?? 0}-${game?.config.endlessStage ?? 0}`;
  useEffect(() => {
    setReviewingFinalBoard(false);
    setShowShareCard(false);
    setInspectedCoord(null);
  }, [matchKey]);

  // Robust orientation & viewport height tracking across rotations
  useEffect(() => {
    let rafId = 0;
    let settleTimer: ReturnType<typeof setTimeout> | null = null;

    const syncViewport = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        const next = measureViewport();
        setVp((prev) =>
          prev.isPortrait === next.isPortrait && prev.isShortLand === next.isShortLand ? prev : next,
        );
      });
    };

    const onOrientChange = () => {
      syncViewport();
      if (settleTimer) clearTimeout(settleTimer);
      settleTimer = setTimeout(syncViewport, 180);
    };

    const mql = window.matchMedia?.('(orientation: portrait)');
    window.addEventListener('resize', syncViewport);
    window.addEventListener('orientationchange', onOrientChange);
    window.visualViewport?.addEventListener('resize', syncViewport);
    mql?.addEventListener?.('change', onOrientChange);

    return () => {
      cancelAnimationFrame(rafId);
      if (settleTimer) clearTimeout(settleTimer);
      window.removeEventListener('resize', syncViewport);
      window.removeEventListener('orientationchange', onOrientChange);
      window.visualViewport?.removeEventListener('resize', syncViewport);
      mql?.removeEventListener?.('change', onOrientChange);
    };
  }, []);

  // Measure board container directly via ResizeObserver for 100% square zero-flash sizing
  useEffect(() => {
    const el = boardSlotRef.current;
    if (!el) return;

    let rafId = 0;
    const measure = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        const rect = el.getBoundingClientRect();
        const side = Math.floor(Math.min(rect.width, rect.height));
        if (side >= 160) {
          setBoardPx((prev) => (Math.abs(prev - side) >= 1 ? side : prev));
        }
      });
    };

    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    window.addEventListener('orientationchange', measure);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      window.removeEventListener('orientationchange', measure);
    };
  }, [isPortrait, isShortLand]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === '1') selectHandIndex(0);
      else if (e.key === '2') selectHandIndex(1);
      else if (e.key === '3') selectHandIndex(2);
      else if (e.key === 'r' || e.key === 'R') rerollHand();
      else if (e.key === 'Escape') {
        setInspectedCoord(null);
        setInspectedPlayerId(null);
        setInspectedHandKind(null);
        setShowLogDrawer(false);
        setShowEscalationTip(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectHandIndex, rerollHand]);

  const inspection = useMemo(() => {
    if (!game || !inspectedCoord) return null;
    return inspectBoardStone(game, inspectedCoord.r, inspectedCoord.c);
  }, [game, inspectedCoord]);

  if (!game) return null;

  const mySide: PlayerId = mode === 'pvp' ? game.activePlayer : mode === 'endless' ? 'black' : humanSide;
  const oppSide: PlayerId = opponentOf(mySide);
  const me = game.players[mySide];
  const opp = game.players[oppSide];

  const isMyTurn =
    game.winner === null &&
    game.pendingDrafts.length === 0 &&
    pvpHandoffPending === null &&
    game.activePlayer === mySide;
  const canInteract = mode === 'pvp'
    ? game.winner === null && game.pendingDrafts.length === 0 && pvpHandoffPending === null
    : isMyTurn;
  const safeHandIdx = Math.min(selectedHandIndex, Math.max(0, me.hand.length - 1));
  const selectedKind = me.hand[safeHandIdx] ?? 'plain';
  const escalation = getEscalationBonus(game.turn);
  const endlessStage = mode === 'endless' ? (game.config.endlessStage ?? 1) : undefined;
  const endlessMeta = endlessStage ? getEndlessStageMeta(endlessStage) : null;
  const nextEndlessMeta = endlessStage ? getEndlessStageMeta(endlessStage + 1) : null;

  const pendingDraft = pvpHandoffPending === null ? (game.pendingDrafts[0] ?? null) : null;
  const humanControllerSide = mode === 'endless' ? 'black' : humanSide;
  const canPickRelic =
    pendingDraft !== null &&
    (mode === 'pvp' || ((mode === 'ai' || mode === 'endless') && pendingDraft.player === humanControllerSide));

  const canUndo =
    mode === 'ai' &&
    difficulty !== 'master' &&
    undoStack.length > 0 &&
    game.winner === null &&
    game.pendingDrafts.length === 0;

  const isEndlessMainCleared = mode === 'endless' && game.winner === 'black' && endlessMainClearPending;
  const isEndlessStageCleared =
    mode === 'endless' && game.winner === 'black' && !endlessMainClearPending && endlessRewards !== null;

  const handleInspect = (coord: Coord | null) => {
    if (coord) sfx.select();
    setInspectedCoord(coord);
  };

  return (
    <div
      className="app-viewport flex flex-col overflow-hidden"
      style={{
        paddingTop: 'max(4px, env(safe-area-inset-top))',
        paddingBottom: 'max(6px, env(safe-area-inset-bottom))',
        paddingLeft: 'max(4px, env(safe-area-inset-left))',
        paddingRight: 'max(4px, env(safe-area-inset-right))',
      }}
    >
      {/* Subtle geometric compass watermark */}
      <svg
        className="pointer-events-none fixed inset-0 w-full h-full opacity-55"
        viewBox="0 0 1000 600"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <circle cx="500" cy="300" r="245" fill="none" stroke="var(--compass-line)" strokeWidth="1" />
        <rect x="330" y="130" width="340" height="340" transform="rotate(45 500 300)" fill="none" stroke="var(--compass-line)" strokeWidth="1" />
      </svg>

      {/* SINGLE PERSISTENT ARENA TREE — Landscape: Hero Left Board + Right Command Rail; Portrait: Compact Full-Width Stack */}
      <main
        className="arena-grid relative z-10"
        data-orientation={isPortrait ? 'portrait' : 'landscape'}
        data-short-land={isShortLand ? '1' : '0'}
      >
        {/* Top Utility Controls (lives above right rail in landscape -> frees full vertical height for board!) */}
        <header className="arena-topbar flex items-center justify-between gap-1.5 relative z-20 min-h-[34px]">
          <div className="flex items-center gap-1.5 min-w-0">
            <button
              type="button"
              onClick={returnToLobby}
              aria-label="返回大厅"
              className="glass-pill btn-press w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center cursor-pointer shrink-0"
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
                <path d="M15 18l-6-6 6-6" />
              </svg>
            </button>

            {endlessMeta && (
              <span
                className="text-[10px] sm:text-[11px] px-2 py-0.5 rounded-full font-serif-title font-bold shrink-0"
                style={
                  endlessMeta.isTribulation
                    ? { background: 'rgba(184,59,50,0.22)', color: 'var(--danger)' }
                    : { background: 'rgba(207,169,86,0.2)', color: 'var(--accent-2)' }
                }
              >
                {endlessMeta.shortBadge}
              </span>
            )}

            <span className="font-serif-title font-bold text-xs sm:text-sm tracking-wide shrink-0">
              第 {game.turn} 手
            </span>

            {escalation > 0 && (
              <button
                type="button"
                onClick={() => setShowEscalationTip((v) => !v)}
                className="btn-press text-[10px] sm:text-[11px] px-2 py-0.5 rounded-full font-bold shrink-0 cursor-pointer"
                style={{ background: 'rgba(184,59,50,0.18)', color: 'var(--danger)' }}
              >
                劫+{escalation}
              </button>
            )}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {canUndo && (
              <button
                type="button"
                onClick={undoLastMove}
                title="悔棋（仅新兵/普通人机可用）"
                className="glass-pill btn-press rounded-full px-2.5 h-7 sm:h-8 text-[11px] sm:text-xs font-medium cursor-pointer flex items-center gap-1"
                style={{ color: 'var(--accent-2)' }}
              >
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M9 14 4 9l5-5" />
                  <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
                </svg>
                悔棋
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowLogDrawer(true)}
              className="glass-pill btn-press rounded-full px-2.5 h-7 sm:h-8 text-[11px] sm:text-xs font-medium cursor-pointer"
            >
              战报
            </button>
            <button
              type="button"
              onClick={onOpenCodex}
              className="glass-pill btn-press rounded-full px-2.5 h-7 sm:h-8 text-[11px] sm:text-xs font-medium cursor-pointer"
            >
              图鉴
            </button>
            <button
              type="button"
              onClick={() => setAudio(!muted, volume)}
              aria-label={muted ? '开启音效' : '静音'}
              className="glass-pill btn-press w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center cursor-pointer"
            >
              {muted ? (
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M11 5L6 9H2v6h4l5 4V5z" />
                  <line x1="23" y1="9" x2="17" y2="15" />
                  <line x1="17" y1="9" x2="23" y2="15" />
                </svg>
              ) : (
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M11 5L6 9H2v6h4l5 4V5z" />
                  <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                </svg>
              )}
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="切换明暗主题"
              className="glass-pill btn-press w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center cursor-pointer"
            >
              {theme === 'dark' ? (
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="4" />
                  <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
                </svg>
              ) : (
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
                </svg>
              )}
            </button>
          </div>

          {/* Tap-to-view Escalation ("劫") micro tooltip */}
          <AnimatePresence>
            {showEscalationTip && escalation > 0 && (
              <motion.div
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                onClick={() => setShowEscalationTip(false)}
                className="absolute top-9 left-0 z-40 glass-panel rounded-2xl px-3.5 py-2 text-xs max-w-xs cursor-pointer shadow-lg"
              >
                <strong style={{ color: 'var(--danger)' }}>天劫升温（劫+{escalation}）</strong>
                <p className="mt-0.5 leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
                  第 40 手起每 10 手触发，双方所有连线基础伤额外 +{escalation}；60 手起护盾衰减防拖沓。
                </p>
              </motion.div>
            )}
          </AnimatePresence>
        </header>

        {/* Both Player HUDs (stacked vertically on normal landscape; side-by-side on portrait & short landscape!) */}
        <div className="arena-players players-stack">
          <PlayerHud
            player={me}
            isActive={game.activePlayer === me.id}
            isShaking={activeFx?.shakePlayer === me.id}
            compact={isPortrait || isShortLand}
            statusTag={game.activePlayer === me.id ? '你的回合' : undefined}
            onInspectPlayer={() => {
              sfx.select();
              setInspectedPlayerId(me.id);
            }}
          />
          <PlayerHud
            player={opp}
            isActive={game.activePlayer === opp.id}
            isShaking={activeFx?.shakePlayer === opp.id}
            compact={isPortrait || isShortLand}
            statusTag={game.activePlayer === opp.id ? (aiThinking ? '思考中' : '行动中') : undefined}
            onInspectPlayer={() => {
              sfx.select();
              setInspectedPlayerId(opp.id);
            }}
          />
        </div>

        {/* Hero Full-Size Square Board Slot */}
        <section
          ref={boardSlotRef}
          className="arena-board flex items-center justify-center relative"
        >
          <div
            style={{ width: `${boardPx}px`, height: `${boardPx}px` }}
            className="flex items-center justify-center shrink-0"
          >
            <BoardView
              game={game}
              canInteract={canInteract}
              selectedHandIndex={safeHandIdx}
              selectedKind={selectedKind}
              activePlayer={me.id}
              activeFx={activeFx}
              inspection={inspection}
              onPlace={placeAt}
              onInspectStone={handleInspect}
            />
          </div>

          {/* Cascading Combo Formula Animation / Ability Toast */}
          <div className="absolute top-2.5 left-1/2 -translate-x-1/2 z-30">
            <AnimatePresence mode="wait">
              {activeFx?.breakdown ? (
                <ComboCascadeCard
                  key={`cc-${activeFx.id}`}
                  breakdown={activeFx.breakdown}
                  hasPendingModal={activeFx.hasPendingModal}
                  onDismiss={dismissFx}
                />
              ) : activeFx?.bannerText ? (
                <motion.div
                  key={`bn-${activeFx.id}`}
                  initial={{ opacity: 0, y: -8, scale: 0.94 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -6 }}
                  className="pointer-events-none glass-pill rounded-full px-3.5 py-1 text-xs font-serif-title font-bold shadow-lg whitespace-nowrap"
                >
                  {activeFx.bannerText}
                </motion.div>
              ) : null}
            </AnimatePresence>
          </div>

          {/* Floating Stone Inspector Overlay (works identically in landscape & portrait, NEVER shifts board!) */}
          <AnimatePresence>
            {inspection && (
              <motion.div
                key={`insp-${inspection.coord.r}-${inspection.coord.c}`}
                initial={{ opacity: 0, y: 16, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 14, scale: 0.96, transition: { duration: 0.18, ease: [0.22, 1, 0.36, 1] } }}
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                className="absolute bottom-2 left-1/2 -translate-x-1/2 w-[min(94%,340px)] z-40"
              >
                <StoneInspector
                  info={inspection}
                  onClose={() => setInspectedCoord(null)}
                  compact={isPortrait || isShortLand}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </section>

        {/* Bottom-Anchored Hand Stone Tray */}
        <div className="arena-hand">
          <HandDock
            player={me}
            selectedIndex={safeHandIdx}
            canAct={canInteract}
            swiftBonusActive={game.swiftBonusActive && game.activePlayer === me.id}
            onSelect={selectHandIndex}
            onInspectStoneKind={(kind) => {
              sfx.select();
              setInspectedHandKind({ owner: me.id, kind });
            }}
            onReroll={rerollHand}
            compact={isPortrait || isShortLand}
          />
        </div>
      </main>

      {/* Post-Game Review Floating Bar */}
      <AnimatePresence>
        {game.winner && reviewingFinalBoard && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 glass-panel rounded-full px-3.5 py-2 flex items-center gap-2.5 shadow-2xl whitespace-nowrap"
          >
            <span className="text-xs font-serif-title font-bold">
              终局复盘 · {game.players[game.winner].name}胜
            </span>
            <button
              type="button"
              onClick={() => setReviewingFinalBoard(false)}
              className="btn-press px-3 py-1 rounded-full text-xs font-semibold cursor-pointer"
              style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
            >
              {isEndlessMainCleared ? '返回通关结算' : isEndlessStageCleared ? '领取过关强化' : '返回结算'}
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Player Status & Buffs Glass Popover */}
      <AnimatePresence>
        {inspectedPlayerId && (
          <PlayerDetailPopover
            key={inspectedPlayerId}
            player={game.players[inspectedPlayerId]}
            turn={game.turn}
            endlessStage={endlessStage}
            onClose={() => setInspectedPlayerId(null)}
          />
        )}
      </AnimatePresence>

      {/* Hand Stone Ability Detail Modal */}
      <AnimatePresence>
        {inspectedHandKind && (
          <StoneDetailModal
            key={`${inspectedHandKind.owner}-${inspectedHandKind.kind}`}
            owner={inspectedHandKind.owner}
            kind={inspectedHandKind.kind}
            onClose={() => setInspectedHandKind(null)}
          />
        )}
      </AnimatePresence>

      {/* Slide-over Battle Log Drawer */}
      <AnimatePresence>
        {showLogDrawer && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowLogDrawer(false)}
            className="fixed inset-0 z-40 bg-black/35 backdrop-blur-[2px] flex justify-end"
          >
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', stiffness: 380, damping: 34 }}
              onClick={(e) => e.stopPropagation()}
              className="glass-panel h-full w-72 sm:w-80 p-4 flex flex-col"
              style={{
                paddingTop: 'max(16px, env(safe-area-inset-top))',
                paddingBottom: 'max(16px, env(safe-area-inset-bottom))',
              }}
            >
              <div className="flex items-center justify-between pb-3 border-b" style={{ borderColor: 'var(--hairline)' }}>
                <span className="font-serif-title font-bold text-base">战报</span>
                <button
                  type="button"
                  onClick={() => setShowLogDrawer(false)}
                  className="btn-press w-7 h-7 rounded-full flex items-center justify-center text-xs cursor-pointer"
                  style={{ background: 'rgba(140,130,110,0.16)' }}
                >
                  ✕
                </button>
              </div>
              <div className="flex-1 overflow-y-auto scroll-pane pt-3 space-y-2 text-xs leading-relaxed">
                {[...game.log].reverse().map((line, i) => (
                  <div
                    key={i}
                    className="pb-2 border-b last:border-b-0"
                    style={{
                      borderColor: 'var(--hairline)',
                      color: i === 0 ? 'var(--ink)' : 'var(--ink-soft)',
                    }}
                  >
                    {line}
                  </div>
                ))}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Local PvP Privacy Handoff Curtain (waits for line-clear FX!) */}
      <AnimatePresence>
        {pvpHandoffPending && !fxBlocksModals && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-md"
          >
            <motion.div
              initial={{ scale: 0.94, y: 10 }}
              animate={{ scale: 1, y: 0 }}
              className="glass-panel rounded-3xl p-6 max-w-xs w-full text-center space-y-4"
            >
              <div className="flex justify-center">
                <span
                  className={`w-11 h-11 rounded-full ${pvpHandoffPending === 'black' ? 'stone-black' : 'stone-white'}`}
                />
              </div>
              <div>
                <h2 className="font-serif-title text-xl font-bold">
                  轮到 {game.players[pvpHandoffPending].name}
                </h2>
                <p className="text-xs mt-1" style={{ color: 'var(--ink-soft)' }}>
                  请交接设备后轻触继续
                </p>
              </div>
              <button
                type="button"
                onClick={confirmPvpHandoff}
                className="btn-press hover-lift w-full py-2.5 rounded-2xl font-serif-title font-bold text-sm cursor-pointer"
                style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
              >
                继续
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Relic Three-Choose-One Modal (waits until line-clear cascade finishes!) */}
      <AnimatePresence>
        {pendingDraft && !fxBlocksModals && (
          <RelicDraftModal
            key={`${pendingDraft.player}-${pendingDraft.reason}-${pendingDraft.triggerDetail}`}
            draft={pendingDraft}
            playerName={game.players[pendingDraft.player].name}
            canChoose={canPickRelic}
            aiSelectedRelic={aiSelectedRelicPreview}
            onChoose={chooseRelic}
            onSkipAiWait={!canPickRelic ? skipAiRelicWait : undefined}
          />
        )}
      </AnimatePresence>

      {/* Balatro-style Stage 8 Formal Victory Settlement Modal (before entering exponential Tribulation Endless!) */}
      <AnimatePresence>
        {isEndlessMainCleared && !fxBlocksModals && !reviewingFinalBoard && nextEndlessMeta && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.92, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 8 }}
              transition={{ type: 'spring', stiffness: 360, damping: 28 }}
              className="glass-panel rounded-3xl p-5 sm:p-6 max-w-md w-full text-center space-y-4 max-h-[90dvh] overflow-y-auto scroll-pane"
              style={{ borderColor: 'var(--accent-2)' }}
            >
              <div className="space-y-1">
                <span
                  className="inline-block text-[11px] leading-4 px-3 py-0.5 rounded-full font-semibold tracking-wide"
                  style={{ background: 'rgba(207,169,86,0.22)', color: 'var(--accent-2)' }}
                >
                  八关通关 · 斩破太虚劫主
                </span>
                <h2 className="font-serif-title text-2xl sm:text-3xl font-black tracking-wide">
                  通关大捷
                </h2>
                <p className="text-xs tabular-nums" style={{ color: 'var(--ink-soft)' }}>
                  第 {game.turn} 手 · 累计通关 {Math.max(1, endlessRecord.clears)} 次
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2 text-left">
                <div className="rounded-2xl px-3.5 py-2.5" style={{ background: 'var(--surface-raised)', border: '1px solid var(--hairline)' }}>
                  <div className="text-[11px]" style={{ color: 'var(--ink-soft)' }}>最高爆发</div>
                  <div className="text-base font-bold tabular-nums leading-tight mt-1" style={{ color: 'var(--accent-2)' }}>
                    {game.players.black.stats.maxSingleHit} 伤
                  </div>
                </div>
                <div className="rounded-2xl px-3.5 py-2.5" style={{ background: 'var(--surface-raised)', border: '1px solid var(--hairline)' }}>
                  <div className="text-[11px]" style={{ color: 'var(--ink-soft)' }}>总伤 / 多连</div>
                  <div className="text-base font-bold tabular-nums leading-tight mt-1">
                    {game.players.black.stats.damageDealt} · {game.players.black.stats.maxMultiLine}连
                  </div>
                </div>
                <div className="rounded-2xl px-3.5 py-2.5" style={{ background: 'var(--surface-raised)', border: '1px solid var(--hairline)' }}>
                  <div className="text-[11px]" style={{ color: 'var(--ink-soft)' }}>秘宝 / 剑意</div>
                  <div className="text-sm font-bold tabular-nums leading-tight mt-1">
                    {game.players.black.relics.length} 件 · 剑+{game.players.black.bonusLineDamage}
                  </div>
                </div>
                <div className="rounded-2xl px-3.5 py-2.5" style={{ background: 'var(--surface-raised)', border: '1px solid var(--hairline)' }}>
                  <div className="text-[11px]" style={{ color: 'var(--ink-soft)' }}>生命 / 护盾</div>
                  <div className="text-sm font-bold tabular-nums leading-tight mt-1">
                    {game.players.black.hp}/{game.players.black.maxHp} · 盾+{game.players.black.startShieldBonus}
                  </div>
                </div>
              </div>

              {/* Concise Tribulation 1 Preview Card */}
              <div
                className="rounded-2xl px-3.5 py-3 text-left space-y-2"
                style={{
                  background: 'rgba(184,59,50,0.09)',
                  border: '1px solid rgba(184,59,50,0.26)',
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-serif-title font-bold" style={{ color: 'var(--danger)' }}>
                    无尽劫境 · {nextEndlessMeta.enemyTitle}
                  </span>
                  <span
                    className="text-[10px] leading-4 px-2 py-0.2 rounded-full font-semibold"
                    style={{ background: 'rgba(184,59,50,0.18)', color: 'var(--danger)' }}
                  >
                    指数难度
                  </span>
                </div>
                <div
                  className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs leading-4 tabular-nums font-semibold"
                  style={{ color: 'var(--ink-soft)' }}
                >
                  <span style={{ color: 'var(--ink)' }}>{nextEndlessMeta.enemyHp} 血</span>
                  <span className="opacity-30">·</span>
                  <span style={{ color: 'var(--shield)' }}>{nextEndlessMeta.enemyShield} 盾</span>
                  <span className="opacity-30">·</span>
                  <span style={{ color: '#e08e26' }}>剑+{nextEndlessMeta.enemyBonusLineDamage}</span>
                  <span className="opacity-30">·</span>
                  <span>{nextEndlessMeta.enemyRelicCount} 秘宝</span>
                </div>
              </div>

              {/* Clear Primary Choice Pair: Continue Endless vs Return to Lobby */}
              <div className="space-y-2.5 pt-0.5">
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={continueEndlessAfterClear}
                    className="btn-press hover-lift flex-[1.35] py-3 rounded-2xl font-serif-title font-bold text-sm sm:text-base cursor-pointer shadow-lg"
                    style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
                  >
                    继续无尽 · 劫 1
                  </button>
                  <button
                    type="button"
                    onClick={returnToLobby}
                    className="btn-press hover-lift flex-1 py-3 rounded-2xl font-serif-title font-bold text-sm sm:text-base cursor-pointer"
                    style={{
                      background: 'var(--surface-raised)',
                      border: '1.5px solid var(--hairline)',
                      color: 'var(--ink)',
                    }}
                  >
                    返回大厅
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setShowShareCard(true)}
                    className="btn-press hover-lift py-2 rounded-2xl text-xs font-semibold cursor-pointer"
                    style={{ border: '1px solid var(--accent-2)', color: 'var(--accent-2)' }}
                  >
                    生成战绩卡
                  </button>
                  <button
                    type="button"
                    onClick={() => setReviewingFinalBoard(true)}
                    className="btn-press hover-lift py-2 rounded-2xl text-xs font-semibold cursor-pointer"
                    style={{ border: '1px solid var(--hairline)', color: 'var(--ink-soft)' }}
                  >
                    查看终局棋盘
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Endless Stage Clear Reward Modal (waits until final line-clear cascade finishes!) */}
      <AnimatePresence>
        {isEndlessStageCleared && !fxBlocksModals && !reviewingFinalBoard && endlessRewards && endlessStage && nextEndlessMeta && (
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
              className="glass-panel rounded-3xl p-5 sm:p-6 max-w-2xl w-full space-y-4 max-h-[90dvh] overflow-y-auto scroll-pane"
            >
              <div className="text-center space-y-2">
                <span
                  className="inline-block text-[11px] leading-4 px-3 py-0.5 rounded-full font-semibold tabular-nums"
                  style={
                    nextEndlessMeta.isTribulation
                      ? { background: 'rgba(184,59,50,0.2)', color: 'var(--danger)' }
                      : { background: 'rgba(207,169,86,0.22)', color: 'var(--accent-2)' }
                  }
                >
                  {formatEndlessStageName(endlessStage)}告捷 · 回血 40%
                </span>
                <h2 className="font-serif-title text-xl sm:text-2xl font-black">
                  择一强化 · 再战{nextEndlessMeta.stageLabel}
                </h2>
                {/* Uniform-font Next Enemy Preview Strip (zero mixed-font baseline drift) */}
                <div
                  className="inline-flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-[11px] leading-4 tabular-nums px-3.5 py-1.5 rounded-full"
                  style={{ background: 'var(--surface-raised)', border: '1px solid var(--hairline)', color: 'var(--ink-soft)' }}
                >
                  <span className="font-semibold" style={{ color: nextEndlessMeta.isBoss ? 'var(--danger)' : 'var(--ink)' }}>
                    {nextEndlessMeta.enemyTitle}
                  </span>
                  <span aria-hidden="true" className="opacity-30">|</span>
                  <span className="font-semibold" style={{ color: 'var(--ink)' }}>{nextEndlessMeta.enemyHp} 血</span>
                  <span className="font-semibold" style={{ color: 'var(--shield)' }}>{nextEndlessMeta.enemyShield} 盾</span>
                  {nextEndlessMeta.enemyBonusLineDamage > 0 && (
                    <span className="font-semibold" style={{ color: '#e08e26' }}>
                      剑+{nextEndlessMeta.enemyBonusLineDamage}
                    </span>
                  )}
                  {nextEndlessMeta.enemyRelicCount > 0 && (
                    <span className="font-medium">{nextEndlessMeta.enemyRelicCount} 秘宝</span>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3">
                {endlessRewards.map((rw) => (
                  <motion.button
                    key={rw.id}
                    type="button"
                    whileTap={{ scale: 0.97 }}
                    onClick={() => claimEndlessReward(rw)}
                    className="hover-lift text-left rounded-2xl p-3.5 sm:p-4 flex flex-col justify-between gap-3 cursor-pointer"
                    style={{
                      background: 'var(--surface-raised)',
                      border: `1.5px solid ${rw.accentHex}66`,
                    }}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span
                          className="w-9 h-9 rounded-xl flex items-center justify-center font-serif-title text-lg font-black"
                          style={{ background: `${rw.accentHex}22`, color: rw.accentHex }}
                        >
                          {rw.glyph}
                        </span>
                        <span
                          className="text-[10px] leading-4 px-2 py-0.5 rounded-full font-semibold"
                          style={{ background: `${rw.accentHex}1e`, color: rw.accentHex }}
                        >
                          {rw.tag}
                        </span>
                      </div>
                      <h3 className="font-serif-title text-base font-bold">{rw.title}</h3>
                      <p className="text-xs leading-relaxed mt-1 tabular-nums" style={{ color: 'var(--ink-soft)' }}>
                        {rw.summary}
                      </p>
                    </div>
                    <div
                      className="text-center text-xs font-semibold py-1.5 rounded-xl"
                      style={{ background: `${rw.accentHex}22`, color: rw.accentHex }}
                    >
                      选取并前进
                    </div>
                  </motion.button>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowShareCard(true)}
                  className="btn-press text-xs px-3.5 py-1.5 rounded-full font-semibold cursor-pointer"
                  style={{ border: '1px solid var(--accent-2)', color: 'var(--accent-2)' }}
                >
                  生成战绩卡
                </button>
                <button
                  type="button"
                  onClick={() => setReviewingFinalBoard(true)}
                  className="btn-press text-xs px-3.5 py-1.5 rounded-full font-semibold cursor-pointer"
                  style={{ border: '1px solid var(--hairline)', color: 'var(--ink-soft)' }}
                >
                  查看终局棋盘
                </button>
                <button
                  type="button"
                  onClick={returnToLobby}
                  className="btn-press text-xs px-3.5 py-1.5 rounded-full font-semibold cursor-pointer"
                  style={{
                    background: 'var(--surface-raised)',
                    border: '1px solid var(--hairline)',
                    color: 'var(--ink)',
                  }}
                >
                  返回大厅
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Standard Victory / Defeat Modal (waits until final line-clear cascade finishes!) */}
      <AnimatePresence>
        {game.winner && !fxBlocksModals && !isEndlessMainCleared && !isEndlessStageCleared && !reviewingFinalBoard && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setReviewingFinalBoard(true)}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-sm"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.93, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 8 }}
              transition={{ type: 'spring', stiffness: 360, damping: 28 }}
              onClick={(e) => e.stopPropagation()}
              className="glass-panel rounded-3xl p-6 max-w-sm w-full text-center space-y-4"
            >
              <div>
                <h2 className="font-serif-title text-2xl font-black">
                  {mode === 'endless' && endlessStage
                    ? `止步${endlessStage > ENDLESS_MAIN_STAGES ? '无尽 · ' : ''}${formatEndlessStageName(endlessStage)}`
                    : `${game.players[game.winner].name} 胜`}
                </h2>
                <div className="text-xs mt-1" style={{ color: 'var(--ink-soft)' }}>
                  第 {game.turn} 手终结
                  {mode === 'endless' && endlessRecord.bestStage > 0
                    ? ` · 历史最高${formatEndlessStageName(endlessRecord.bestStage)}`
                    : ''}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs text-left">
                {(['black', 'white'] as const).map((pid) => {
                  const p = game.players[pid];
                  return (
                    <div
                      key={pid}
                      className="rounded-2xl p-3 space-y-1"
                      style={{ background: 'var(--surface-raised)', border: '1px solid var(--hairline)' }}
                    >
                      <div className="font-serif-title font-bold truncate">{p.name}</div>
                      <div style={{ color: 'var(--ink-soft)' }}>连线 {p.stats.linesFormed} · 最高 {p.stats.maxMultiLine}连</div>
                      <div style={{ color: 'var(--ink-soft)' }}>最高单伤 {p.stats.maxSingleHit} · 总伤 {p.stats.damageDealt}</div>
                    </div>
                  );
                })}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setReviewingFinalBoard(true)}
                  className="btn-press hover-lift py-2 rounded-2xl text-xs font-semibold cursor-pointer"
                  style={{ border: '1px solid var(--hairline)' }}
                >
                  查看终局棋盘
                </button>
                <button
                  type="button"
                  onClick={() => setShowShareCard(true)}
                  className="btn-press hover-lift py-2 rounded-2xl text-xs font-semibold cursor-pointer"
                  style={{ border: '1px solid var(--accent-2)', color: 'var(--accent-2)' }}
                >
                  生成战绩卡
                </button>
              </div>

              <div className="flex gap-2.5">
                <button
                  type="button"
                  onClick={restartMatch}
                  className="btn-press hover-lift flex-1 py-2.5 rounded-2xl font-serif-title font-bold text-sm cursor-pointer"
                  style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
                >
                  再来一局
                </button>
                <button
                  type="button"
                  onClick={returnToLobby}
                  className="btn-press hover-lift px-4 py-2.5 rounded-2xl font-semibold text-sm cursor-pointer"
                  style={{ border: '1px solid var(--hairline)' }}
                >
                  大厅
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* First-Match Lightweight 3-Step Onboarding Guide */}
      <AnimatePresence>
        {showOnboarding && !pendingDraft && !game.winner && !pvpHandoffPending && !showShareCard && (
          <OnboardingGuide isPortrait={isPortrait} onDismiss={() => setShowOnboarding(false)} />
        )}
      </AnimatePresence>

      {/* Local Canvas Battle Report Share Card Modal */}
      <AnimatePresence>
        {showShareCard && (
          <ShareCardModal
            game={game}
            mode={mode}
            humanSide={humanSide}
            endlessRecord={endlessRecord}
            theme={theme}
            onClose={() => setShowShareCard(false)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
