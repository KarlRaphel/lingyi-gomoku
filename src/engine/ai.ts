import { applyAction, detectFormedLines, inBounds, opponentOf } from './rules.ts';
import type {
  AIDifficulty,
  BoardCell,
  Coord,
  GameAction,
  GameState,
  PlayerId,
  RelicId,
  StoneKind,
} from './types.ts';

const DIRS: readonly [number, number][] = [
  [0, 1],
  [1, 0],
  [1, 1],
  [1, -1],
];

const RELIC_PRIORITY: Record<RelicId, number> = {
  qimen_slot: 95,
  combo_array: 92,
  musou_seal: 90,
  longevity: 88,
  stone_seed: 85,
  heart_piercer: 84,
  bloodlust: 82,
  aegis_vow: 80,
  last_stand: 78,
  aftershock: 76,
  frost_nova: 74,
  quick_mind: 72,
};

export function pickRelicForAI(state: GameState, playerId: PlayerId): RelicId {
  const draft = state.pendingDrafts[0];
  if (!draft || draft.player !== playerId) {
    throw new Error('No pending draft for AI');
  }
  const me = state.players[playerId];
  const enemy = state.players[opponentOf(playerId)];

  let best = draft.choices[0];
  let bestScore = -Infinity;

  for (const r of draft.choices) {
    let score = RELIC_PRIORITY[r] ?? 70;
    if (r === 'longevity' && me.hp <= 16) score += 25;
    if (r === 'last_stand' && me.hp <= 15) score += 30;
    if (r === 'aegis_vow' && me.hp <= 18) score += 16;
    if (r === 'heart_piercer' && enemy.shield >= 6) score += 24;
    if (r === 'bloodlust' && me.hp <= 20) score += 15;
    if (score > bestScore) {
      bestScore = score;
      best = r;
    }
  }
  return best;
}

/** Collect empty candidate cells within Chebyshev radius 2 of existing stones. */
function getCandidateCells(board: (BoardCell | null)[][]): Coord[] {
  const size = board.length;
  const mark = new Uint8Array(size * size);
  let hasStone = false;

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (!board[r][c]) continue;
      hasStone = true;
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const nr = r + dr;
          const nc = c + dc;
          if (inBounds(size, nr, nc) && !board[nr][nc]) {
            mark[nr * size + nc] = 1;
          }
        }
      }
    }
  }

  if (!hasStone) {
    const mid = Math.floor(size / 2);
    return [{ r: mid, c: mid }];
  }

  const out: Coord[] = [];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (mark[r * size + c]) out.push({ r, c });
    }
  }
  return out;
}

/** Score the line pattern created if `owner` places a stone at (r, c). */
function evaluatePointPattern(
  board: (BoardCell | null)[][],
  owner: PlayerId,
  r: number,
  c: number,
): { score: number; completesLine: number; openThrees: number; fours: number; hasDoubleNearby: boolean } {
  const size = board.length;
  let score = 0;
  let completesLine = 0;
  let openThrees = 0;
  let fours = 0;
  let hasDoubleNearby = false;

  for (const [dr, dc] of DIRS) {
    let count = 1;
    let openEnds = 0;
    let doubleOnLine = 0;

    for (const sign of [-1, 1] as const) {
      let nr = r + dr * sign;
      let nc = c + dc * sign;
      while (inBounds(size, nr, nc)) {
        const cell = board[nr][nc];
        if (!cell || cell.owner !== owner || cell.frozenTurns > 0) break;
        count++;
        if (cell.kind === 'double') doubleOnLine++;
        nr += dr * sign;
        nc += dc * sign;
      }
      if (inBounds(size, nr, nc) && board[nr][nc] === null) {
        openEnds++;
      }
    }

    if (doubleOnLine > 0) hasDoubleNearby = true;
    const mult = doubleOnLine > 0 ? 1.65 : 1.0;

    if (count >= 5) {
      completesLine++;
      score += 4000 * mult;
    } else if (count === 4) {
      fours++;
      score += (openEnds === 2 ? 1600 : openEnds === 1 ? 520 : 40) * mult;
    } else if (count === 3) {
      if (openEnds === 2) {
        openThrees++;
        score += 420 * mult;
      } else if (openEnds === 1) {
        score += 110 * mult;
      }
    } else if (count === 2) {
      if (openEnds === 2) score += 75 * mult;
      else if (openEnds === 1) score += 18 * mult;
    }
  }

  if (completesLine >= 2) score += 4500 * completesLine;
  if (fours >= 2) score += 1200;
  if (fours >= 1 && openThrees >= 1) score += 900;
  if (openThrees >= 2) score += 720;

  return { score, completesLine, openThrees, fours, hasDoubleNearby };
}

/** Measure overall board threat for `owner` (used in 2-ply lookahead). */
function maxBoardThreat(board: (BoardCell | null)[][], owner: PlayerId): number {
  const candidates = getCandidateCells(board);
  let best = 0;
  for (const pt of candidates) {
    const p = evaluatePointPattern(board, owner, pt.r, pt.c);
    if (p.score > best) best = p.score;
  }
  return best;
}

