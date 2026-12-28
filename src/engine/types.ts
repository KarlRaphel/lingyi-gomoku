// Pure TypeScript types for Roguelike Gomoku engine.
// Strictly decoupled from React / Motion / Zustand / DOM.

export type PlayerId = 'black' | 'white';

export type StoneKind =
  | 'plain'    // 素玉·凡子
  | 'bomb'     // 震雷·爆裂子
  | 'heal'     // 青囊·汲血子
  | 'double'   // 无双·倍击子
  | 'shield'   // 金钟·玄盾子
  | 'pierce'   // 破军·穿甲子
  | 'freeze'   // 玄冰·霜冻子
  | 'anchor'   // 镇岳·磐石子
  | 'corrupt'  // 噬魂·贪狼子
  | 'swift';   // 神行·连星子

export type StoneRarity = 'common' | 'rare' | 'epic' | 'legendary';

export type RelicId =
  | 'combo_array'    // 连环阵: 多连指数底数 1.5 -> 1.8
  | 'aftershock'     // 余震: 爆裂每清1敌子直伤 +1
  | 'longevity'      // 长生诀: 回血 +2, 生命上限 +6 (立得 +6 HP)
  | 'musou_seal'     // 无双印: 倍击子权重翻倍, 含倍击连线基础伤 +2
  | 'aegis_vow'      // 不动明王: 护盾上限 +8, 回合开始若盾<4 则+1盾
  | 'last_stand'     // 破釜沉舟: 血量 <= 12 时最终连线伤害 +35%
  | 'qimen_slot'     // 奇门遁甲: 手牌槽 2 -> 3
  | 'frost_nova'     // 霜华漫天: 霜冻扩至 3x3, 解冻时对敌造 1 寒伤
  | 'stone_seed'     // 聚石成山: 连线消融时落子点原地留 1 颗己方凡子
  | 'bloodlust'      // 嗜血狂潮: 造成连线实伤回复 20% 生命 (至少 1)
  | 'quick_mind'     // 灵机一动: 重抽冷却 4 -> 2, 重抽附赠 +2 护盾
  | 'heart_piercer'; // 绝命穿心: 穿甲子额外 +4 伤, 所有连线 30% 无视护盾

export type AIDifficulty = 'easy' | 'normal' | 'master';
export type GameMode = 'ai' | 'pvp' | 'endless';
export type BoardSize = 11 | 13 | 15;

export interface StoneDef {
  kind: StoneKind;
  name: string;
  shortName: string;
  glyph: string;
  tag: string;          // Ultra-short 3-5 char badge for clean Stone Tray UI
  rarity: StoneRarity;
  weight: number;
  timing: 'passive' | 'on_place' | 'on_line' | 'both';
  summary: string;
  detail: string;
  accentHex: string;
}

export interface RelicDef {
  id: RelicId;
  name: string;
  glyph: string;
  tag: string;
  summary: string;
  accentHex: string;
}

export interface Coord {
  r: number;
  c: number;
}

export interface BoardCell {
  id: number;           // unique monotonic stone id for animation keys
  owner: PlayerId;
  kind: StoneKind;
  frozenTurns: number;  // >0 means frozen and cannot form lines
  placedTurn: number;
}

export interface PlayerState {
  id: PlayerId;
  name: string;
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  aura: number;            // 0..4; reaching 5 triggers +2 shield & +1 reroll charge
  hand: StoneKind[];       // 2 (or 3 with qimen_slot) selectable stones
  nextStone: StoneKind;    // preview of next stone to enter hand
  rerollCharges: number;
  rerollCooldown: number;  // turns until next free charge
  relics: RelicId[];
  relicThresholdsHit: number[]; // e.g. [22, 12] already triggered
  milestoneRelicClaimed: boolean;
  bonusLineDamage: number;      // permanent +damage per line (Endless mode sword intent)
  damageMultiplier: number;     // permanent final damage multiplier (Endless tribulation boon, default 1)
  startShieldBonus: number;     // permanent starting shield per stage (Endless mode)
  stats: {
    linesFormed: number;
    maxMultiLine: number;
    maxSingleHit: number;
    damageDealt: number;
    healingDone: number;
    stonesCleared: number;
  };
}

export interface PendingRelicDraft {
  player: PlayerId;
  reason: 'low_hp' | 'milestone';
  triggerDetail: string;
  choices: RelicId[];
}

