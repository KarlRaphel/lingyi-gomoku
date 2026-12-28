import { drawRelicChoices, RELIC_DEFS } from './data/relics.ts';
import { drawWeightedStone, STONE_DEFS } from './data/stones.ts';
import { SeededRng } from './rng.ts';
import type {
  BoardCell,
  Coord,
  DamageBreakdown,
  GameAction,
  GameConfig,
  GameEvent,
  GameState,
  LineBreakdown,
  PlayerId,
  PlayerState,
  StepResult,
  StoneKind,
} from './types.ts';

export const BASE_FIVE_DAMAGE = 6;
export const OVERLINE_STEP_DAMAGE = 2;
export const DEFAULT_COMBO_BASE = 1.5;
export const RELIC_COMBO_BASE = 1.8;
export const DEFAULT_MAX_SHIELD = 18;
export const DEFAULT_REROLL_COOLDOWN = 4;
export const MAX_RELICS = 3;
export const ESCALATION_START_TURN = 40;
export const ESCALATION_STEP_TURNS = 10;

/** Late-game sudden escalation: adds +2 base line damage every 10 turns from turn 40. */
export function getEscalationBonus(turn: number): number {
  if (turn < ESCALATION_START_TURN) return 0;
  return (Math.floor((turn - ESCALATION_START_TURN) / ESCALATION_STEP_TURNS) + 1) * 2;
}

const DIRS: readonly { name: LineBreakdown['direction']; dr: number; dc: number }[] = [
  { name: 'H', dr: 0, dc: 1 },
  { name: 'V', dr: 1, dc: 0 },
  { name: 'D1', dr: 1, dc: 1 },
  { name: 'D2', dr: 1, dc: -1 },
];

const ORTHO_DELTAS: readonly Coord[] = [
  { r: -1, c: 0 },
  { r: 1, c: 0 },
  { r: 0, c: -1 },
  { r: 0, c: 1 },
];

export function opponentOf(p: PlayerId): PlayerId {
  return p === 'black' ? 'white' : 'black';
}

export function inBounds(size: number, r: number, c: number): boolean {
  return r >= 0 && r < size && c >= 0 && c < size;
}

export function getHandCap(player: PlayerState): number {
  return player.relics.includes('qimen_slot') ? 3 : 2;
}

export function getRerollCooldownMax(player: PlayerState): number {
  return player.relics.includes('quick_mind') ? 2 : DEFAULT_REROLL_COOLDOWN;
}

function cloneState(state: GameState): GameState {
  return {
    ...state,
    config: { ...state.config },
    board: state.board.map((row) => row.map((cell) => (cell ? { ...cell } : null))),
    players: {
      black: {
        ...state.players.black,
        hand: [...state.players.black.hand],
        relics: [...state.players.black.relics],
        relicThresholdsHit: [...state.players.black.relicThresholdsHit],
        stats: { ...state.players.black.stats },
      },
      white: {
        ...state.players.white,
        hand: [...state.players.white.hand],
        relics: [...state.players.white.relics],
        relicThresholdsHit: [...state.players.white.relicThresholdsHit],
        stats: { ...state.players.white.stats },
      },
    },
    pendingDrafts: state.pendingDrafts.map((d) => ({ ...d, choices: [...d.choices] })),
    lastMove: state.lastMove ? { ...state.lastMove, coord: { ...state.lastMove.coord } } : null,
    lastBreakdown: state.lastBreakdown,
    log: [...state.log],
  };
}

function makeEmptyPlayer(id: PlayerId, name: string, startingHp: number): PlayerState {
  const isSecond = id === 'white';
  return {
    id,
    name,
    hp: startingHp,
    maxHp: startingHp,
    shield: isSecond ? 4 : 0, // Second-player compensation shield
    maxShield: DEFAULT_MAX_SHIELD,
    aura: 0,
    hand: [],
    nextStone: 'plain',
    rerollCharges: isSecond ? 1 : 0, // Second-player starts with 1 ready reroll
    rerollCooldown: isSecond ? DEFAULT_REROLL_COOLDOWN : 2,
    relics: [],
    relicThresholdsHit: [],
    milestoneRelicClaimed: false,
    bonusLineDamage: 0,
    damageMultiplier: 1,
    startShieldBonus: 0,
    stats: {
      linesFormed: 0,
      maxMultiLine: 0,
      maxSingleHit: 0,
      damageDealt: 0,
      healingDone: 0,
      stonesCleared: 0,
    },
  };
}

