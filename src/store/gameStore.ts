import { create } from 'zustand';
import {
  advanceEndlessStage,
  applyAction,
  chooseAIAction,
  createEndlessStage1,
  createInitialState,
  drawEndlessRewards,
  ENDLESS_MAIN_STAGES,
  getEndlessStageMeta,
  opponentOf,
  pickRelicForAI,
  type AIDifficulty,
  type BoardSize,
  type Coord,
  type DamageBreakdown,
  type EndlessReward,
  type GameAction,
  type GameConfig,
  type GameEvent,
  type GameMode,
  type GameState,
  type PlayerId,
  type RelicId,
  type StoneKind,
} from '../engine/index.ts';
import { sfx } from '../audio/synth.ts';

export type Screen = 'lobby' | 'game';
export type ThemeMode = 'light' | 'dark';

export interface ActiveFx {
  id: number;
  placedCoord?: Coord;
  placedKind?: StoneKind;
  placedPlayer?: PlayerId;
  lines?: Coord[][];
  clearedCoords?: Coord[];
  impactCenter?: Coord;
  breakdown?: DamageBreakdown;
  bombCenter?: Coord;
  bombDestroyed?: Coord[];
  bombCrackedAnchors?: Coord[];
  freezeCenter?: Coord;
  freezeTargets?: Coord[];
  corruptCenter?: Coord;
  corruptTarget?: Coord;
  auraBurstPlayer?: PlayerId;
  shakePlayer?: PlayerId;
  bannerText?: string;
  hasPendingModal?: boolean;
}

const SAVE_KEY = 'roguelike-gomoku-save-v2';
const SETTINGS_KEY = 'roguelike-gomoku-settings-v2';
const RECORD_KEY = 'roguelike-gomoku-endless-record-v1';

interface SavedSettings {
  theme: ThemeMode;
  muted: boolean;
  volume: number;
  boardSize: BoardSize;
  difficulty: AIDifficulty;
  enableRelics: boolean;
  pvpPrivacyCurtain: boolean;
  blackName: string;
  whiteName: string;
}

export interface EndlessRecord {
  bestStage: number;
  bestSingleHit: number;
  clears: number;
}

function detectInitialTheme(): ThemeMode {
  try {
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: light)').matches) {
      return 'light';
    }
  } catch { /* ignore */ }
  return 'dark';
}

function loadSettings(): SavedSettings {
  const fallback: SavedSettings = {
    theme: detectInitialTheme(),
    muted: false,
    volume: 0.72,
    boardSize: 13,
    difficulty: 'normal',
    enableRelics: true,
    pvpPrivacyCurtain: false,
    blackName: '黑曜棋手',
    whiteName: '白玉棋手',
  };
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<SavedSettings>;
    return { ...fallback, ...parsed };
  } catch {
    return fallback;
  }
}

function saveSettings(s: SavedSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
  } catch { /* ignore */ }
}

function loadEndlessRecord(): EndlessRecord {
  try {
    const raw = localStorage.getItem(RECORD_KEY);
    if (!raw) return { bestStage: 0, bestSingleHit: 0, clears: 0 };
    const parsed = JSON.parse(raw) as Partial<EndlessRecord>;
    return {
      bestStage: Number(parsed.bestStage) || 0,
      bestSingleHit: Number(parsed.bestSingleHit) || 0,
      clears: Number(parsed.clears) || 0,
    };
  } catch {
    return { bestStage: 0, bestSingleHit: 0, clears: 0 };
  }
}

function saveEndlessRecord(rec: EndlessRecord): void {
  try {
    localStorage.setItem(RECORD_KEY, JSON.stringify(rec));
  } catch { /* ignore */ }
}

function saveMatchToStorage(
  mode: GameMode,
  difficulty: AIDifficulty,
  humanSide: PlayerId,
  pvpPrivacyCurtain: boolean,
  state: GameState,
): void {
  try {
    localStorage.setItem(
      SAVE_KEY,
      JSON.stringify({ schemaVersion: 1, mode, difficulty, humanSide, pvpPrivacyCurtain, state }),
    );
  } catch { /* ignore */ }
}

