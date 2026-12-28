import { STONE_DEFS } from './data/stones.ts';
import { applyAction, evaluateLinesBreakdown, inBounds, opponentOf } from './rules.ts';
import type {
  BoardCell,
  Coord,
  GameState,
  LineBreakdown,
  PlayerId,
  StoneDef,
} from './types.ts';

const AXES: readonly { dir: LineBreakdown['direction']; label: string; dr: number; dc: number }[] = [
  { dir: 'H', label: '横', dr: 0, dc: 1 },
  { dir: 'V', label: '竖', dr: 1, dc: 0 },
  { dir: 'D1', label: '捺', dr: 1, dc: 1 },
  { dir: 'D2', label: '撇', dr: 1, dc: -1 },
];

export interface ProjectedLineOutcome {
  rawDamage: number;
  piercingDamage: number;
  doubleMultiplier: number;
  comboMultiplier: number;
  healAmount: number;
  shieldGained: number;
  keepsAnchor: boolean;
}

export interface AxisInspection {
  direction: LineBreakdown['direction'];
  label: string;
  contiguousCells: Coord[];
  contiguousLen: number;
  openSpace: number;
  needed: number;
  canComplete: boolean;
  keySlots: Coord[];
  projectedSingle: ProjectedLineOutcome | null;
}

export interface StoneInspection {
  coord: Coord;
  cell: BoardCell;
  def: StoneDef;
  axes: AxisInspection[];
  /** Number of axes that are alive (can reach 5) and already have >= 2 contiguous stones */
  activeAxisCount: number;
  /** Number of axes that can still possibly complete a 5-line */
  openAxisCount: number;
  /** Best single-axis projected outcome among open axes */
  bestSingle: ProjectedLineOutcome | null;
  /** Projected combo outcome if all active (>=2) axes complete together */
  projectedMulti: {
    axisCount: number;
    outcome: ProjectedLineOutcome;
  } | null;
}

export interface HoverPlacementPreview {
  coord: Coord;
  willFormLines: number;
  rawDamage: number;
  hpLost: number;
  comboMultiplier: number;
  healAmount: number;
  shieldGained: number;
  bombEnemyCount: number;
  bombSelfCount: number;
  freezeCount: number;
  corruptCount: number;
}

function buildVirtualLineCoords(
  board: (BoardCell | null)[][],
  owner: PlayerId,
  contiguous: readonly Coord[],
  dr: number,
  dc: number,
): Coord[] {
  const size = board.length;
  const result = [...contiguous];
  if (result.length >= 5) return result;

  // Expand forward/backward into empty/own cells until length reaches 5
  let head = result[0];
  let tail = result[result.length - 1];
  let guard = 0;

  while (result.length < 5 && guard < 12) {
    guard++;
    const nextTail = { r: tail.r + dr, c: tail.c + dc };
    if (inBounds(size, nextTail.r, nextTail.c)) {
      const c = board[nextTail.r][nextTail.c];
      if (!c || (c.owner === owner && c.frozenTurns === 0)) {
        result.push(nextTail);
        tail = nextTail;
        if (result.length >= 5) break;
      }
    }
    const prevHead = { r: head.r - dr, c: head.c - dc };
    if (inBounds(size, prevHead.r, prevHead.c)) {
      const c = board[prevHead.r][prevHead.c];
      if (!c || (c.owner === owner && c.frozenTurns === 0)) {
        result.unshift(prevHead);
        head = prevHead;
      }
    }
  }
  return result;
}

