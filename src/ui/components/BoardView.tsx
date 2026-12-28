import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  getEscalationBonus,
  inBounds,
  opponentOf,
  previewPlacementOutcome,
  STONE_DEFS,
  type Coord,
  type GameState,
  type PlayerId,
  type StoneInspection,
  type StoneKind,
} from '../../engine/index.ts';
import { sfx } from '../../audio/synth.ts';
import type { ActiveFx } from '../../store/gameStore.ts';
import { StoneBadge } from './StoneBadge.tsx';
import { StoneFxOverlay } from './StoneFxOverlay.tsx';

interface BoardViewProps {
  game: GameState;
  canInteract: boolean;
  selectedHandIndex: number;
  selectedKind: StoneKind;
  activePlayer: PlayerId;
  activeFx: ActiveFx | null;
  inspection: StoneInspection | null;
  onPlace: (r: number, c: number) => void;
  onInspectStone: (coord: Coord | null) => void;
}

const COL_LABELS = 'ABCDEFGHIJKLMNO';

function formatCoord(coord: Coord): string {
  return `${COL_LABELS[coord.c] ?? coord.c + 1}${coord.r + 1}`;
}

function getStarPoints(size: number): Coord[] {
  const mid = Math.floor(size / 2);
  const edge = size >= 15 ? 3 : size === 13 ? 3 : 2;
  const far = size - 1 - edge;
  return [
    { r: mid, c: mid },
    { r: edge, c: edge },
    { r: edge, c: far },
    { r: far, c: edge },
    { r: far, c: far },
  ];
}