export function loadSavedMatch(): {
  mode: GameMode;
  difficulty: AIDifficulty;
  humanSide: PlayerId;
  pvpPrivacyCurtain: boolean;
  state: GameState;
} | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as {
      schemaVersion?: number;
      mode?: string;
      difficulty?: AIDifficulty;
      humanSide?: PlayerId;
      pvpPrivacyCurtain?: boolean;
      state?: GameState;
    };
    if (parsed.schemaVersion !== 1 || !parsed.state || parsed.state.schemaVersion !== 1) return null;
    if (parsed.state.winner !== null) return null;
    // Normalize older saves lacking damageMultiplier
    parsed.state.players.black.damageMultiplier ??= 1;
    parsed.state.players.white.damageMultiplier ??= 1;
    const mode: GameMode =
      parsed.mode === 'pvp' ? 'pvp' : parsed.mode === 'endless' ? 'endless' : 'ai';
    return {
      mode,
      difficulty: parsed.difficulty ?? 'normal',
      humanSide: parsed.humanSide ?? 'black',
      pvpPrivacyCurtain: Boolean(parsed.pvpPrivacyCurtain),
      state: parsed.state,
    };
  } catch {
    return null;
  }
}

function clearSavedMatch(): void {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch { /* ignore */ }
}

let aiTimer: ReturnType<typeof setTimeout> | null = null;
let aiRelicCommitTimer: ReturnType<typeof setTimeout> | null = null;
let fxTimer: ReturnType<typeof setTimeout> | null = null;
let fxSeq = 1;

function clearAllAiTimers() {
  if (aiTimer) {
    clearTimeout(aiTimer);
    aiTimer = null;
  }
  if (aiRelicCommitTimer) {
    clearTimeout(aiRelicCommitTimer);
    aiRelicCommitTimer = null;
  }
}

function triggerEventFeedback(events: GameEvent[], localPlayer: PlayerId | null): ActiveFx | null {
  let fx: ActiveFx | null = null;
  const ensureFx = () => {
    if (!fx) fx = { id: fxSeq++ };
    return fx;
  };

  for (const ev of events) {
    if (ev.type === 'place') {
      sfx.place();
      const f = ensureFx();
      f.placedCoord = ev.coord;
      f.placedKind = ev.kind;
      f.placedPlayer = ev.player;
    } else if (ev.type === 'bomb') {
      sfx.bomb();
      const f = ensureFx();
      f.bombCenter = ev.center;
      f.bombDestroyed = ev.destroyed;
      f.bombCrackedAnchors = ev.crackedAnchors;
      f.bannerText = ev.destroyed.length > 0 ? `震雷爆裂 · 清空 ${ev.destroyed.length} 子` : '震雷落位';
    } else if (ev.type === 'freeze') {
      sfx.freeze();
      const f = ensureFx();
      f.freezeCenter = ev.center;
      f.freezeTargets = ev.targets;
      f.bannerText = `玄冰封阵 · 冻结 ${ev.targets.length} 子`;
    } else if (ev.type === 'corrupt') {
      sfx.corrupt();
      const f = ensureFx();
      f.corruptCenter = f.placedCoord;
      f.corruptTarget = ev.target;
      f.bannerText = '噬魂策反 · 化敌为友';
    } else if (ev.type === 'swift_extra') {
      sfx.swift();
      const f = ensureFx();
      f.bannerText = '神行连星 · 再落一子';
    } else if (ev.type === 'aura_burst') {
      sfx.shield();
      const f = ensureFx();
      f.auraBurstPlayer = ev.player;
      f.bannerText = '素玉灵气圆满 · +2盾 +1重抽';
    } else if (ev.type === 'lines_resolved') {
      sfx.lineClear(ev.breakdown.lineCount);
      if (ev.breakdown.healAmount > 0) setTimeout(() => sfx.heal(), 420);
      if (ev.breakdown.shieldGained > 0) setTimeout(() => sfx.shield(), 320);
      const f = ensureFx();
      f.lines = ev.breakdown.lines.map((l) => l.cells);
      f.clearedCoords = ev.cleared;
      f.breakdown = ev.breakdown;
      f.shakePlayer = ev.breakdown.defender;
    } else if (ev.type === 'reroll') {
      sfx.reroll();
    } else if (ev.type === 'relic_picked') {
      sfx.relic();
    } else if (ev.type === 'game_over') {
      if (localPlayer && ev.winner !== localPlayer) sfx.defeat();
      else sfx.victory();
    }
  }

  return fx;
}