function simulateVirtualLines(
  state: GameState,
  owner: PlayerId,
  virtualLines: { direction: LineBreakdown['direction']; cells: Coord[] }[],
): ProjectedLineOutcome {
  const virtualBoard = state.board.map((row) => row.map((c) => (c ? { ...c } : null)));
  let keepsAnchor = false;

  for (const line of virtualLines) {
    for (const pt of line.cells) {
      const existing = virtualBoard[pt.r][pt.c];
      if (existing && existing.owner === owner) {
        existing.frozenTurns = 0; // show potential once unfrozen
        if (existing.kind === 'anchor') keepsAnchor = true;
      } else if (!existing) {
        virtualBoard[pt.r][pt.c] = {
          id: -1,
          owner,
          kind: 'plain',
          frozenTurns: 0,
          placedTurn: state.turn,
        };
      }
    }
  }

  const attacker = state.players[owner];
  const defender = state.players[opponentOf(owner)];
  const bd = evaluateLinesBreakdown(
    virtualBoard,
    attacker,
    defender,
    virtualLines,
    false,
    state.turn,
  );
  const maxDouble = Math.max(1, ...bd.lines.map((l) => l.doubleMultiplier));

  return {
    rawDamage: bd.rawTotal,
    piercingDamage: bd.piercingDamage,
    doubleMultiplier: maxDouble,
    comboMultiplier: bd.comboMultiplier,
    healAmount: bd.healAmount,
    shieldGained: bd.shieldGained,
    keepsAnchor,
  };
}

/**
 * Inspect an existing stone on the board: returns its ability info,
 * current contiguous chains in all 4 directions, open completion slots,
 * and exact projected single-line / multi-line combo outcomes.
 */
export function inspectBoardStone(state: GameState, r: number, c: number): StoneInspection | null {
  const size = state.config.boardSize;
  if (!inBounds(size, r, c)) return null;
  const cell = state.board[r][c];
  if (!cell) return null;

  const owner = cell.owner;
  const axes: AxisInspection[] = [];
  const activeVirtualLines: { direction: LineBreakdown['direction']; cells: Coord[] }[] = [];

  for (const ax of AXES) {
    // 1. Contiguous chain passing through (r, c)
    const before: Coord[] = [];
    const after: Coord[] = [];

    if (cell.frozenTurns === 0) {
      let nr = r - ax.dr;
      let nc = c - ax.dc;
      while (inBounds(size, nr, nc)) {
        const cur = state.board[nr][nc];
        if (!cur || cur.owner !== owner || cur.frozenTurns > 0) break;
        before.unshift({ r: nr, c: nc });
        nr -= ax.dr;
        nc -= ax.dc;
      }

      nr = r + ax.dr;
      nc = c + ax.dc;
      while (inBounds(size, nr, nc)) {
        const cur = state.board[nr][nc];
        if (!cur || cur.owner !== owner || cur.frozenTurns > 0) break;
        after.push({ r: nr, c: nc });
        nr += ax.dr;
        nc += ax.dc;
      }
    }

    const contiguousCells: Coord[] = [...before, { r, c }, ...after];
    const contiguousLen = contiguousCells.length;

    // 2. Maximum unobstructed span around (r, c) where owner could still build 5-in-a-row
    let spanNeg = 0;
    for (let step = 1; step <= 4; step++) {
      const nr = r - ax.dr * step;
      const nc = c - ax.dc * step;
      if (!inBounds(size, nr, nc)) break;
      const cur = state.board[nr][nc];
      if (cur && cur.owner !== owner) break;
      spanNeg++;
    }
    let spanPos = 0;
    for (let step = 1; step <= 4; step++) {
      const nr = r + ax.dr * step;
      const nc = c + ax.dc * step;
      if (!inBounds(size, nr, nc)) break;
      const cur = state.board[nr][nc];
      if (cur && cur.owner !== owner) break;
      spanPos++;
    }
    const openSpace = 1 + spanNeg + spanPos;
    const canComplete = openSpace >= 5;
    const needed = Math.max(0, 5 - contiguousLen);

    // 3. Immediate empty extension slots on both ends of the contiguous chain
    const keySlots: Coord[] = [];
    if (canComplete) {
      const head = contiguousCells[0];
      const tail = contiguousCells[contiguousCells.length - 1];
      const hPrev = { r: head.r - ax.dr, c: head.c - ax.dc };
      const tNext = { r: tail.r + ax.dr, c: tail.c + ax.dc };
      if (inBounds(size, hPrev.r, hPrev.c) && state.board[hPrev.r][hPrev.c] === null) {
        keySlots.push(hPrev);
      }
      if (inBounds(size, tNext.r, tNext.c) && state.board[tNext.r][tNext.c] === null) {
        keySlots.push(tNext);
      }
    }

    // 4. Projected outcome if this axis reaches 5
    let projectedSingle: ProjectedLineOutcome | null = null;
    if (canComplete) {
      const virtualCells = buildVirtualLineCoords(state.board, owner, contiguousCells, ax.dr, ax.dc);
      if (virtualCells.length >= 5) {
        projectedSingle = simulateVirtualLines(state, owner, [{ direction: ax.dir, cells: virtualCells }]);
        if (contiguousLen >= 2) {
          activeVirtualLines.push({ direction: ax.dir, cells: virtualCells });
        }
      }
    }

    axes.push({
      direction: ax.dir,
      label: ax.label,
      contiguousCells,
      contiguousLen,
      openSpace,
      needed,
      canComplete,
      keySlots,
      projectedSingle,
    });
  }

  const openAxes = axes.filter((a) => a.canComplete);
  const activeAxes = openAxes.filter((a) => a.contiguousLen >= 2);

  let bestSingle: ProjectedLineOutcome | null = null;
  for (const ax of openAxes) {
    if (!ax.projectedSingle) continue;
    if (!bestSingle || ax.projectedSingle.rawDamage > bestSingle.rawDamage) {
      bestSingle = ax.projectedSingle;
    }
  }

  let projectedMulti: StoneInspection['projectedMulti'] = null;
  if (activeVirtualLines.length >= 2) {
    projectedMulti = {
      axisCount: activeVirtualLines.length,
      outcome: simulateVirtualLines(state, owner, activeVirtualLines),
    };
  }

  return {
    coord: { r, c },
    cell,
    def: STONE_DEFS[cell.kind],
    axes,
    activeAxisCount: activeAxes.length,
    openAxisCount: openAxes.length,
    bestSingle,
    projectedMulti,
  };
}