export function createInitialState(config: GameConfig): GameState {
  const rng = new SeededRng(config.seed);
  const board: (BoardCell | null)[][] = Array.from({ length: config.boardSize }, () =>
    Array.from({ length: config.boardSize }, () => null),
  );

  const black = makeEmptyPlayer('black', config.blackName ?? '黑曜棋手', config.startingHp);
  const whiteHp = config.enemyStartingHp ?? config.startingHp;
  const white = makeEmptyPlayer('white', config.whiteName ?? '白玉棋手', whiteHp);
  if (config.enemyStartingShield !== undefined) {
    white.shield = config.enemyStartingShield;
    white.maxShield = Math.max(white.maxShield, config.enemyStartingShield + 8);
  }
  if (config.enemyBonusLineDamage !== undefined && config.enemyBonusLineDamage > 0) {
    white.bonusLineDamage = config.enemyBonusLineDamage;
  }
  if (config.enemyInitialRelics?.length) {
    white.relics = [...config.enemyInitialRelics];
    if (white.relics.includes('aegis_vow')) white.maxShield += 8;
  }

  // Deal initial stones + 1 preview stone to each player.
  const blackCap = getHandCap(black);
  for (let i = 0; i < blackCap; i++) {
    black.hand.push(drawWeightedStone(rng, black, 1, true));
  }
  black.nextStone = drawWeightedStone(rng, black, 1, true);

  const whiteCap = getHandCap(white);
  for (let i = 0; i < whiteCap; i++) {
    white.hand.push(drawWeightedStone(rng, white, 1, false));
  }
  white.nextStone = drawWeightedStone(rng, white, 1, false);

  const stagePrefix = config.endlessStage
    ? config.endlessStage > 8
      ? `无尽劫${config.endlessStage - 8} · `
      : `无尽第 ${config.endlessStage} 关 · `
    : '';

  return {
    schemaVersion: 1,
    config: { ...config },
    rngState: rng.getState(),
    nextStoneId: 1,
    turn: 1,
    activePlayer: 'black',
    swiftBonusActive: false,
    swiftUsedThisTurn: false,
    board,
    players: { black, white },
    pendingDrafts: [],
    lastMove: null,
    lastBreakdown: null,
    winner: null,
    log: [
      `${stagePrefix}对局开始（${config.boardSize}路）。${white.name}起始 ${white.hp} HP${white.shield > 0 ? ` / ${white.shield} 盾` : ''}${white.bonusLineDamage > 0 ? ` / 剑意+${white.bonusLineDamage}` : ''}。`,
    ],
  };
}

function pushLog(state: GameState, line: string): void {
  state.log.push(line);
  if (state.log.length > 80) {
    state.log.splice(0, state.log.length - 80);
  }
}

function addShield(player: PlayerState, amount: number): number {
  if (amount <= 0) return 0;
  const before = player.shield;
  player.shield = Math.min(player.maxShield, player.shield + amount);
  return player.shield - before;
}

function healPlayer(player: PlayerState, rawAmount: number, allowOverflowShield: boolean): { healed: number; overflowShield: number } {
  if (rawAmount <= 0) return { healed: 0, overflowShield: 0 };
  const bonus = player.relics.includes('longevity') ? 2 : 0;
  const total = rawAmount + bonus;
  const missing = Math.max(0, player.maxHp - player.hp);
  const healed = Math.min(missing, total);
  player.hp += healed;
  player.stats.healingDone += healed;

  let overflowShield = 0;
  if (allowOverflowShield && total > missing) {
    const overflow = Math.min(4, Math.floor((total - missing) * 0.5));
    overflowShield = addShield(player, overflow);
  }
  return { healed, overflowShield };
}

function applyDamageToPlayer(
  defender: PlayerState,
  piercingDmg: number,
  normalDmg: number,
): { shieldBlocked: number; hpLost: number } {
  const blocked = Math.min(defender.shield, Math.max(0, normalDmg));
  defender.shield -= blocked;
  const remainingNormal = Math.max(0, normalDmg - blocked);
  const totalHpLoss = Math.max(0, piercingDmg) + remainingNormal;
  const beforeHp = defender.hp;
  defender.hp = Math.max(0, defender.hp - totalHpLoss);
  return { shieldBlocked: blocked, hpLost: beforeHp - defender.hp };
}