const initialSettings = loadSettings();
const initialRecord = loadEndlessRecord();
sfx.configure({ muted: initialSettings.muted, volume: initialSettings.volume });

export interface GameStore {
  screen: Screen;
  mode: GameMode;
  difficulty: AIDifficulty;
  boardSize: BoardSize;
  enableRelics: boolean;
  humanSide: PlayerId;
  pvpPrivacyCurtain: boolean;
  pvpHandoffPending: PlayerId | null;
  blackName: string;
  whiteName: string;

  theme: ThemeMode;
  muted: boolean;
  volume: number;

  game: GameState | null;
  selectedHandIndex: number;
  aiThinking: boolean;
  aiSelectedRelicPreview: RelicId | null;
  endlessMainClearPending: boolean;
  endlessRewards: EndlessReward[] | null;
  endlessRecord: EndlessRecord;
  undoStack: GameState[];
  activeFx: ActiveFx | null;
  fxBlocksModals: boolean;
  errorToast: string | null;
  hasSavedMatch: boolean;

  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  setAudio: (muted: boolean, volume: number) => void;
  setLobbyOptions: (
    opts: Partial<{
      boardSize: BoardSize;
      difficulty: AIDifficulty;
      enableRelics: boolean;
      humanSide: PlayerId;
      pvpPrivacyCurtain: boolean;
      blackName: string;
      whiteName: string;
    }>,
  ) => void;
  clearError: () => void;
  dismissFx: () => void;

  startAIMatch: () => void;
  startLocalPvpMatch: () => void;
  startEndlessMatch: () => void;
  continueEndlessAfterClear: () => void;
  claimEndlessReward: (reward: EndlessReward) => void;
  resumeSavedMatch: () => void;
  restartMatch: () => void;
  returnToLobby: () => void;
  confirmPvpHandoff: () => void;
  skipAiRelicWait: () => void;

  selectHandIndex: (idx: number) => void;
  placeAt: (r: number, c: number) => void;
  rerollHand: () => void;
  undoLastMove: () => void;
  chooseRelic: (relic: RelicId) => void;
}