/**
 * Exact non-mutating preview of placing `handIndex` at empty cell `(r, c)`.
 */
export function previewPlacementOutcome(
  state: GameState,
  player: PlayerId,
  handIndex: number,
  r: number,
  c: number,
): HoverPlacementPreview | null {
  if (state.winner !== null || state.pendingDrafts.length > 0) return null;
  if (state.activePlayer !== player) return null;
  if (!inBounds(state.config.boardSize, r, c) || state.board[r][c] !== null) return null;

  const res = applyAction(state, { type: 'place', player, handIndex, r, c });
  if (res.error) return null;

  const out: HoverPlacementPreview = {
    coord: { r, c },
    willFormLines: 0,
    rawDamage: 0,
    hpLost: 0,
    comboMultiplier: 1,
    healAmount: 0,
    shieldGained: 0,
    bombEnemyCount: 0,
    bombSelfCount: 0,
    freezeCount: 0,
    corruptCount: 0,
  };

  for (const ev of res.events) {
    if (ev.type === 'lines_resolved') {
      out.willFormLines = ev.breakdown.lineCount;
      out.rawDamage = ev.breakdown.rawTotal;
      out.hpLost = ev.breakdown.hpLost;
      out.comboMultiplier = ev.breakdown.comboMultiplier;
      out.healAmount = ev.breakdown.healAmount;
      out.shieldGained = ev.breakdown.shieldGained;
    } else if (ev.type === 'bomb') {
      for (const d of [...ev.destroyed, ...ev.crackedAnchors]) {
        const orig = state.board[d.r][d.c];
        if (orig) {
          if (orig.owner === player) out.bombSelfCount++;
          else out.bombEnemyCount++;
        }
      }
    } else if (ev.type === 'freeze') {
      out.freezeCount = ev.targets.length;
    } else if (ev.type === 'corrupt') {
      out.corruptCount = 1;
    }
  }

  return out;
}