function maybeQueueLowHpRelicDraft(
  state: GameState,
  playerId: PlayerId,
  rng: SeededRng,
  events: GameEvent[],
): void {
  if (!state.config.enableRelics || state.winner !== null) return;
  const isEndless = state.config.endlessStage !== undefined;
  // In Endless mode, bosses already spawn with stage-scaled initial relics; only the human player
  // gets a clutch desperation draft at 40% HP so relics aren't flooded every stage.
  if (isEndless && playerId === 'white') return;

  const player = state.players[playerId];
  if (player.hp <= 0) return;

  const cap = state.config.maxRelics ?? MAX_RELICS;
  const alreadyQueued = state.pendingDrafts.filter((d) => d.player === playerId).length;
  if (player.relics.length + alreadyQueued >= cap) return;

  const t1 = Math.round(player.maxHp * 0.73); // 22 for 30 HP
  const t2 = Math.round(player.maxHp * 0.4);  // 12 for 30 HP
  const thresholds = isEndless ? [t2] : [t1, t2];

  for (const th of thresholds) {
    if (player.hp <= th && !player.relicThresholdsHit.includes(th)) {
      player.relicThresholdsHit.push(th);
      if (player.relics.length + state.pendingDrafts.filter((d) => d.player === playerId).length >= cap) {
        break;
      }
      const choices = drawRelicChoices(rng, player.relics, 3);
      if (choices.length > 0) {
        const draft = {
          player: playerId,
          reason: 'low_hp' as const,
          triggerDetail: `${player.name}生命首次跌破 ${th} HP 触发`,
          choices,
        };
        state.pendingDrafts.push(draft);
        events.push({ type: 'relic_draft_ready', draft });
      }
    }
  }
}

function maybeQueueMilestoneDraft(
  state: GameState,
  playerId: PlayerId,
  rng: SeededRng,
  events: GameEvent[],
): void {
  if (!state.config.enableRelics || state.winner !== null) return;
  // Endless mode grants post-stage rewards instead of free Turn-10 handouts every stage.
  if (state.config.endlessStage !== undefined) return;
  if (state.turn < 10) return;
  const player = state.players[playerId];
  if (player.milestoneRelicClaimed) return;
  const cap = state.config.maxRelics ?? MAX_RELICS;
  const alreadyQueued = state.pendingDrafts.filter((d) => d.player === playerId).length;
  if (player.relics.length + alreadyQueued >= cap) {
    player.milestoneRelicClaimed = true;
    return;
  }
  player.milestoneRelicClaimed = true;
  const choices = drawRelicChoices(rng, player.relics, 3);
  if (choices.length > 0) {
    const draft = {
      player: playerId,
      reason: 'milestone' as const,
      triggerDetail: `对局达第 10 手里程碑触发`,
      choices,
    };
    state.pendingDrafts.push(draft);
    events.push({ type: 'relic_draft_ready', draft });
  }
}

/**
 * Finds all distinct contiguous lines (length >= 5) of unfrozen stones owned by `owner`
 * that pass through at least one coordinate in `origins`.
 */
export function detectFormedLines(
  board: (BoardCell | null)[][],
  owner: PlayerId,
  origins: readonly Coord[],
): { direction: LineBreakdown['direction']; cells: Coord[] }[] {
  const size = board.length;
  const seenKeys = new Set<string>();
  const found: { direction: LineBreakdown['direction']; cells: Coord[] }[] = [];

  for (const origin of origins) {
    const originCell = board[origin.r]?.[origin.c];
    if (!originCell || originCell.owner !== owner || originCell.frozenTurns > 0) continue;

    for (const dir of DIRS) {
      let r0 = origin.r;
      let c0 = origin.c;
      while (inBounds(size, r0 - dir.dr, c0 - dir.dc)) {
        const prev = board[r0 - dir.dr][c0 - dir.dc];
        if (!prev || prev.owner !== owner || prev.frozenTurns > 0) break;
        r0 -= dir.dr;
        c0 -= dir.dc;
      }

      const cells: Coord[] = [];
      let r = r0;
      let c = c0;
      while (inBounds(size, r, c)) {
        const cur = board[r][c];
        if (!cur || cur.owner !== owner || cur.frozenTurns > 0) break;
        cells.push({ r, c });
        r += dir.dr;
        c += dir.dc;
      }

      if (cells.length >= 5) {
        const key = `${dir.name}:${r0},${c0}:${cells.length}`;
        if (!seenKeys.has(key)) {
          seenKeys.add(key);
          found.push({ direction: dir.name, cells });
        }
      }
    }
  }

  return found;
}