export function BoardView({
  game,
  canInteract,
  selectedHandIndex,
  selectedKind,
  activePlayer,
  activeFx,
  inspection,
  onPlace,
  onInspectStone,
}: BoardViewProps) {
  const size = game.config.boardSize;
  const gridRef = useRef<HTMLDivElement | null>(null);

  // Desktop mouse hover coordinate
  const [hoverCoord, setHoverCoord] = useState<Coord | null>(null);
  // Touch armed (single-tap preview) coordinate to prevent accidental 1-tap misplacement
  const [armedCoord, setArmedCoord] = useState<Coord | null>(null);
  // Touch hold/drag live aiming state
  const [touchAim, setTouchAim] = useState<{ coord: Coord | null; outOfBounds: boolean } | null>(null);

  const touchStateRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    startCell: Coord | null;
    aiming: boolean;
    lastAimKey: string;
    holdTimer: ReturnType<typeof setTimeout> | null;
  } | null>(null);

  // Clear armed/aiming preview whenever turn or hand changes
  useEffect(() => {
    setArmedCoord(null);
    setTouchAim(null);
  }, [game.turn, game.activePlayer, selectedHandIndex]);

  const stars = useMemo(() => getStarPoints(size), [size]);
  const enemyId = opponentOf(activePlayer);

  // Active preview coordinate: touch drag aim > touch armed > mouse hover
  const activePreviewCoord: Coord | null =
    touchAim !== null ? (touchAim.outOfBounds ? null : touchAim.coord) : armedCoord ?? hoverCoord;

  const isCrosshairVisible = touchAim !== null || armedCoord !== null;

  // Live placement outcome calculation for active preview coordinate
  const placementPreview = useMemo(() => {
    if (!canInteract || !activePreviewCoord) return null;
    if (game.board[activePreviewCoord.r]?.[activePreviewCoord.c] !== null) return null;
    return previewPlacementOutcome(
      game,
      activePlayer,
      selectedHandIndex,
      activePreviewCoord.r,
      activePreviewCoord.c,
    );
  }, [canInteract, activePreviewCoord, game, activePlayer, selectedHandIndex]);

  // AoE range highlight for bomb / freeze / corrupt
  const aoeMap = useMemo(() => {
    const map = new Map<string, 'bomb' | 'freeze' | 'corrupt'>();
    if (!canInteract || !activePreviewCoord) return map;
    const { r, c } = activePreviewCoord;
    if (game.board[r]?.[c] !== null) return map;

    if (selectedKind === 'bomb') {
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          if (dr === 0 && dc === 0) continue;
          const nr = r + dr;
          const nc = c + dc;
          if (inBounds(size, nr, nc)) map.set(`${nr},${nc}`, 'bomb');
        }
      }
    } else if (selectedKind === 'freeze') {
      const hasNova = game.players[activePlayer].relics.includes('frost_nova');
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          if (dr === 0 && dc === 0) continue;
          if (!hasNova && Math.abs(dr) + Math.abs(dc) !== 1) continue;
          const nr = r + dr;
          const nc = c + dc;
          if (inBounds(size, nr, nc)) {
            const cell = game.board[nr][nc];
            if (cell && cell.owner === enemyId) map.set(`${nr},${nc}`, 'freeze');
          }
        }
      }
    } else if (selectedKind === 'corrupt') {
      for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
        const nr = r + dr;
        const nc = c + dc;
        if (inBounds(size, nr, nc)) {
          const cell = game.board[nr][nc];
          if (cell && cell.owner === enemyId && cell.kind !== 'anchor') {
            map.set(`${nr},${nc}`, 'corrupt');
          }
        }
      }
    }
    return map;
  }, [canInteract, activePreviewCoord, selectedKind, game.board, game.players, activePlayer, enemyId, size]);

  // Key completion slots for currently inspected stone
  const inspectSlotSet = useMemo(() => {
    const set = new Set<string>();
    if (!inspection) return set;
    for (const ax of inspection.axes) {
      if (!ax.canComplete || ax.contiguousLen < 2) continue;
      for (const slot of ax.keySlots) {
        set.add(`${slot.r},${slot.c}`);
      }
    }
    return set;
  }, [inspection]);

  const cellFromClientPoint = useCallback(
    (clientX: number, clientY: number): { coord: Coord | null; outOfBounds: boolean } => {
      const el = gridRef.current;
      if (!el) return { coord: null, outOfBounds: true };
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return { coord: null, outOfBounds: true };

      const pad = 16;
      if (
        clientX < rect.left - pad ||
        clientX > rect.right + pad ||
        clientY < rect.top - pad ||
        clientY > rect.bottom + pad
      ) {
        return { coord: null, outOfBounds: true };
      }

      const relX = Math.max(0, Math.min(rect.width - 0.01, clientX - rect.left));
      const relY = Math.max(0, Math.min(rect.height - 0.01, clientY - rect.top));
      const c = Math.floor((relX / rect.width) * size);
      const r = Math.floor((relY / rect.height) * size);
      if (!inBounds(size, r, c)) return { coord: null, outOfBounds: true };
      return { coord: { r, c }, outOfBounds: false };
    },
    [size],
  );

  // Touch Pointer Events: Hold (>=150ms) or Drag to aim with crosshair -> Release to place (slide out to cancel).
  // Quick tap on empty cell arms preview (tap again to confirm, preventing mis-taps on small screens).
  const handleGridPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse') return; // Mouse uses crisp hover + click
    if (touchStateRef.current) return;

    const { coord, outOfBounds } = cellFromClientPoint(e.clientX, e.clientY);
    if (outOfBounds || !coord) return;

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch { /* ignore */ }

    const startCell = coord;
    const state = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startCell,
      aiming: false,
      lastAimKey: `${startCell.r},${startCell.c}`,
      holdTimer: null as ReturnType<typeof setTimeout> | null,
    };

    if (canInteract) {
      state.holdTimer = setTimeout(() => {
        if (!touchStateRef.current || touchStateRef.current.pointerId !== e.pointerId) return;
        touchStateRef.current.aiming = true;
        onInspectStone(null);
        setArmedCoord(null);
        sfx.select();
        setTouchAim({ coord: startCell, outOfBounds: false });
      }, 150);
    }

    touchStateRef.current = state;
  };

  const handleGridPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const ts = touchStateRef.current;
    if (!ts || ts.pointerId !== e.pointerId || e.pointerType === 'mouse') return;

    const moved = Math.hypot(e.clientX - ts.startX, e.clientY - ts.startY);
    if (!ts.aiming && moved > 7 && canInteract) {
      if (ts.holdTimer) {
        clearTimeout(ts.holdTimer);
        ts.holdTimer = null;
      }
      ts.aiming = true;
      onInspectStone(null);
      setArmedCoord(null);
    }

    if (ts.aiming) {
      const hit = cellFromClientPoint(e.clientX, e.clientY);
      const nextKey = hit.coord ? `${hit.coord.r},${hit.coord.c}` : 'out';
      if (nextKey !== ts.lastAimKey) {
        ts.lastAimKey = nextKey;
        if (!hit.outOfBounds) sfx.select();
      }
      setTouchAim(hit);
    }
  };

  const finishTouch = (e: React.PointerEvent<HTMLDivElement>, cancelled: boolean) => {
    const ts = touchStateRef.current;
    if (!ts || ts.pointerId !== e.pointerId || e.pointerType === 'mouse') return;

    if (ts.holdTimer) {
      clearTimeout(ts.holdTimer);
      ts.holdTimer = null;
    }
    touchStateRef.current = null;

    if (cancelled) {
      setTouchAim(null);
      return;
    }

    if (ts.aiming) {
      const hit = cellFromClientPoint(e.clientX, e.clientY);
      setTouchAim(null);
      if (!hit.outOfBounds && hit.coord && canInteract && game.board[hit.coord.r][hit.coord.c] === null) {
        onInspectStone(null);
        setArmedCoord(null);
        onPlace(hit.coord.r, hit.coord.c);
      }
      return;
    }

    // Quick tap (<150ms & minimal movement)
    const tap = ts.startCell;
    if (!tap) return;
    const cell = game.board[tap.r]?.[tap.c];
    if (cell !== null) {
      setArmedCoord(null);
      const alreadyInspected = inspection?.coord.r === tap.r && inspection?.coord.c === tap.c;
      onInspectStone(alreadyInspected ? null : tap);
    } else if (canInteract) {
      onInspectStone(null);
      if (armedCoord && armedCoord.r === tap.r && armedCoord.c === tap.c) {
        setArmedCoord(null);
        onPlace(tap.r, tap.c);
      } else {
        sfx.select();
        setArmedCoord(tap);
      }
    } else {
      setArmedCoord(null);
      onInspectStone(null);
    }
  };

  const cellPercent = 100 / size;
  const centerPct = (idx: number) => (idx + 0.5) * cellPercent;

  // Build concise preview summary label for Touch Aim HUD / Hover Pill
  const previewLabel = useMemo(() => {
    if (!placementPreview) return null;
    if (placementPreview.willFormLines > 0) {
      const multi = placementPreview.willFormLines > 1 ? `${placementPreview.willFormLines}连 · ` : '';
      const heal = placementPreview.healAmount > 0 ? ` +${placementPreview.healAmount}♥` : '';
      return `${multi}${placementPreview.rawDamage}伤${heal}`;
    }
    if (placementPreview.bombEnemyCount > 0 || placementPreview.bombSelfCount > 0) {
      return `清敌${placementPreview.bombEnemyCount}${placementPreview.bombSelfCount > 0 ? `/己${placementPreview.bombSelfCount}` : ''}`;
    }
    if (placementPreview.freezeCount > 0) return `冰封 ${placementPreview.freezeCount}子`;
    if (placementPreview.corruptCount > 0) return '策反 1子';
    return null;
  }, [placementPreview]);

  const isEpicFx = Boolean(activeFx?.breakdown && activeFx.breakdown.lineCount >= 2);
  const isBombShake = Boolean(activeFx?.bombCenter);
  const escalationBonus = getEscalationBonus(game.turn);
  const escalationLevel = escalationBonus >= 6 ? 3 : escalationBonus >= 4 ? 2 : escalationBonus >= 2 ? 1 : 0;

  return (
    <motion.div
      data-escalation={escalationLevel > 0 ? String(escalationLevel) : undefined}
      animate={
        activeFx?.breakdown
          ? isEpicFx
            ? { x: [0, -5, 5, -4, 3, 0], y: [0, 3, -3, 2, 0] }
            : { x: [0, -2.5, 2.5, -1.5, 0] }
          : isBombShake
            ? { x: [0, -4, 4, -2.5, 2, 0], y: [0, 2.5, -2.5, 1.5, 0] }
            : { x: 0, y: 0 }
      }
      transition={{ duration: isEpicFx ? 0.38 : isBombShake ? 0.3 : 0.24 }}
      className="board-surface relative w-full h-full rounded-2xl p-[3.2%] no-select-touch"
      onPointerLeave={() => setHoverCoord(null)}
    >
      <div
        ref={gridRef}
        className="relative w-full h-full"
        onPointerDown={handleGridPointerDown}
        onPointerMove={handleGridPointerMove}
        onPointerUp={(e) => finishTouch(e, false)}
        onPointerCancel={(e) => finishTouch(e, true)}
      >
        {/* Grid lines, Star points, Touch Crosshair & Inspection Rails SVG */}
        <svg
          className="absolute inset-0 w-full h-full pointer-events-none"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
        >
          {Array.from({ length: size }, (_, i) => {
            const pos = centerPct(i);
            const start = centerPct(0);
            const end = centerPct(size - 1);
            return (
              <g key={i}>
                <line
                  x1={start}
                  y1={pos}
                  x2={end}
                  y2={pos}
                  stroke="var(--board-grid)"
                  strokeWidth={i === 0 || i === size - 1 ? 0.36 : 0.22}
                />
                <line
                  x1={pos}
                  y1={start}
                  x2={pos}
                  y2={end}
                  stroke="var(--board-grid)"
                  strokeWidth={i === 0 || i === size - 1 ? 0.36 : 0.22}
                />
              </g>
            );
          })}
          {stars.map((s) => (
            <circle
              key={`${s.r}-${s.c}`}
              cx={centerPct(s.c)}
              cy={centerPct(s.r)}
              r={0.62}
              fill="var(--board-star)"
            />
          ))}

          {/* Precision Touch Crosshair lines (visible even when finger covers the target cell!) */}
          {isCrosshairVisible && activePreviewCoord && (
            <g>
              <line
                x1={centerPct(0)}
                y1={centerPct(activePreviewCoord.r)}
                x2={centerPct(size - 1)}
                y2={centerPct(activePreviewCoord.r)}
                stroke="var(--accent-2)"
                strokeWidth={0.55}
                strokeOpacity={0.78}
                strokeDasharray="1.6 1.2"
              />
              <line
                x1={centerPct(activePreviewCoord.c)}
                y1={centerPct(0)}
                x2={centerPct(activePreviewCoord.c)}
                y2={centerPct(size - 1)}
                stroke="var(--accent-2)"
                strokeWidth={0.55}
                strokeOpacity={0.78}
                strokeDasharray="1.6 1.2"
              />
            </g>
          )}

          {/* Inspection axis highlight rails for clicked stone */}
          {inspection &&
            inspection.axes
              .filter((ax) => ax.canComplete && ax.contiguousLen >= 2)
              .map((ax) => {
                const first = ax.contiguousCells[0];
                const last = ax.contiguousCells[ax.contiguousCells.length - 1];
                const isHot = ax.contiguousLen >= 3;
                return (
                  <line
                    key={ax.direction}
                    x1={centerPct(first.c)}
                    y1={centerPct(first.r)}
                    x2={centerPct(last.c)}
                    y2={centerPct(last.r)}
                    stroke={isHot ? '#e0a93b' : '#45bf8a'}
                    strokeWidth={isHot ? 1.9 : 1.35}
                    strokeOpacity={0.55}
                    strokeLinecap="round"
                  />
                );
              })}
        </svg>

        {/* Interactive grid cells */}
        <div
          className="absolute inset-0 grid"
          style={{
            gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))`,
            gridTemplateRows: `repeat(${size}, minmax(0, 1fr))`,
          }}
        >
          {game.board.map((row, r) =>
            row.map((cell, c) => {
              const key = `${r},${c}`;
              const aoe = aoeMap.get(key);
              const isAimed = activePreviewCoord?.r === r && activePreviewCoord?.c === c;
              const isLast = game.lastMove?.coord.r === r && game.lastMove?.coord.c === c;
              const isInspected = inspection?.coord.r === r && inspection?.coord.c === c;
              const isKeySlot = !cell && inspectSlotSet.has(key);

              return (
                <button
                  key={key}
                  type="button"
                  onPointerEnter={(e) => {
                    if (e.pointerType === 'mouse') setHoverCoord({ r, c });
                  }}
                  onClick={(e) => {
                    // Touch/pen interactions are handled cleanly in pointerDown/Move/Up above.
                    // Programmatic clicks (detail === 0) and mouse clicks still work seamlessly!
                    if ((e.nativeEvent as PointerEvent).pointerType === 'touch') return;
                    if (cell !== null) {
                      setArmedCoord(null);
                      onInspectStone(isInspected ? null : { r, c });
                    } else if (canInteract) {
                      setArmedCoord(null);
                      onInspectStone(null);
                      onPlace(r, c);
                    } else {
                      setArmedCoord(null);
                      onInspectStone(null);
                    }
                  }}
                  aria-label={cell ? `检视棋子 ${r + 1}行 ${c + 1}列` : `棋盘 ${r + 1}行 ${c + 1}列`}
                  className="relative flex items-center justify-center p-[6%] focus:outline-none"
                  style={{ cursor: cell !== null || canInteract ? 'pointer' : 'default' }}
                >
                  {/* Inspection key completion slot marker */}
                  {isKeySlot && !isAimed && (
                    <span
                      className="w-[44%] h-[44%] rounded-full pointer-events-none animate-pulse"
                      style={{
                        border: '1.5px dashed var(--accent-2)',
                        background: 'rgba(207,169,86,0.16)',
                      }}
                    />
                  )}

                  {/* Tactical AoE preview overlay */}
                  {aoe && (
                    <span
                      className="absolute inset-[5%] rounded-md pointer-events-none"
                      style={{
                        background:
                          aoe === 'bomb'
                            ? 'rgba(217, 83, 79, 0.24)'
                            : aoe === 'freeze'
                              ? 'rgba(44, 169, 188, 0.3)'
                              : 'rgba(184, 50, 106, 0.32)',
                        border:
                          aoe === 'bomb'
                            ? '1px dashed rgba(217, 83, 79, 0.8)'
                            : aoe === 'freeze'
                              ? '1.25px solid rgba(90, 224, 248, 0.85)'
                              : '1.25px solid rgba(235, 92, 152, 0.85)',
                      }}
                    />
                  )}

                  {/* Ghost stone on hover / touch aim / armed preview */}
                  {!cell && canInteract && isAimed && (
                    <span
                      className="w-[86%] h-[86%] rounded-full pointer-events-none flex items-center justify-center text-[10px] font-serif-title font-bold"
                      style={{
                        opacity: isCrosshairVisible ? 0.82 : 0.48,
                        background: activePlayer === 'black' ? '#1c2422' : '#f9f4e7',
                        border: `2px solid ${isCrosshairVisible ? 'var(--accent-2)' : STONE_DEFS[selectedKind].accentHex}`,
                        boxShadow: isCrosshairVisible ? '0 0 12px rgba(207,169,86,0.65)' : undefined,
                        color: activePlayer === 'black' ? '#fff' : STONE_DEFS[selectedKind].accentHex,
                      }}
                    >
                      {selectedKind !== 'plain' ? STONE_DEFS[selectedKind].glyph : ''}
                    </span>
                  )}

                  {/* Placed stone */}
                  {cell && (
                    <StoneBadge
                      key={cell.id}
                      owner={cell.owner}
                      kind={cell.kind}
                      frozenTurns={cell.frozenTurns}
                      isLastMove={isLast}
                      isInspected={isInspected}
                      sizeClass="w-[92%] h-[92%]"
                      animateIn={isLast}
                    />
                  )}
                </button>
              );
            }),
          )}
        </div>

        {/* Touch Aiming / Armed Confirmation Top HUD (never hidden under user's finger!) */}
        {touchAim !== null ? (
          <div
            className="absolute -top-2 left-1/2 -translate-x-1/2 -translate-y-full z-30 pointer-events-none glass-pill rounded-full px-3 py-1 text-[11px] font-semibold whitespace-nowrap shadow-lg flex items-center gap-1.5"
            style={{
              borderColor: touchAim.outOfBounds ? 'var(--danger)' : 'var(--accent-2)',
              color: touchAim.outOfBounds ? 'var(--danger)' : 'var(--ink)',
            }}
          >
            {touchAim.outOfBounds ? (
              <span>已滑出棋盘 · 松手取消</span>
            ) : touchAim.coord && game.board[touchAim.coord.r][touchAim.coord.c] !== null ? (
              <span style={{ color: 'var(--ink-soft)' }}>已有棋子 · 移至空位落子</span>
            ) : touchAim.coord ? (
              <>
                <span className="font-mono font-bold" style={{ color: 'var(--accent-2)' }}>
                  {formatCoord(touchAim.coord)}
                </span>
                <span>{STONE_DEFS[selectedKind].shortName}</span>
                {previewLabel && (
                  <span className="font-mono font-bold" style={{ color: 'var(--danger)' }}>
                    {previewLabel}
                  </span>
                )}
                <span style={{ color: 'var(--ink-soft)' }}>· 松手落子</span>
              </>
            ) : null}
          </div>
        ) : armedCoord && canInteract ? (
          <div
            className="absolute -top-2 left-1/2 -translate-x-1/2 -translate-y-full z-30 pointer-events-none glass-pill rounded-full px-3 py-1 text-[11px] font-semibold whitespace-nowrap shadow-lg flex items-center gap-1.5"
            style={{ borderColor: 'var(--accent-2)' }}
          >
            <span className="font-mono font-bold" style={{ color: 'var(--accent-2)' }}>
              {formatCoord(armedCoord)}
            </span>
            {previewLabel && (
              <span className="font-mono font-bold" style={{ color: 'var(--danger)' }}>
                {previewLabel}
              </span>
            )}
            <span style={{ color: 'var(--ink-soft)' }}>再点落子 / 长按拖动</span>
          </div>
        ) : hoverCoord && previewLabel && placementPreview ? (
          <div
            className="absolute z-30 pointer-events-none -translate-x-1/2 -translate-y-[128%] glass-pill rounded-full px-2.5 py-0.5 text-[11px] font-mono font-bold whitespace-nowrap shadow-lg"
            style={{
              left: `${centerPct(hoverCoord.c)}%`,
              top: `${Math.max(10, centerPct(hoverCoord.r))}%`,
              borderColor: placementPreview.willFormLines > 0 ? 'var(--accent-2)' : 'var(--hairline)',
              color: placementPreview.willFormLines > 0 ? 'var(--accent-2)' : 'var(--ink)',
            }}
          >
            {previewLabel}
          </div>
        ) : null}

        {/* All 10 Stone VFX + Escalation Ember Particles */}
        <StoneFxOverlay
          boardSize={size}
          activeFx={activeFx}
          escalationLevel={escalationLevel}
        />

        {/* FX Overlay: Multi-layer Sword-Qi Beams, Dissolving Stardust Particles & Shockwave Ring */}
        <AnimatePresence>
          {activeFx?.lines && activeFx.lines.length > 0 && (
            <motion.svg
              key={`lines-${activeFx.id}`}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.28 }}
              className="absolute inset-0 w-full h-full pointer-events-none z-20"
              viewBox="0 0 100 100"
            >
              {/* Expanding impact shockwave rings at trigger point */}
              {activeFx.impactCenter && (
                <>
                  <motion.circle
                    cx={centerPct(activeFx.impactCenter.c)}
                    cy={centerPct(activeFx.impactCenter.r)}
                    fill="none"
                    stroke={activeFx.lines.length >= 2 ? '#f5c24b' : '#4ecaa0'}
                    strokeWidth={activeFx.lines.length >= 2 ? 1.4 : 0.9}
                    initial={{ r: 2, opacity: 0.95 }}
                    animate={{ r: activeFx.lines.length >= 2 ? 32 : 20, opacity: 0 }}
                    transition={{ duration: 0.72, ease: 'easeOut' }}
                  />
                  {activeFx.lines.length >= 2 && (
                    <motion.circle
                      cx={centerPct(activeFx.impactCenter.c)}
                      cy={centerPct(activeFx.impactCenter.r)}
                      fill="none"
                      stroke="#fff6d1"
                      strokeWidth={0.8}
                      initial={{ r: 1, opacity: 0.9 }}
                      animate={{ r: 24, opacity: 0 }}
                      transition={{ duration: 0.55, delay: 0.1, ease: 'easeOut' }}
                    />
                  )}
                </>
              )}

              {/* Three-layer Sword-Qi Line Beams */}
              {activeFx.lines.map((coords, idx) => {
                const first = coords[0];
                const last = coords[coords.length - 1];
                if (!first || !last) return null;
                const outerColor =
                  activeFx.lines!.length >= 3
                    ? '#c26df0'
                    : activeFx.lines!.length === 2
                      ? '#f2ae38'
                      : '#3fc99b';
                return (
                  <g key={idx}>
                    {/* Wide ambient glow */}
                    <motion.line
                      x1={centerPct(first.c)}
                      y1={centerPct(first.r)}
                      x2={centerPct(last.c)}
                      y2={centerPct(last.r)}
                      stroke={outerColor}
                      strokeWidth={activeFx.lines!.length >= 2 ? 5.6 : 4.0}
                      strokeLinecap="round"
                      strokeOpacity={0.28}
                      initial={{ pathLength: 0 }}
                      animate={{ pathLength: 1 }}
                      transition={{ duration: 0.32, delay: idx * 0.08, ease: 'easeOut' }}
                    />
                    {/* Core golden beam */}
                    <motion.line
                      x1={centerPct(first.c)}
                      y1={centerPct(first.r)}
                      x2={centerPct(last.c)}
                      y2={centerPct(last.r)}
                      stroke={activeFx.lines!.length >= 2 ? '#ffd166' : '#6be3ba'}
                      strokeWidth={activeFx.lines!.length >= 2 ? 2.6 : 1.9}
                      strokeLinecap="round"
                      strokeOpacity={0.78}
                      initial={{ pathLength: 0 }}
                      animate={{ pathLength: 1 }}
                      transition={{ duration: 0.28, delay: idx * 0.08, ease: 'easeOut' }}
                    />
                    {/* White-hot inner filament */}
                    <motion.line
                      x1={centerPct(first.c)}
                      y1={centerPct(first.r)}
                      x2={centerPct(last.c)}
                      y2={centerPct(last.r)}
                      stroke="#fffdf0"
                      strokeWidth={0.95}
                      strokeLinecap="round"
                      initial={{ pathLength: 0 }}
                      animate={{ pathLength: 1 }}
                      transition={{ duration: 0.24, delay: idx * 0.08, ease: 'easeOut' }}
                    />
                  </g>
                );
              })}

              {/* Dissolving Stardust Sparks burst from each cleared stone */}
              {activeFx.clearedCoords?.slice(0, 18).map((pt, pIdx) => {
                const bx = centerPct(pt.c);
                const by = centerPct(pt.r);
                const sparkColor = activeFx.lines!.length >= 2 ? '#ffe082' : '#8ef0ce';
                return (
                  <g key={`sp-${pIdx}`}>
                    {[0, 60, 120, 180, 240, 300].map((deg, sIdx) => {
                      const rad = (deg * Math.PI) / 180;
                      const dist = activeFx.lines!.length >= 2 ? 5.5 : 4.0;
                      return (
                        <motion.circle
                          key={sIdx}
                          r={activeFx.lines!.length >= 2 ? 0.72 : 0.56}
                          fill={sparkColor}
                          initial={{ cx: bx, cy: by, opacity: 1 }}
                          animate={{
                            cx: bx + Math.cos(rad) * dist,
                            cy: by + Math.sin(rad) * dist,
                            opacity: 0,
                          }}
                          transition={{
                            duration: 0.62,
                            delay: 0.08 + (pIdx % 5) * 0.03,
                            ease: 'easeOut',
                          }}
                        />
                      );
                    })}
                  </g>
                );
              })}
            </motion.svg>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
}