function scoreStonePlacement(
  state: GameState,
  playerId: PlayerId,
  handIndex: number,
  coord: Coord,
  difficulty: AIDifficulty,
): number {
  const me = state.players[playerId];
  const enemyId = opponentOf(playerId);
  const enemy = state.players[enemyId];
  const kind: StoneKind = me.hand[handIndex];
  const size = state.config.boardSize;
  const mid = (size - 1) / 2;

  const myPat = evaluatePointPattern(state.board, playerId, coord.r, coord.c);
  const enemyPat = evaluatePointPattern(state.board, enemyId, coord.r, coord.c);

  // Center proximity tie-breaker; slightly more offensive as turn escalates
  const centerBonus = Math.max(0, 20 - (Math.abs(coord.r - mid) + Math.abs(coord.c - mid)) * 2.5);
  const offenseMult = state.turn >= 32 ? 1.18 : 1.05;
  const defenseMult = difficulty === 'easy' ? 0.65 : state.turn >= 32 ? 0.88 : 0.96;

  let score = centerBonus + myPat.score * offenseMult + enemyPat.score * defenseMult;

  // Stone-specific tactical heuristics
  if (kind === 'bomb') {
    let enemyHit = 0;
    let enemySpecialHit = 0;
    let myHit = 0;
    let mySpecialHit = 0;
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        const nr = coord.r + dr;
        const nc = coord.c + dc;
        if (!inBounds(size, nr, nc)) continue;
        const cell = state.board[nr][nc];
        if (!cell) continue;
        if (cell.owner === enemyId) {
          enemyHit++;
          if (cell.kind === 'double' || cell.kind === 'heal' || cell.kind === 'pierce') {
            enemySpecialHit++;
          }
        } else {
          myHit++;
          if (cell.kind === 'double' || cell.kind === 'anchor') mySpecialHit++;
        }
      }
    }
    score += enemyHit * 260 + enemySpecialHit * 240 - myHit * 320 - mySpecialHit * 260;
    // Bomb is great for breaking enemy 4-in-a-row threats even when not blocking exact end
    if (enemyPat.fours > 0 || enemyPat.completesLine > 0) score += 700;
    if (enemyHit === 0) score -= 240; // don't waste bomb on empty space
  } else if (kind === 'double') {
    if (myPat.completesLine > 0) score += 2600;
    else if (myPat.fours > 0) score += 750;
    else if (myPat.openThrees > 0) score += 420;
    else if (myPat.score < 80) score -= 180; // save double for offensive lines
  } else if (kind === 'heal') {
    const missingHp = me.maxHp - me.hp;
    if (myPat.completesLine > 0) score += 600 + missingHp * 55;
    else if (missingHp >= 8 && (myPat.fours > 0 || myPat.openThrees > 0)) score += 220;
    else if (missingHp === 0) score -= 60;
  } else if (kind === 'shield') {
    const shieldNeed = me.hp <= Math.max(16, me.maxHp * 0.45) ? 2.2 : 1.0;
    score += 110 * shieldNeed;
    if (myPat.completesLine > 0) score += 450 * shieldNeed;
  } else if (kind === 'pierce') {
    const pierceVal = enemy.shield > 0 ? 1.8 : 0.9;
    if (myPat.completesLine > 0) score += (550 + enemy.shield * 70) * pierceVal;
    else if (myPat.fours > 0 || myPat.openThrees > 0) score += 200 * pierceVal;
  } else if (kind === 'freeze') {
    let adjEnemies = 0;
    let adjDoubles = 0;
    const rad = me.relics.includes('frost_nova') ? 1 : 0;
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        if (rad === 0 && Math.abs(dr) + Math.abs(dc) !== 1) continue;
        const nr = coord.r + dr;
        const nc = coord.c + dc;
        if (!inBounds(size, nr, nc)) continue;
        const cell = state.board[nr][nc];
        if (cell && cell.owner === enemyId && cell.frozenTurns === 0) {
          adjEnemies++;
          if (cell.kind === 'double') adjDoubles++;
        }
      }
    }
    score += adjEnemies * 260 + adjDoubles * 220;
    if (adjEnemies === 0) score -= 180;
  } else if (kind === 'corrupt') {
    let corruptable = 0;
    for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      const nr = coord.r + dr;
      const nc = coord.c + dc;
      if (!inBounds(size, nr, nc)) continue;
      const cell = state.board[nr][nc];
      if (cell && cell.owner === enemyId && cell.kind !== 'anchor') {
        corruptable++;
        if (cell.kind === 'double' || cell.kind === 'pierce') score += 260;
      }
    }
    score += corruptable > 0 ? 480 : -220;
  } else if (kind === 'anchor') {
    if (myPat.completesLine > 0 || myPat.openThrees > 0 || myPat.fours > 0) score += 280;
    score += centerBonus * 1.5;
  } else if (kind === 'swift') {
    if (!state.swiftUsedThisTurn) score += 320;
  } else if (kind === 'plain') {
    // Plain stone is ideal for pure defensive blocking so special stones aren't wasted!
    if (enemyPat.completesLine > 0 && myPat.completesLine === 0) score += 220;
  }

  return score;
}