export function evaluateLinesBreakdown(
  board: (BoardCell | null)[][],
  attacker: PlayerState,
  defender: PlayerState,
  rawLines: readonly { direction: LineBreakdown['direction']; cells: Coord[] }[],
  swiftBonusActive: boolean,
  turn = 1,
): DamageBreakdown {
  const hasMusou = attacker.relics.includes('musou_seal');
  const hasHeartPiercer = attacker.relics.includes('heart_piercer');
  const hasComboArray = attacker.relics.includes('combo_array');
  const lastStandThreshold = Math.max(12, Math.round(attacker.maxHp * 0.4));
  const hasLastStand = attacker.relics.includes('last_stand') && attacker.hp <= lastStandThreshold;
  const escalationBonus = getEscalationBonus(turn);

  const lineBreakdowns: LineBreakdown[] = [];
  let sumPiercingLines = 0;
  let sumNormalLines = 0;

  // Track stone participation counts across multiple lines for heal/shield synergies.
  const healParticipations = new Map<string, number>();
  const shieldUnique = new Set<string>();

  for (const line of rawLines) {
    const length = line.cells.length;
    const pureBase = BASE_FIVE_DAMAGE + Math.max(0, length - 5) * OVERLINE_STEP_DAMAGE;
    const swordIntentBonus = attacker.bonusLineDamage;
    let doubleCount = 0;
    let pierceCount = 0;

    for (const coord of line.cells) {
      const cell = board[coord.r][coord.c];
      if (!cell) continue;
      const key = `${coord.r},${coord.c}`;
      if (cell.kind === 'double') doubleCount++;
      if (cell.kind === 'pierce') pierceCount++;
      if (cell.kind === 'heal') {
        healParticipations.set(key, (healParticipations.get(key) ?? 0) + 1);
      }
      if (cell.kind === 'shield') {
        shieldUnique.add(key);
      }
    }

    const musouBonus = doubleCount > 0 && hasMusou ? 2 : 0;
    const baseDamage = pureBase + escalationBonus + swordIntentBonus + musouBonus;

    const piercePerStone = hasHeartPiercer ? 7 : 3;
    const pierceBonus = pierceCount * piercePerStone;
    const isPiercing = pierceCount > 0;
    const doubleMultiplier = doubleCount === 0 ? 1 : 2 + (doubleCount - 1) * 0.5;
    const lineDamage = Math.round((baseDamage + pierceBonus) * doubleMultiplier);

    lineBreakdowns.push({
      direction: line.direction,
      cells: line.cells,
      length,
      baseDamage: pureBase,
      escalationBonus,
      swordIntentBonus,
      musouBonus,
      doubleCount,
      doubleMultiplier,
      pierceCount,
      pierceBonus,
      isPiercing,
      lineDamage,
    });

    if (isPiercing) {
      sumPiercingLines += lineDamage;
    } else {
      sumNormalLines += lineDamage;
    }
  }

  const lineCount = lineBreakdowns.length;
  const comboBase = hasComboArray ? RELIC_COMBO_BASE : DEFAULT_COMBO_BASE;
  const comboMultiplier = Number(Math.pow(comboBase, Math.max(0, lineCount - 1)).toFixed(3));
  const swiftMultiplier = swiftBonusActive ? 0.75 : 1;
  const lastStandMultiplier = hasLastStand ? 1.35 : 1;
  const damageMultiplier = Number((attacker.damageMultiplier ?? 1).toFixed(3));
  const totalFactor = comboMultiplier * swiftMultiplier * lastStandMultiplier * damageMultiplier;

  const rawTotal = Math.max(1, Math.round((sumPiercingLines + sumNormalLines) * totalFactor));
  let piercingDamage = Math.round(sumPiercingLines * totalFactor);
  let normalDamage = Math.max(0, rawTotal - piercingDamage);

  if (hasHeartPiercer && normalDamage > 0) {
    const extraPierce = Math.ceil(normalDamage * 0.3);
    piercingDamage += extraPierce;
    normalDamage -= extraPierce;
  }

  // Compute heal and shield gains from stones in lines (actual clamping happens on apply).
  let rawHeal = 0;
  for (const count of healParticipations.values()) {
    rawHeal += 5 + Math.max(0, count - 1) * 2;
  }
  const rawShield = shieldUnique.size * 6;

  return {
    attacker: attacker.id,
    defender: defender.id,
    lines: lineBreakdowns,
    lineCount,
    comboBase,
    comboMultiplier,
    swiftMultiplier,
    lastStandMultiplier,
    damageMultiplier,
    rawTotal,
    piercingDamage,
    normalDamage,
    shieldBlocked: 0,
    hpLost: 0,
    healAmount: rawHeal,
    shieldGained: rawShield,
  };
}