export interface LineBreakdown {
  direction: 'H' | 'V' | 'D1' | 'D2';
  cells: Coord[];
  length: number;
  baseDamage: number;
  escalationBonus: number;
  swordIntentBonus: number;
  musouBonus: number;
  doubleCount: number;
  doubleMultiplier: number;
  pierceCount: number;
  pierceBonus: number;
  isPiercing: boolean;
  lineDamage: number;
}

export interface DamageBreakdown {
  attacker: PlayerId;
  defender: PlayerId;
  lines: LineBreakdown[];
  lineCount: number;
  comboBase: number;
  comboMultiplier: number;
  swiftMultiplier: number;
  lastStandMultiplier: number;
  damageMultiplier: number;
  rawTotal: number;
  piercingDamage: number;
  normalDamage: number;
  shieldBlocked: number;
  hpLost: number;
  healAmount: number;
  shieldGained: number;
}

export type GameEvent =
  | { type: 'place'; player: PlayerId; coord: Coord; kind: StoneKind; stoneId: number }
  | { type: 'bomb'; player: PlayerId; center: Coord; destroyed: Coord[]; crackedAnchors: Coord[]; aftershockDamage: number }
  | { type: 'freeze'; player: PlayerId; center: Coord; targets: Coord[] }
  | { type: 'thaw_damage'; victim: PlayerId; amount: number; coords: Coord[] }
  | { type: 'corrupt'; player: PlayerId; target: Coord; from: PlayerId }
  | { type: 'swift_extra'; player: PlayerId }
  | { type: 'aura_burst'; player: PlayerId; shieldGained: number }
  | { type: 'lines_resolved'; breakdown: DamageBreakdown; cleared: Coord[]; anchorsKept: Coord[]; seedKept?: Coord }
  | { type: 'reroll'; player: PlayerId; newHand: StoneKind[]; shieldGained: number }
  | { type: 'relic_draft_ready'; draft: PendingRelicDraft }
  | { type: 'relic_picked'; player: PlayerId; relic: RelicId }
  | { type: 'board_purge'; cleared: Coord[] }
  | { type: 'game_over'; winner: PlayerId; reason: 'ko' };

export type GameAction =
  | { type: 'place'; player: PlayerId; handIndex: number; r: number; c: number }
  | { type: 'reroll'; player: PlayerId }
  | { type: 'choose_relic'; player: PlayerId; relic: RelicId };

export interface GameConfig {
  boardSize: BoardSize;
  startingHp: number;
  seed: number;
  enableRelics: boolean;
  maxRelics?: number;
  endlessStage?: number;
  enemyStartingHp?: number;
  enemyStartingShield?: number;
  enemyBonusLineDamage?: number;
  enemyInitialRelics?: RelicId[];
  blackName?: string;
  whiteName?: string;
}

export type EndlessReward =
  | { id: string; kind: 'relic'; relic: RelicId; title: string; glyph: string; tag: string; summary: string; accentHex: string }
  | { id: string; kind: 'sword_intent'; amount: number; title: string; glyph: string; tag: string; summary: string; accentHex: string }
  | { id: string; kind: 'damage_mult'; factor: number; title: string; glyph: string; tag: string; summary: string; accentHex: string }
  | { id: string; kind: 'vitality'; maxHpGain: number; healAmount: number; healPct?: number; title: string; glyph: string; tag: string; summary: string; accentHex: string }
  | { id: string; kind: 'fortify'; shieldGain: number; maxShieldGain?: number; title: string; glyph: string; tag: string; summary: string; accentHex: string };

export interface GameState {
  schemaVersion: 1;
  config: GameConfig;
  rngState: number;
  nextStoneId: number;
  turn: number;                    // increments after each full move (excluding swift bonus)
  activePlayer: PlayerId;
  swiftBonusActive: boolean;       // true when activePlayer is taking their 2nd swift placement
  swiftUsedThisTurn: boolean;      // prevents chaining swift into swift
  board: (BoardCell | null)[][];
  players: Record<PlayerId, PlayerState>;
  pendingDrafts: PendingRelicDraft[]; // queue; if non-empty, front player must choose_relic before play resumes
  lastMove: { player: PlayerId; coord: Coord; kind: StoneKind } | null;
  lastBreakdown: DamageBreakdown | null;
  winner: PlayerId | null;
  log: string[];
}

export interface StepResult {
  state: GameState;
  events: GameEvent[];
  error?: string;
}