export const useGameStore = create<GameStore>((set, get) => {
  const persistSettingsFromState = () => {
    const s = get();
    saveSettings({
      theme: s.theme,
      muted: s.muted,
      volume: s.volume,
      boardSize: s.boardSize,
      difficulty: s.difficulty,
      enableRelics: s.enableRelics,
      pvpPrivacyCurtain: s.pvpPrivacyCurtain,
      blackName: s.blackName,
      whiteName: s.whiteName,
    });
  };

  const showFx = (fx: ActiveFx | null, blockModals: boolean) => {
    if (!fx) {
      if (blockModals) set({ fxBlocksModals: false });
      return;
    }
    if (fxTimer) clearTimeout(fxTimer);
    set({ activeFx: fx, fxBlocksModals: blockModals });
    // Dramatic line-clear cascade plays in full before relic draft / victory modal opens
    const dur = fx.breakdown ? (blockModals ? 2850 : 3400) : fx.bombCenter ? 1350 : 1050;
    fxTimer = setTimeout(() => {
      const cur = get();
      if (cur.activeFx?.id !== fx.id) return;
      const wasBlocking = cur.fxBlocksModals;
      set({ activeFx: null, fxBlocksModals: false });
      if (wasBlocking && (cur.mode === 'ai' || cur.mode === 'endless')) {
        scheduleAiIfNeeded();
      }
    }, dur);
  };

  const showToast = (msg: string) => {
    set({ errorToast: msg });
    setTimeout(() => {
      set((cur) => (cur.errorToast === msg ? { errorToast: null } : cur));
    }, 2400);
  };

  const currentAiDifficulty = (): AIDifficulty => {
    const s = get();
    if (s.mode === 'endless' && s.game?.config.endlessStage) {
      return getEndlessStageMeta(s.game.config.endlessStage).aiDifficulty;
    }
    return s.difficulty;
  };

  const scheduleAiIfNeeded = () => {
    clearAllAiTimers();
    const s = get();
    const isAiOpponent = s.mode === 'ai' || s.mode === 'endless';
    if (s.screen !== 'game' || !isAiOpponent || !s.game || s.game.winner !== null) {
      set({ aiThinking: false, aiSelectedRelicPreview: null });
      return;
    }
    // Wait until line-clear animation finishes before AI selects relics or moves!
    if (s.fxBlocksModals) {
      set({ aiThinking: false });
      return;
    }

    const human = s.mode === 'endless' ? 'black' : s.humanSide;
    const aiSide = opponentOf(human);

    // Case 1: AI needs to pick a relic -> give human clear visual time to read options & see AI's choice!
    if (s.game.pendingDrafts.length > 0 && s.game.pendingDrafts[0].player === aiSide) {
      set({ aiThinking: true, aiSelectedRelicPreview: null });
      aiTimer = setTimeout(() => {
        const latest = get();
        if (!latest.game || latest.game.pendingDrafts.length === 0) return;
        const chosen = pickRelicForAI(latest.game, aiSide);
        sfx.select();
        set({ aiSelectedRelicPreview: chosen });

        aiRelicCommitTimer = setTimeout(() => {
          const now = get();
          if (!now.game || now.game.pendingDrafts.length === 0) return;
          set({ aiSelectedRelicPreview: null });
          dispatchAction({ type: 'choose_relic', player: aiSide, relic: chosen });
        }, 1450);
      }, 1150);
      return;
    }

    // Case 2: Normal AI turn placement
    if (s.game.pendingDrafts.length > 0 || s.game.activePlayer !== aiSide) {
      set({ aiThinking: false, aiSelectedRelicPreview: null });
      return;
    }

    set({ aiThinking: true });
    // If a dramatic line-clear animation just fired, pause slightly longer before AI moves
    const delay = s.activeFx?.breakdown ? 1350 : 520;
    aiTimer = setTimeout(() => {
      const latest = get();
      if (latest.screen !== 'game' || !latest.game || latest.game.winner !== null) {
        set({ aiThinking: false });
        return;
      }
      const action = chooseAIAction(latest.game, aiSide, currentAiDifficulty());
      dispatchAction(action);
    }, delay);
  };

  const dispatchAction = (action: GameAction) => {
    const s = get();
    if (!s.game) return;

    const prevActingPlayer =
      s.game.pendingDrafts.length > 0 ? s.game.pendingDrafts[0].player : s.game.activePlayer;

    const res = applyAction(s.game, action);
    if (res.error) {
      showToast(res.error);
      return;
    }

    const localSide = s.mode === 'pvp' ? null : s.mode === 'endless' ? 'black' : s.humanSide;
    const fx = triggerEventFeedback(res.events, localSide);
    if (fx?.breakdown && action.type === 'place') {
      fx.impactCenter = { r: action.r, c: action.c };
    }
    const nextActingPlayer =
      res.state.pendingDrafts.length > 0 ? res.state.pendingDrafts[0].player : res.state.activePlayer;
    const nextHandLen = res.state.players[res.state.activePlayer].hand.length;

    const needCurtain =
      s.mode === 'pvp' &&
      s.pvpPrivacyCurtain &&
      res.state.winner === null &&
      nextActingPlayer !== prevActingPlayer;

    // Endless mode victory reward generation & record tracking
    let endlessRewards: EndlessReward[] | null = s.endlessRewards;
    let endlessMainClearPending = s.endlessMainClearPending;
    let endlessRecord = s.endlessRecord;
    if (s.mode === 'endless') {
      const stage = res.state.config.endlessStage ?? 1;
      const hit = res.state.players.black.stats.maxSingleHit;
      if (hit > endlessRecord.bestSingleHit) {
        endlessRecord = { ...endlessRecord, bestSingleHit: hit };
        saveEndlessRecord(endlessRecord);
      }
      if (res.state.winner === 'black') {
        const clearedMain = stage === ENDLESS_MAIN_STAGES;
        if (stage > endlessRecord.bestStage || clearedMain) {
          endlessRecord = {
            ...endlessRecord,
            bestStage: Math.max(endlessRecord.bestStage, stage),
            clears: endlessRecord.clears + (clearedMain ? 1 : 0),
          };
          saveEndlessRecord(endlessRecord);
        }
        const rewardSeed = (res.state.rngState ^ (stage * 2654435761)) >>> 0;
        endlessRewards = drawEndlessRewards(res.state, rewardSeed);
        // Balatro-style formal victory settlement right after defeating Stage 8 Boss!
        endlessMainClearPending = clearedMain;
      }
    }

    const hasFollowingModal =
      res.state.pendingDrafts.length > 0 || res.state.winner !== null || needCurtain;
    const shouldBlockModals = Boolean(fx?.breakdown && hasFollowingModal);
    if (fx) fx.hasPendingModal = hasFollowingModal;

    set({
      game: res.state,
      selectedHandIndex: Math.min(s.selectedHandIndex, Math.max(0, nextHandLen - 1)),
      aiThinking: false,
      aiSelectedRelicPreview: null,
      pvpHandoffPending: needCurtain ? nextActingPlayer : null,
      endlessMainClearPending,
      endlessRewards,
      endlessRecord,
      hasSavedMatch: res.state.winner === null,
    });

    showFx(fx, shouldBlockModals);

    if (res.state.winner !== null) {
      clearSavedMatch();
    } else {
      saveMatchToStorage(s.mode, s.difficulty, s.humanSide, s.pvpPrivacyCurtain, res.state);
    }

    if ((s.mode === 'ai' || s.mode === 'endless') && !shouldBlockModals) {
      scheduleAiIfNeeded();
    }
  };

  return {
    screen: 'lobby',
    mode: 'ai',
    difficulty: initialSettings.difficulty,
    boardSize: initialSettings.boardSize,
    enableRelics: initialSettings.enableRelics,
    humanSide: 'black',
    pvpPrivacyCurtain: initialSettings.pvpPrivacyCurtain,
    pvpHandoffPending: null,
    blackName: initialSettings.blackName,
    whiteName: initialSettings.whiteName,

    theme: initialSettings.theme,
    muted: initialSettings.muted,
    volume: initialSettings.volume,

    game: null,
    selectedHandIndex: 0,
    aiThinking: false,
    aiSelectedRelicPreview: null,
    endlessMainClearPending: false,
    endlessRewards: null,
    endlessRecord: initialRecord,
    undoStack: [],
    activeFx: null,
    fxBlocksModals: false,
    errorToast: null,
    hasSavedMatch: loadSavedMatch() !== null,

    setTheme: (theme) => {
      set({ theme });
      persistSettingsFromState();
    },

    toggleTheme: () => {
      const next = get().theme === 'dark' ? 'light' : 'dark';
      set({ theme: next });
      persistSettingsFromState();
    },

    setAudio: (muted, volume) => {
      sfx.configure({ muted, volume });
      set({ muted, volume });
      persistSettingsFromState();
    },

    setLobbyOptions: (opts) => {
      set(opts);
      persistSettingsFromState();
    },

    clearError: () => set({ errorToast: null }),
    dismissFx: () => {
      if (fxTimer) clearTimeout(fxTimer);
      const wasBlocking = get().fxBlocksModals;
      set({ activeFx: null, fxBlocksModals: false });
      if (wasBlocking) {
        const mode = get().mode;
        if (mode === 'ai' || mode === 'endless') scheduleAiIfNeeded();
      }
    },

    startAIMatch: () => {
      clearAllAiTimers();
      const s = get();
      const diffLabel = s.difficulty === 'easy' ? '新兵 AI' : s.difficulty === 'normal' ? '谋士 AI' : '宗师 AI';
      const seed = (Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0;
      const config: GameConfig = {
        boardSize: s.boardSize,
        startingHp: 30,
        seed,
        enableRelics: s.enableRelics,
        blackName: s.humanSide === 'black' ? (s.blackName.trim() || '黑曜棋手') : diffLabel,
        whiteName: s.humanSide === 'white' ? (s.whiteName.trim() || '白玉棋手') : diffLabel,
      };
      const game = createInitialState(config);
      saveMatchToStorage('ai', s.difficulty, s.humanSide, false, game);
      set({
        screen: 'game',
        mode: 'ai',
        game,
        selectedHandIndex: 0,
        activeFx: null,
        pvpHandoffPending: null,
        aiSelectedRelicPreview: null,
        endlessMainClearPending: false,
        endlessRewards: null,
        undoStack: [],
        hasSavedMatch: true,
      });
      scheduleAiIfNeeded();
    },

    startLocalPvpMatch: () => {
      clearAllAiTimers();
      const s = get();
      const seed = (Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0;
      const config: GameConfig = {
        boardSize: s.boardSize,
        startingHp: 30,
        seed,
        enableRelics: s.enableRelics,
        blackName: s.blackName.trim() || '黑方',
        whiteName: s.whiteName.trim() || '白方',
      };
      const game = createInitialState(config);
      saveMatchToStorage('pvp', s.difficulty, 'black', s.pvpPrivacyCurtain, game);
      set({
        screen: 'game',
        mode: 'pvp',
        game,
        selectedHandIndex: 0,
        activeFx: null,
        aiThinking: false,
        aiSelectedRelicPreview: null,
        endlessMainClearPending: false,
        endlessRewards: null,
        undoStack: [],
        pvpHandoffPending: null,
        hasSavedMatch: true,
      });
    },

    startEndlessMatch: () => {
      clearAllAiTimers();
      const s = get();
      const seed = (Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0;
      const game = createEndlessStage1(s.boardSize, seed, s.blackName);
      saveMatchToStorage('endless', 'easy', 'black', false, game);
      set({
        screen: 'game',
        mode: 'endless',
        humanSide: 'black',
        game,
        selectedHandIndex: 0,
        activeFx: null,
        aiThinking: false,
        aiSelectedRelicPreview: null,
        endlessMainClearPending: false,
        endlessRewards: null,
        undoStack: [],
        pvpHandoffPending: null,
        hasSavedMatch: true,
      });
      scheduleAiIfNeeded();
    },

    continueEndlessAfterClear: () => {
      const s = get();
      if (s.mode !== 'endless' || !s.endlessMainClearPending) return;
      sfx.select();
      set({ endlessMainClearPending: false });
    },

    claimEndlessReward: (reward) => {
      const s = get();
      if (s.mode !== 'endless' || !s.game || s.game.winner !== 'black') return;
      clearAllAiTimers();
      sfx.relic();
      const nextSeed = (Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0;
      const { state: nextState } = advanceEndlessStage(s.game, reward, nextSeed);
      saveMatchToStorage('endless', 'normal', 'black', false, nextState);
      set({
        game: nextState,
        selectedHandIndex: 0,
        activeFx: null,
        endlessMainClearPending: false,
        endlessRewards: null,
        undoStack: [],
        aiSelectedRelicPreview: null,
        hasSavedMatch: true,
      });
      scheduleAiIfNeeded();
    },

    resumeSavedMatch: () => {
      const saved = loadSavedMatch();
      if (!saved) {
        set({ hasSavedMatch: false });
        return;
      }
      clearAllAiTimers();
      set({
        screen: 'game',
        mode: saved.mode,
        difficulty: saved.difficulty,
        humanSide: saved.mode === 'endless' ? 'black' : saved.humanSide,
        pvpPrivacyCurtain: saved.pvpPrivacyCurtain,
        pvpHandoffPending: null,
        aiSelectedRelicPreview: null,
        endlessMainClearPending: false,
        endlessRewards: null,
        undoStack: [],
        game: saved.state,
        selectedHandIndex: 0,
        activeFx: null,
      });
      if (saved.mode === 'ai' || saved.mode === 'endless') scheduleAiIfNeeded();
    },

    restartMatch: () => {
      const s = get();
      if (s.mode === 'ai') s.startAIMatch();
      else if (s.mode === 'endless') s.startEndlessMatch();
      else s.startLocalPvpMatch();
    },

    returnToLobby: () => {
      clearAllAiTimers();
      set({
        screen: 'lobby',
        aiThinking: false,
        aiSelectedRelicPreview: null,
        endlessMainClearPending: false,
        endlessRewards: null,
        undoStack: [],
        activeFx: null,
        pvpHandoffPending: null,
        hasSavedMatch: loadSavedMatch() !== null,
      });
    },

    confirmPvpHandoff: () => {
      sfx.select();
      set({ pvpHandoffPending: null });
    },

    skipAiRelicWait: () => {
      const s = get();
      if (!s.game || s.game.pendingDrafts.length === 0) return;
      const human = s.mode === 'endless' ? 'black' : s.humanSide;
      const aiSide = opponentOf(human);
      if (s.game.pendingDrafts[0].player !== aiSide) return;
      clearAllAiTimers();
      const chosen = s.aiSelectedRelicPreview ?? pickRelicForAI(s.game, aiSide);
      set({ aiSelectedRelicPreview: null });
      dispatchAction({ type: 'choose_relic', player: aiSide, relic: chosen });
    },

    selectHandIndex: (idx) => {
      sfx.select();
      set({ selectedHandIndex: idx });
    },

    placeAt: (r, c) => {
      const s = get();
      if (!s.game || s.game.winner !== null || s.game.pendingDrafts.length > 0 || s.pvpHandoffPending) return;
      const active = s.game.activePlayer;
      const human = s.mode === 'endless' ? 'black' : s.humanSide;
      if ((s.mode === 'ai' || s.mode === 'endless') && active !== human) return;

      // Snapshot pre-move state for casual AI undo (easy / normal only; never in endless/master/pvp)
      if (s.mode === 'ai' && s.difficulty !== 'master') {
        const nextUndo = [...s.undoStack.slice(-4), s.game];
        set({ undoStack: nextUndo });
      }

      const handIndex = Math.min(s.selectedHandIndex, s.game.players[active].hand.length - 1);
      dispatchAction({ type: 'place', player: active, handIndex, r, c });
    },

    rerollHand: () => {
      const s = get();
      if (!s.game || s.game.winner !== null || s.game.pendingDrafts.length > 0 || s.pvpHandoffPending) return;
      const active = s.game.activePlayer;
      const human = s.mode === 'endless' ? 'black' : s.humanSide;
      if ((s.mode === 'ai' || s.mode === 'endless') && active !== human) return;
      dispatchAction({ type: 'reroll', player: active });
    },

    undoLastMove: () => {
      const s = get();
      if (s.mode !== 'ai' || s.difficulty === 'master' || !s.game) return;
      if (s.game.winner !== null || s.game.pendingDrafts.length > 0) return;
      if (s.undoStack.length === 0) return;
      clearAllAiTimers();
      if (fxTimer) {
        clearTimeout(fxTimer);
        fxTimer = null;
      }
      const prev = s.undoStack[s.undoStack.length - 1];
      const nextStack = s.undoStack.slice(0, -1);
      sfx.select();
      saveMatchToStorage(s.mode, s.difficulty, s.humanSide, s.pvpPrivacyCurtain, prev);
      set({
        game: prev,
        undoStack: nextStack,
        aiThinking: false,
        aiSelectedRelicPreview: null,
        activeFx: null,
        fxBlocksModals: false,
        selectedHandIndex: Math.min(s.selectedHandIndex, Math.max(0, prev.players[prev.activePlayer].hand.length - 1)),
      });
    },

    chooseRelic: (relic) => {
      const s = get();
      if (!s.game || s.game.pendingDrafts.length === 0 || s.pvpHandoffPending) return;
      const draftOwner = s.game.pendingDrafts[0].player;
      const human = s.mode === 'endless' ? 'black' : s.humanSide;
      if ((s.mode === 'ai' || s.mode === 'endless') && draftOwner !== human) return;
      // Prevent undo-scumming past relic choices
      if (s.undoStack.length > 0) set({ undoStack: [] });
      dispatchAction({ type: 'choose_relic', player: draftOwner, relic });
    },
  };
});