function advanceTurn(state: GameState, rng: SeededRng, events: GameEvent[]): void {
  const finishedPlayer = state.activePlayer;
  const nextPlayer = opponentOf(finishedPlayer);
  const size = state.config.boardSize;

  // Decrement frozen counters on the player who just finished their turn.
  const thawedCoords: Coord[] = [];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const cell = state.board[r][c];
      if (cell && cell.owner === finishedPlayer && cell.frozenTurns > 0) {
        cell.frozenTurns -= 1;
        if (cell.frozenTurns === 0) {
          thawedCoords.push({ r, c });
        }
      }
    }
  }

  // Relic: frost_nova deals 1 cold damage per thawed enemy stone.
  if (thawedCoords.length > 0 && state.players[nextPlayer].relics.includes('frost_nova')) {
    const thawDmg = thawedCoords.length;
    applyDamageToPlayer(state.players[finishedPlayer], 0, thawDmg);
    events.push({ type: 'thaw_damage', victim: finishedPlayer, amount: thawDmg, coords: thawedCoords });
    pushLog(state, `霜华漫天解冻寒伤：${state.players[finishedPlayer].name} 受到 ${thawDmg} 点伤害。`);
    if (state.players[finishedPlayer].hp <= 0) {
      state.winner = nextPlayer;
      events.push({ type: 'game_over', winner: nextPlayer, reason: 'ko' });
      pushLog(state, `${state.players[nextPlayer].name} 获胜！`);
      return;
    }
    maybeQueueLowHpRelicDraft(state, finishedPlayer, rng, events);
  }

  // Board-full anti-stalemate check ("天劫洗盘")
  let emptyCount = 0;
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (!state.board[r][c]) emptyCount++;
    }
  }
  if (emptyCount === 0) {
    const cleared: Coord[] = [];
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (r < 2 || r >= size - 2 || c < 2 || c >= size - 2) {
          if (state.board[r][c]) {
            state.board[r][c] = null;
            cleared.push({ r, c });
          }
        }
      }
    }
    events.push({ type: 'board_purge', cleared });
    pushLog(state, `棋盘落满触发「天劫洗盘」，外围两圈共 ${cleared.length} 子化尘消散！`);
  }

  state.turn += 1;
  state.activePlayer = nextPlayer;
  state.swiftBonusActive = false;
  state.swiftUsedThisTurn = false;

  // Start-of-turn maintenance for nextPlayer
  const incoming = state.players[nextPlayer];
  if (incoming.rerollCharges < 2) {
    incoming.rerollCooldown -= 1;
    if (incoming.rerollCooldown <= 0) {
      incoming.rerollCharges += 1;
      incoming.rerollCooldown = getRerollCooldownMax(incoming);
    }
  }
  if (incoming.relics.includes('aegis_vow') && incoming.shield < 4) {
    addShield(incoming, 1);
  }
  // Late-game anti-turtle: after turn 60, excess shield decays by 1 per turn
  if (state.turn >= 60 && incoming.shield > 0) {
    incoming.shield = Math.max(0, incoming.shield - 1);
  }

  maybeQueueMilestoneDraft(state, nextPlayer, rng, events);
}