/** Choose the best action for AI player given current GameState. */
export function chooseAIAction(
  state: GameState,
  playerId: PlayerId,
  difficulty: AIDifficulty,
): GameAction {
  if (state.pendingDrafts.length > 0 && state.pendingDrafts[0].player === playerId) {
    return { type: 'choose_relic', player: playerId, relic: pickRelicForAI(state, playerId) };
  }

  const me = state.players[playerId];
  const enemyId = opponentOf(playerId);

  // Consider tactical reroll on normal/master when hand is all plain and we are behind or have full charges
  if (
    difficulty !== 'easy' &&
    me.rerollCharges > 0 &&
    !state.swiftBonusActive &&
    me.hand.every((k) => k === 'plain') &&
    (me.rerollCharges >= 2 || me.hp <= Math.max(18, me.maxHp * 0.55))
  ) {
    // Only reroll if we don't have an immediate line completion
    const candidates = getCandidateCells(state.board);
    const hasImmediateLine = candidates.some((pt) => {
      const testBoard = state.board.map((row) => row.slice());
      testBoard[pt.r][pt.c] = { id: 0, owner: playerId, kind: 'plain', frozenTurns: 0, placedTurn: state.turn };
      return detectFormedLines(testBoard, playerId, [pt]).length > 0;
    });
    if (!hasImmediateLine) {
      return { type: 'reroll', player: playerId };
    }
  }

  const candidates = getCandidateCells(state.board);
  const scored: { handIndex: number; coord: Coord; score: number }[] = [];

  // Deduplicate identical stone kinds in hand so we don't evaluate twice
  const seenKinds = new Set<StoneKind>();
  const uniqueSlots: number[] = [];
  for (let i = 0; i < me.hand.length; i++) {
    if (!seenKinds.has(me.hand[i])) {
      seenKinds.add(me.hand[i]);
      uniqueSlots.push(i);
    }
  }

  for (const handIndex of uniqueSlots) {
    for (const coord of candidates) {
      const s = scoreStonePlacement(state, playerId, handIndex, coord, difficulty);
      scored.push({ handIndex, coord, score: s });
    }
  }

  scored.sort((a, b) => b.score - a.score);

  if (scored.length === 0) {
    return { type: 'place', player: playerId, handIndex: 0, r: 0, c: 0 };
  }

  // Easy: pick among top 7 with deterministic-ish variety based on turn & rngState
  if (difficulty === 'easy') {
    const topK = scored.slice(0, Math.min(7, scored.length));
    // Still always take lethal/line completion if top score is massive
    if (topK[0].score >= 3500) {
      return { type: 'place', player: playerId, handIndex: topK[0].handIndex, r: topK[0].coord.r, c: topK[0].coord.c };
    }
    const idx = (state.rngState + state.turn) % topK.length;
    const pick = topK[idx];
    return { type: 'place', player: playerId, handIndex: pick.handIndex, r: pick.coord.r, c: pick.coord.c };
  }

  // Normal & Master: exact simulation on top-N candidates (Master inspects deeper & checks enemy counter-threat)
  const inspectCount = difficulty === 'master' ? Math.min(10, scored.length) : Math.min(5, scored.length);
  let bestAction: GameAction = {
    type: 'place',
    player: playerId,
    handIndex: scored[0].handIndex,
    r: scored[0].coord.r,
    c: scored[0].coord.c,
  };
  let bestTotal = -Infinity;

  for (let i = 0; i < inspectCount; i++) {
    const cand = scored[i];
    const action: GameAction = {
      type: 'place',
      player: playerId,
      handIndex: cand.handIndex,
      r: cand.coord.r,
      c: cand.coord.c,
    };
    const sim = applyAction(state, action);
    if (sim.error) continue;

    if (sim.state.winner === playerId) {
      return action; // Instant kill shot!
    }

    let total = cand.score;
    const enemyHpDelta = state.players[enemyId].hp - sim.state.players[enemyId].hp;
    const myHpDelta = sim.state.players[playerId].hp - state.players[playerId].hp;
    const myShieldDelta = sim.state.players[playerId].shield - state.players[playerId].shield;

    total += enemyHpDelta * 260 + myHpDelta * 140 + myShieldDelta * 45;

    // Master 2-ply lookahead: penalize moves that leave opponent with an unstoppable threat
    if (difficulty === 'master' && sim.state.activePlayer === enemyId) {
      const enemyCounter = maxBoardThreat(sim.state.board, enemyId);
      total -= enemyCounter * 0.72;
    }

    if (total > bestTotal) {
      bestTotal = total;
      bestAction = action;
    }
  }

  return bestAction;
}