export function applyAction(prevState: GameState, action: GameAction): StepResult {
  if (prevState.winner !== null) {
    return { state: prevState, events: [], error: '对局已结束' };
  }

  // Handle pending relic draft first
  if (prevState.pendingDrafts.length > 0) {
    const front = prevState.pendingDrafts[0];
    if (action.type !== 'choose_relic') {
      return { state: prevState, events: [], error: '请先选择秘宝赐福' };
    }
    if (action.player !== front.player) {
      return { state: prevState, events: [], error: '当前由另一位玩家选择秘宝' };
    }
    if (!front.choices.includes(action.relic)) {
      return { state: prevState, events: [], error: '无效的秘宝选项' };
    }

    const state = cloneState(prevState);
    const rng = new SeededRng(state.rngState);
    const events: GameEvent[] = [];
    const player = state.players[action.player];
    state.pendingDrafts.shift();

    if (!player.relics.includes(action.relic)) {
      player.relics.push(action.relic);

      // Immediate relic effects upon pickup
      if (action.relic === 'longevity') {
        player.maxHp += 6;
        player.hp = Math.min(player.maxHp, player.hp + 6);
      } else if (action.relic === 'aegis_vow') {
        player.maxShield += 8;
        addShield(player, 2);
      } else if (action.relic === 'qimen_slot') {
        while (player.hand.length < getHandCap(player)) {
          player.hand.push(player.nextStone);
          player.nextStone = drawWeightedStone(rng, player, state.turn, player.id === 'black');
        }
      } else if (action.relic === 'quick_mind') {
        player.rerollCooldown = Math.min(player.rerollCooldown, 2);
        if (player.rerollCharges < 2) player.rerollCharges += 1;
      }

      events.push({ type: 'relic_picked', player: action.player, relic: action.relic });
      pushLog(state, `${player.name} 获得了秘宝【${RELIC_DEFS[action.relic].name}】！`);
    }

    // Refresh any remaining queued drafts for this player so already-owned relics can never appear again
    const cap = state.config.maxRelics ?? MAX_RELICS;
    const refreshedDrafts = [];
    let queuedForPlayer = 0;
    for (const draft of state.pendingDrafts) {
      if (draft.player !== action.player) {
        refreshedDrafts.push(draft);
        continue;
      }
      if (player.relics.length + queuedForPlayer >= cap) continue;
      const filtered = draft.choices.filter((rid) => !player.relics.includes(rid));
      const needed = 3 - filtered.length;
      if (needed > 0) {
        const extra = drawRelicChoices(rng, [...player.relics, ...filtered], needed);
        filtered.push(...extra);
      }
      if (filtered.length > 0) {
        draft.choices = filtered;
        refreshedDrafts.push(draft);
        queuedForPlayer++;
      }
    }
    state.pendingDrafts = refreshedDrafts;

    state.rngState = rng.getState();
    return { state, events };
  }

  if (action.type === 'choose_relic') {
    return { state: prevState, events: [], error: '当前没有待选秘宝' };
  }

  if (action.player !== prevState.activePlayer) {
    return { state: prevState, events: [], error: '尚未轮到你的回合' };
  }

  const state = cloneState(prevState);
  const rng = new SeededRng(state.rngState);
  const events: GameEvent[] = [];
  const player = state.players[action.player];
  const enemyId = opponentOf(action.player);
  const enemy = state.players[enemyId];

  // Action: Reroll hand
  if (action.type === 'reroll') {
    if (player.rerollCharges <= 0) {
      return { state: prevState, events: [], error: '重抽充能不足' };
    }
    player.rerollCharges -= 1;
    const cap = getHandCap(player);
    const newHand: StoneKind[] = [];
    for (let i = 0; i < cap; i++) {
      // Ensure at least one non-plain stone when rerolling to feel rewarding
      const rolled = drawWeightedStone(rng, { ...player, hand: newHand }, state.turn, player.id === 'black');
      newHand.push(rolled);
    }
    const allPlain: boolean = newHand.every((k) => k === 'plain');
    if (allPlain) {
      const replacement: StoneKind = drawWeightedStone(
        rng,
        { ...player, hand: ['plain', 'plain'] },
        Math.max(3, state.turn),
        false,
      );
      newHand[0] = replacement === 'plain' ? 'bomb' : replacement;
    }
    player.hand = newHand;
    player.nextStone = drawWeightedStone(rng, player, state.turn, player.id === 'black');

    const shieldGained = player.relics.includes('quick_mind') ? addShield(player, 2) : 0;
    events.push({ type: 'reroll', player: action.player, newHand: [...newHand], shieldGained });
    pushLog(
      state,
      `${player.name} 发动重抽，换得【${newHand.map((k) => STONE_DEFS[k].shortName).join(' / ')}】${shieldGained > 0 ? `（+${shieldGained}护盾）` : ''}。`,
    );
    state.rngState = rng.getState();
    return { state, events };
  }

  // Action: Place stone
  const { handIndex, r, c } = action;
  const size = state.config.boardSize;
  if (!inBounds(size, r, c)) {
    return { state: prevState, events: [], error: '落点超出棋盘范围' };
  }
  if (state.board[r][c] !== null) {
    return { state: prevState, events: [], error: '该格已有棋子' };
  }
  if (handIndex < 0 || handIndex >= player.hand.length) {
    return { state: prevState, events: [], error: '无效的手牌槽位' };
  }

  const kind = player.hand[handIndex];
  const stoneId = state.nextStoneId++;
  state.board[r][c] = {
    id: stoneId,
    owner: action.player,
    kind,
    frozenTurns: 0,
    placedTurn: state.turn,
  };

  // Refill hand slot from preview queue
  player.hand[handIndex] = player.nextStone;
  player.nextStone = drawWeightedStone(rng, player, state.turn, player.id === 'black');

  state.lastMove = { player: action.player, coord: { r, c }, kind };
  events.push({ type: 'place', player: action.player, coord: { r, c }, kind, stoneId });

  const lineOrigins: Coord[] = [{ r, c }];
  let grantSwiftExtra = false;

  // --- Phase 1: On-place immediate abilities ---
  if (kind === 'bomb') {
    const destroyed: Coord[] = [];
    const crackedAnchors: Coord[] = [];
    let enemyAffected = 0;

    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        const nr = r + dr;
        const nc = c + dc;
        if (!inBounds(size, nr, nc)) continue;
        const target = state.board[nr][nc];
        if (!target) continue;
        if (target.kind === 'anchor') {
          target.kind = 'plain';
          crackedAnchors.push({ r: nr, c: nc });
          if (target.owner === enemyId) enemyAffected++;
        } else {
          if (target.owner === enemyId) enemyAffected++;
          state.board[nr][nc] = null;
          destroyed.push({ r: nr, c: nc });
        }
      }
    }
    player.stats.stonesCleared += destroyed.length;

    let aftershockDamage = 0;
    if (enemyAffected > 0 && player.relics.includes('aftershock')) {
      aftershockDamage = enemyAffected;
      const res = applyDamageToPlayer(enemy, 0, aftershockDamage);
      player.stats.damageDealt += res.hpLost;
    }

    events.push({
      type: 'bomb',
      player: action.player,
      center: { r, c },
      destroyed,
      crackedAnchors,
      aftershockDamage,
    });
    pushLog(
      state,
      `${player.name} 落下【爆裂子】，清空周围 ${destroyed.length} 颗棋子${crackedAnchors.length > 0 ? `、震碎 ${crackedAnchors.length} 颗磐石` : ''}${aftershockDamage > 0 ? `，余烬直伤 ${aftershockDamage}` : ''}！`,
    );
  } else if (kind === 'shield') {
    const gained = addShield(player, 2);
    if (gained > 0) {
      pushLog(state, `${player.name} 落下【玄盾子】，获得 +${gained} 护盾。`);
    }
  } else if (kind === 'freeze') {
    const hasNova = player.relics.includes('frost_nova');
    const deltas: Coord[] = hasNova
      ? [
          { r: -1, c: -1 }, { r: -1, c: 0 }, { r: -1, c: 1 },
          { r: 0, c: -1 },                   { r: 0, c: 1 },
          { r: 1, c: -1 },  { r: 1, c: 0 },  { r: 1, c: 1 },
        ]
      : [...ORTHO_DELTAS];

    const frozenTargets: Coord[] = [];
    for (const d of deltas) {
      const nr = r + d.r;
      const nc = c + d.c;
      if (!inBounds(size, nr, nc)) continue;
      const cell = state.board[nr][nc];
      if (cell && cell.owner === enemyId) {
        cell.frozenTurns = Math.max(cell.frozenTurns, 2);
        frozenTargets.push({ r: nr, c: nc });
      }
    }
    if (frozenTargets.length > 0) {
      events.push({ type: 'freeze', player: action.player, center: { r, c }, targets: frozenTargets });
      pushLog(state, `${player.name} 落下【霜冻子】，冰封敌方 ${frozenTargets.length} 颗棋子（2 回合）！`);
    }
  } else if (kind === 'corrupt') {
    const candidates: Coord[] = [];
    for (const d of ORTHO_DELTAS) {
      const nr = r + d.r;
      const nc = c + d.c;
      if (!inBounds(size, nr, nc)) continue;
      const cell = state.board[nr][nc];
      if (cell && cell.owner === enemyId && cell.kind !== 'anchor') {
        candidates.push({ r: nr, c: nc });
      }
    }
    if (candidates.length > 0) {
      const pick = candidates[rng.nextInt(candidates.length)];
      const cell = state.board[pick.r][pick.c]!;
      cell.owner = action.player;
      cell.kind = 'plain';
      cell.frozenTurns = 0;
      lineOrigins.push(pick);
      events.push({ type: 'corrupt', player: action.player, target: pick, from: enemyId });
      pushLog(state, `${player.name} 落下【贪狼子】，策反转化了 1 颗敌方棋子！`);
    }
  } else if (kind === 'swift' && !state.swiftUsedThisTurn) {
    grantSwiftExtra = true;
  }

  // Check if bomb aftershock already ended the game
  if (enemy.hp <= 0) {
    state.winner = action.player;
    events.push({ type: 'game_over', winner: action.player, reason: 'ko' });
    pushLog(state, `${player.name} 以震雷余烬终结对局！`);
    state.rngState = rng.getState();
    return { state, events };
  }

  // --- Phase 2: Line detection & damage resolution ---
  const formed = detectFormedLines(state.board, action.player, lineOrigins);

  if (formed.length > 0) {
    const breakdown = evaluateLinesBreakdown(
      state.board,
      player,
      enemy,
      formed,
      state.swiftBonusActive,
      state.turn,
    );

    const dmgRes = applyDamageToPlayer(enemy, breakdown.piercingDamage, breakdown.normalDamage);
    breakdown.shieldBlocked = dmgRes.shieldBlocked;
    breakdown.hpLost = dmgRes.hpLost;

    player.stats.linesFormed += breakdown.lineCount;
    player.stats.maxMultiLine = Math.max(player.stats.maxMultiLine, breakdown.lineCount);
    player.stats.maxSingleHit = Math.max(player.stats.maxSingleHit, breakdown.rawTotal);
    player.stats.damageDealt += dmgRes.hpLost;

    // Apply on-line heal + bloodlust vampirism + shield
    let totalHealed = 0;
    let totalShield = 0;
    if (breakdown.healAmount > 0) {
      const h = healPlayer(player, breakdown.healAmount, true);
      totalHealed += h.healed;
      totalShield += h.overflowShield;
    }
    if (player.relics.includes('bloodlust') && dmgRes.hpLost > 0) {
      const vampCap = Math.max(6, Math.ceil(player.maxHp * 0.35));
      const vamp = Math.min(vampCap, Math.max(1, Math.floor(dmgRes.hpLost * 0.2)));
      const h = healPlayer(player, vamp, false);
      totalHealed += h.healed;
    }
    if (breakdown.shieldGained > 0) {
      totalShield += addShield(player, breakdown.shieldGained);
    }
    breakdown.healAmount = totalHealed;
    breakdown.shieldGained = totalShield;

    // Line clear: dissolve participating stones (anchors turn plain & remain; stone_seed keeps placed cell)
    const uniqueCoords = new Map<string, Coord>();
    for (const line of formed) {
      for (const coord of line.cells) {
        uniqueCoords.set(`${coord.r},${coord.c}`, coord);
      }
    }

    const cleared: Coord[] = [];
    const anchorsKept: Coord[] = [];
    let seedKept: Coord | undefined;
    const hasSeed = player.relics.includes('stone_seed');

    for (const coord of uniqueCoords.values()) {
      const cell = state.board[coord.r][coord.c];
      if (!cell) continue;
      if (cell.kind === 'anchor') {
        cell.kind = 'plain';
        anchorsKept.push(coord);
      } else if (hasSeed && coord.r === r && coord.c === c) {
        cell.kind = 'plain';
        seedKept = coord;
      } else {
        state.board[coord.r][coord.c] = null;
        cleared.push(coord);
      }
    }

    state.lastBreakdown = breakdown;
    events.push({ type: 'lines_resolved', breakdown, cleared, anchorsKept, seedKept });

    const comboLabel =
      breakdown.lineCount === 1
        ? '五连击'
        : breakdown.lineCount === 2
          ? `双连爆发 ×${breakdown.comboMultiplier}`
          : `${breakdown.lineCount}连绝杀 ×${breakdown.comboMultiplier}`;
    const extras: string[] = [];
    if (breakdown.shieldBlocked > 0) extras.push(`护盾抵挡 ${breakdown.shieldBlocked}`);
    if (breakdown.healAmount > 0) extras.push(`回血 +${breakdown.healAmount}`);
    if (breakdown.shieldGained > 0) extras.push(`获盾 +${breakdown.shieldGained}`);
    pushLog(
      state,
      `${player.name} 触发【${comboLabel}】！造成 ${breakdown.rawTotal} 伤（敌损 ${breakdown.hpLost} HP${extras.length ? `，${extras.join('，')}` : ''}）。`,
    );
  } else if (kind === 'plain') {
    // Plain stone passive: build aura when no line is formed
    player.aura += 1;
    if (player.aura >= 5) {
      player.aura = 0;
      const sg = addShield(player, 2);
      if (player.rerollCharges < 2) player.rerollCharges += 1;
      events.push({ type: 'aura_burst', player: action.player, shieldGained: sg });
      pushLog(state, `${player.name} 素玉灵气圆满！自动获得 +${sg} 护盾与 +1 次重抽。`);
    }
  }

  // Check KO victory
  if (enemy.hp <= 0) {
    state.winner = action.player;
    events.push({ type: 'game_over', winner: action.player, reason: 'ko' });
    pushLog(state, `${player.name} 击败了 ${enemy.name}，大获全胜！`);
    state.rngState = rng.getState();
    return { state, events };
  }

  // Queue low-hp relic draft for defender if they crossed thresholds
  maybeQueueLowHpRelicDraft(state, enemyId, rng, events);

  // --- Phase 3: Swift extra move or turn handoff ---
  if (grantSwiftExtra) {
    state.swiftBonusActive = true;
    state.swiftUsedThisTurn = true;
    events.push({ type: 'swift_extra', player: action.player });
    pushLog(state, `${player.name} 触发【神行·连星】，本回合可再落一子（连动伤害 ×0.75）！`);
  } else {
    advanceTurn(state, rng, events);
  }

  state.rngState = rng.getState();
  return { state, events };
}

/**
 * Deterministic 32-bit FNV-1a state digest for P2P lockstep verification.
 */
export function computeStateHash(state: GameState): string {
  let h = 0x811c9dc5;
  const feed = (str: string) => {
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
  };

  feed(`t:${state.turn}|a:${state.activePlayer}|r:${state.rngState}|s:${state.swiftBonusActive ? 1 : 0}|w:${state.winner ?? ''}`);
  for (const pid of ['black', 'white'] as const) {
    const p = state.players[pid];
    feed(`|${pid}:${p.hp}/${p.maxHp}/${p.shield}/${p.aura}/${p.hand.join(',')}/${p.nextStone}/${p.relics.join(',')}`);
  }
  for (let r = 0; r < state.config.boardSize; r++) {
    for (let c = 0; c < state.config.boardSize; c++) {
      const cell = state.board[r][c];
      if (cell) {
        feed(`|${r},${c}:${cell.owner[0]}${cell.kind[0]}${cell.frozenTurns}`);
      }
    }
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}
