import { describe, expect, it } from 'vitest';
import {
  advanceEndlessStage,
  ALL_RELIC_IDS,
  ALL_STONE_KINDS,
  applyAction,
  computeStateHash,
  createEndlessStage1,
  createInitialState,
  drawEndlessRewards,
  ENDLESS_MAIN_STAGES,
  formatEndlessStageName,
  getEndlessStageMeta,
  inspectBoardStone,
  previewPlacementOutcome,
  STONE_DEFS,
  type GameState,
  type StoneKind,
} from '../index.ts';

function setCell(state: GameState, r: number, c: number, owner: 'black' | 'white', kind: StoneKind = 'plain', frozenTurns = 0) {
  state.board[r][c] = {
    id: state.nextStoneId++,
    owner,
    kind,
    frozenTurns,
    placedTurn: 1,
  };
}

describe('Roguelike Gomoku Engine — Data & Initialization', () => {
  it('has 10 stone kinds and 12 relics with positive weights', () => {
    expect(ALL_STONE_KINDS.length).toBe(10);
    expect(ALL_RELIC_IDS.length).toBe(12);
    for (const k of ALL_STONE_KINDS) {
      expect(STONE_DEFS[k].weight).toBeGreaterThan(0);
    }
  });

  it('gives second player (white) +4 shield and 1 ready reroll for fairness', () => {
    const state = createInitialState({ boardSize: 13, startingHp: 30, seed: 42, enableRelics: true });
    expect(state.players.black.hp).toBe(30);
    expect(state.players.black.shield).toBe(0);
    expect(state.players.black.rerollCharges).toBe(0);
    expect(state.players.white.shield).toBe(4);
    expect(state.players.white.rerollCharges).toBe(1);
    expect(state.players.black.hand.length).toBe(2);
    expect(state.players.white.hand.length).toBe(2);
  });

  it('produces identical deterministic state and hash for identical seed & moves', () => {
    const cfg = { boardSize: 13 as const, startingHp: 30, seed: 123456, enableRelics: true };
    let a = createInitialState(cfg);
    let b = createInitialState(cfg);
    expect(computeStateHash(a)).toBe(computeStateHash(b));

    const moves = [
      { type: 'place' as const, player: 'black' as const, handIndex: 0, r: 6, c: 6 },
      { type: 'place' as const, player: 'white' as const, handIndex: 1, r: 6, c: 7 },
      { type: 'place' as const, player: 'black' as const, handIndex: 0, r: 5, c: 6 },
    ];
    for (const m of moves) {
      a = applyAction(a, m).state;
      b = applyAction(b, m).state;
      expect(computeStateHash(a)).toBe(computeStateHash(b));
    }
  });
});

describe('Line Resolution & Exponential Multi-Line Formula', () => {
  it('deals 6 base damage on a plain 5-in-a-row and dissolves participating stones', () => {
    const state = createInitialState({ boardSize: 13, startingHp: 30, seed: 7, enableRelics: false });
    state.players.white.shield = 0;
    for (let c = 2; c <= 5; c++) setCell(state, 6, c, 'black', 'plain');
    state.players.black.hand[0] = 'plain';

    const res = applyAction(state, { type: 'place', player: 'black', handIndex: 0, r: 6, c: 6 });
    expect(res.error).toBeUndefined();
    expect(res.state.players.white.hp).toBe(24);
    expect(res.state.lastBreakdown?.rawTotal).toBe(6);
    expect(res.state.lastBreakdown?.lineCount).toBe(1);
    // Stones dissolved to prevent infinite extension cheese
    for (let c = 2; c <= 6; c++) {
      expect(res.state.board[6][c]).toBeNull();
    }
  });

  it('scales exponentially on double line (1.5x) and triple line (2.25x)', () => {
    // Double line: 6 + 6 = 12 * 1.5 = 18 damage
    const s2 = createInitialState({ boardSize: 13, startingHp: 30, seed: 11, enableRelics: false });
    s2.players.white.shield = 0;
    for (let c = 2; c <= 5; c++) setCell(s2, 6, c, 'black', 'plain');
    for (let r = 2; r <= 5; r++) setCell(s2, r, 6, 'black', 'plain');
    s2.players.black.hand[0] = 'plain';

    const r2 = applyAction(s2, { type: 'place', player: 'black', handIndex: 0, r: 6, c: 6 });
    expect(r2.state.lastBreakdown?.lineCount).toBe(2);
    expect(r2.state.lastBreakdown?.comboMultiplier).toBe(1.5);
    expect(r2.state.lastBreakdown?.rawTotal).toBe(18);
    expect(r2.state.players.white.hp).toBe(12);

    // Triple line: (6 + 6 + 6) * 2.25 = 40.5 -> 41 damage (instant KO on 30 HP)
    const s3 = createInitialState({ boardSize: 13, startingHp: 50, seed: 12, enableRelics: false });
    s3.players.white.shield = 0;
    for (let i = 1; i <= 4; i++) {
      setCell(s3, 6, 6 - i, 'black', 'plain');     // H
      setCell(s3, 6 - i, 6, 'black', 'plain');     // V
      setCell(s3, 6 - i, 6 - i, 'black', 'plain'); // D1
    }
    s3.players.black.hand[0] = 'plain';

    const r3 = applyAction(s3, { type: 'place', player: 'black', handIndex: 0, r: 6, c: 6 });
    expect(r3.state.lastBreakdown?.lineCount).toBe(3);
    expect(r3.state.lastBreakdown?.comboMultiplier).toBe(2.25);
    expect(r3.state.lastBreakdown?.rawTotal).toBe(41);
    expect(r3.state.players.white.hp).toBe(9);
  });

  it('applies double stone x2 (and +0.5x for additional doubles in same line)', () => {
    const s = createInitialState({ boardSize: 13, startingHp: 40, seed: 13, enableRelics: false });
    s.players.white.shield = 0;
    setCell(s, 6, 2, 'black', 'double');
    setCell(s, 6, 3, 'black', 'double');
    setCell(s, 6, 4, 'black', 'plain');
    setCell(s, 6, 5, 'black', 'plain');
    s.players.black.hand[0] = 'plain';

    const res = applyAction(s, { type: 'place', player: 'black', handIndex: 0, r: 6, c: 6 });
    // 2 double stones => multiplier 2.5 => 6 * 2.5 = 15
    expect(res.state.lastBreakdown?.lines[0].doubleMultiplier).toBe(2.5);
    expect(res.state.lastBreakdown?.rawTotal).toBe(15);
  });
});

describe('Stone Abilities & Relic Interactions', () => {
  it('bomb clears surrounding 3x3, cracks anchors to plain, and triggers aftershock relic', () => {
    const s = createInitialState({ boardSize: 13, startingHp: 30, seed: 21, enableRelics: false });
    s.players.white.shield = 0;
    s.players.black.relics.push('aftershock');
    setCell(s, 5, 5, 'white', 'plain');
    setCell(s, 5, 6, 'white', 'anchor');
    setCell(s, 7, 7, 'black', 'plain');
    s.players.black.hand[0] = 'bomb';

    const res = applyAction(s, { type: 'place', player: 'black', handIndex: 0, r: 6, c: 6 });
    expect(res.state.board[6][6]?.kind).toBe('bomb');
    expect(res.state.board[5][5]).toBeNull();
    expect(res.state.board[7][7]).toBeNull();
    // Anchor survives as plain
    expect(res.state.board[5][6]?.owner).toBe('white');
    expect(res.state.board[5][6]?.kind).toBe('plain');
    // Aftershock dealt 2 dmg (1 destroyed + 1 cracked enemy)
    expect(res.state.players.white.hp).toBe(28);
  });

  it('heal stone restores HP on line and converts overflow to shield', () => {
    const s = createInitialState({ boardSize: 13, startingHp: 30, seed: 22, enableRelics: false });
    s.players.black.hp = 28; // missing 2 HP, heal 5 => +2 HP, 3 overflow => floor(1.5)=1 shield
    setCell(s, 6, 2, 'black', 'heal');
    setCell(s, 6, 3, 'black', 'plain');
    setCell(s, 6, 4, 'black', 'plain');
    setCell(s, 6, 5, 'black', 'plain');
    s.players.black.hand[0] = 'plain';

    const res = applyAction(s, { type: 'place', player: 'black', handIndex: 0, r: 6, c: 6 });
    expect(res.state.players.black.hp).toBe(30);
    expect(res.state.players.black.shield).toBe(1);
  });

  it('pierce ignores enemy shield and deals bonus damage', () => {
    const s = createInitialState({ boardSize: 13, startingHp: 30, seed: 23, enableRelics: false });
    s.players.white.shield = 15;
    setCell(s, 6, 2, 'black', 'pierce');
    setCell(s, 6, 3, 'black', 'plain');
    setCell(s, 6, 4, 'black', 'plain');
    setCell(s, 6, 5, 'black', 'plain');
    s.players.black.hand[0] = 'plain';

    const res = applyAction(s, { type: 'place', player: 'black', handIndex: 0, r: 6, c: 6 });
    // 6 + 3 = 9 piercing damage, shield untouched
    expect(res.state.players.white.shield).toBe(15);
    expect(res.state.players.white.hp).toBe(21);
  });

  it('freeze blocks enemy line completion for 2 turns', () => {
    const s = createInitialState({ boardSize: 13, startingHp: 30, seed: 24, enableRelics: false });
    for (let c = 2; c <= 5; c++) setCell(s, 6, c, 'white', 'plain');
    s.players.black.hand[0] = 'freeze';

    // Black freezes (6, 5) by placing at (5, 5)
    const r1 = applyAction(s, { type: 'place', player: 'black', handIndex: 0, r: 5, c: 5 });
    expect(r1.state.board[6][5]?.frozenTurns).toBe(2);

    // White tries to complete line at (6, 6) -> fails because (6, 5) is frozen!
    r1.state.players.white.hand[0] = 'plain';
    const r2 = applyAction(r1.state, { type: 'place', player: 'white', handIndex: 0, r: 6, c: 6 });
    expect(r2.state.lastBreakdown).toBeNull();
    expect(r2.state.players.black.hp).toBe(30);
    expect(r2.state.board[6][5]?.frozenTurns).toBe(1);
  });

  it('anchor survives line dissolution as plain stone', () => {
    const s = createInitialState({ boardSize: 13, startingHp: 30, seed: 25, enableRelics: false });
    setCell(s, 6, 2, 'black', 'anchor');
    setCell(s, 6, 3, 'black', 'plain');
    setCell(s, 6, 4, 'black', 'plain');
    setCell(s, 6, 5, 'black', 'plain');
    s.players.black.hand[0] = 'plain';

    const res = applyAction(s, { type: 'place', player: 'black', handIndex: 0, r: 6, c: 6 });
    expect(res.state.board[6][2]?.owner).toBe('black');
    expect(res.state.board[6][2]?.kind).toBe('plain');
    expect(res.state.board[6][3]).toBeNull();
  });

  it('corrupt converts adjacent enemy stone and can immediately complete a 5-line', () => {
    const s = createInitialState({ boardSize: 13, startingHp: 30, seed: 26, enableRelics: false });
    s.players.white.shield = 0;
    // Black has (6,2), (6,3), (6,4), (6,6); White has (6,5)
    setCell(s, 6, 2, 'black', 'plain');
    setCell(s, 6, 3, 'black', 'plain');
    setCell(s, 6, 4, 'black', 'plain');
    setCell(s, 6, 5, 'white', 'plain');
    setCell(s, 6, 6, 'black', 'plain');
    s.players.black.hand[0] = 'corrupt';

    // Black places corrupt at (5, 5) adjacent to (6, 5) -> converts (6, 5) -> triggers horizontal 5-line!
    const res = applyAction(s, { type: 'place', player: 'black', handIndex: 0, r: 5, c: 5 });
    expect(res.state.lastBreakdown?.lineCount).toBe(1);
    expect(res.state.players.white.hp).toBe(24);
  });

  it('swift grants one extra move with 0.75x damage and cannot chain twice', () => {
    const s = createInitialState({ boardSize: 13, startingHp: 30, seed: 27, enableRelics: false });
    s.players.white.shield = 0;
    s.players.black.hand = ['swift', 'swift'];
    setCell(s, 6, 2, 'black', 'plain');
    setCell(s, 6, 3, 'black', 'plain');
    setCell(s, 6, 4, 'black', 'plain');
    setCell(s, 6, 5, 'black', 'plain');

    const r1 = applyAction(s, { type: 'place', player: 'black', handIndex: 0, r: 2, c: 2 });
    expect(r1.state.activePlayer).toBe('black');
    expect(r1.state.swiftBonusActive).toBe(true);

    // 2nd move uses another swift to complete 5-line: deals round(6 * 0.75) = 5, and passes turn to white!
    const r2 = applyAction(r1.state, { type: 'place', player: 'black', handIndex: 1, r: 6, c: 6 });
    expect(r2.state.lastBreakdown?.rawTotal).toBe(5);
    expect(r2.state.players.white.hp).toBe(25);
    expect(r2.state.activePlayer).toBe('white');
    expect(r2.state.swiftBonusActive).toBe(false);
  });

  it('queues low-hp relic draft and resolves choose_relic properly', () => {
    const s = createInitialState({ boardSize: 13, startingHp: 30, seed: 28, enableRelics: true });
    s.players.white.shield = 0;
    for (let c = 2; c <= 5; c++) setCell(s, 6, c, 'black', 'double');
    s.players.black.hand[0] = 'plain';

    // Deals huge damage pushing white below 22 HP
    const r1 = applyAction(s, { type: 'place', player: 'black', handIndex: 0, r: 6, c: 6 });
    expect(r1.state.pendingDrafts.length).toBeGreaterThan(0);
    expect(r1.state.pendingDrafts[0].player).toBe('white');
    expect(r1.state.pendingDrafts[0].triggerDetail).toContain('首次跌破');

    const chosen = r1.state.pendingDrafts[0].choices[0];
    const r2 = applyAction(r1.state, { type: 'choose_relic', player: 'white', relic: chosen });
    expect(r2.error).toBeUndefined();
    expect(r2.state.players.white.relics).toContain(chosen);
    // If a second low-HP draft was queued simultaneously, it must never offer the already-picked relic
    for (const draft of r2.state.pendingDrafts) {
      if (draft.player === 'white') {
        expect(draft.choices).not.toContain(chosen);
      }
    }
  });

  it('never duplicates relics across simultaneous double-threshold drafts or when pool nears exhaustion', () => {
    const s = createEndlessStage1(13, 42, '去重侠');
    // Player already owns 11 out of 12 relics, leaving only 1 unowned relic
    s.players.black.relics = [
      'combo_array',
      'aftershock',
      'longevity',
      'musou_seal',
      'aegis_vow',
      'last_stand',
      'qimen_slot',
      'frost_nova',
      'stone_seed',
      'bloodlust',
      'quick_mind',
    ];
    // Simulate white dealing huge damage dropping black from 32 HP to 5 HP (crossing both t1 & t2)
    s.activePlayer = 'white';
    s.players.black.shield = 0;
    for (let c = 2; c <= 5; c++) setCell(s, 6, c, 'white', 'double');
    s.players.white.hand[0] = 'plain';
    const r1 = applyAction(s, { type: 'place', player: 'white', handIndex: 0, r: 6, c: 6 });
    expect(r1.state.pendingDrafts.length).toBe(1);
    expect(r1.state.pendingDrafts[0].choices).toEqual(['heart_piercer']);

    const r2 = applyAction(r1.state, { type: 'choose_relic', player: 'black', relic: 'heart_piercer' });
    expect(r2.state.players.black.relics.length).toBe(12);
    expect(new Set(r2.state.players.black.relics).size).toBe(12);
    expect(r2.state.pendingDrafts.length).toBe(0);
  });

  it('supports Endless mode progression, sword intent stacking, and relic cap removal', () => {
    const s1 = createEndlessStage1(13, 99, '测试侠');
    expect(s1.config.endlessStage).toBe(1);
    expect(s1.players.white.hp).toBe(26);
    expect(s1.config.maxRelics).toBe(12);

    s1.players.black.hp = 20;
    const rewards = drawEndlessRewards(s1, 100);
    expect(rewards.length).toBe(3);

    const swordReward = {
      id: 'test-sword',
      kind: 'sword_intent' as const,
      amount: 4,
      title: '磨砺剑意',
      glyph: '剑',
      tag: '永久基础伤',
      summary: '基础伤 +4',
      accentHex: '#e08e26',
    };
    const { state: s2, meta } = advanceEndlessStage(s1, swordReward, 101);
    expect(meta.stage).toBe(2);
    expect(s2.players.white.hp).toBe(38);
    expect(s2.players.black.bonusLineDamage).toBe(4);
    // Carried over HP + 40% recovery: 20 + ceil(32*0.4)=13 -> capped at 32
    expect(s2.players.black.hp).toBe(32);

    // Verify sword intent (+4) stacks with double stone: (6 + 4) * 2 = 20 damage!
    s2.players.white.shield = 0;
    setCell(s2, 6, 2, 'black', 'double');
    setCell(s2, 6, 3, 'black', 'plain');
    setCell(s2, 6, 4, 'black', 'plain');
    setCell(s2, 6, 5, 'black', 'plain');
    s2.players.black.hand[0] = 'plain';
    const res = applyAction(s2, { type: 'place', player: 'black', handIndex: 0, r: 6, c: 6 });
    expect(res.state.lastBreakdown?.rawTotal).toBe(20);
  });

  it('scales Stage 8 Boss cleanly and ramps exponentially from Tribulation 1 (Stage 9+) with damage_mult boon', () => {
    expect(ENDLESS_MAIN_STAGES).toBe(8);
    const boss8 = getEndlessStageMeta(8);
    expect(boss8.isBoss).toBe(true);
    expect(boss8.isTribulation).toBe(false);
    expect(boss8.enemyTitle).toBe('太虚劫主');
    expect(boss8.enemyHp).toBe(210);
    expect(boss8.enemyBonusLineDamage).toBe(9);
    expect(boss8.enemyRelicCount).toBe(4);

    const t1 = getEndlessStageMeta(9);
    const t2 = getEndlessStageMeta(10);
    const t3 = getEndlessStageMeta(11);
    const t5 = getEndlessStageMeta(13);
    expect(t1.isTribulation).toBe(true);
    expect(t1.tribulation).toBe(1);
    expect(formatEndlessStageName(9)).toBe('劫 1');
    // Exponential HP jump: ratio between consecutive tribulations ~ 1.58x
    expect(t1.enemyHp).toBeGreaterThan(300);
    expect(t2.enemyHp / t1.enemyHp).toBeGreaterThan(1.5);
    expect(t3.enemyHp / t2.enemyHp).toBeGreaterThan(1.5);
    expect(t5.enemyHp).toBeGreaterThan(1800);
    expect(t3.enemyBonusLineDamage).toBeGreaterThan(t1.enemyBonusLineDamage);
    expect(t3.enemyShield).toBeGreaterThan(t1.enemyShield);

    // Entering Tribulation 1 from Stage 8 with damage_mult boon applies multiplicative damage & enemy sword intent
    const s8 = createEndlessStage1(13, 777, '破劫客');
    s8.config.endlessStage = 8;
    s8.players.black.relics = [...ALL_RELIC_IDS];
    const rws = drawEndlessRewards(s8, 888);
    expect(rws.length).toBe(3);

    const multReward = {
      id: 'mult-8',
      kind: 'damage_mult' as const,
      factor: 1.25,
      title: '破劫锋芒',
      glyph: '锋',
      tag: '劫境独立乘区',
      summary: '终伤 ×1.25',
      accentHex: '#d9534f',
    };
    const { state: s9 } = advanceEndlessStage(s8, multReward, 889);
    expect(s9.config.endlessStage).toBe(9);
    expect(s9.players.white.hp).toBe(t1.enemyHp);
    expect(s9.players.white.bonusLineDamage).toBe(t1.enemyBonusLineDamage);
    expect(s9.players.black.damageMultiplier).toBe(1.25);

    // Verify 1.25x final multiplier applies on line resolution: base 6 -> round(6 * 1.25) = 8 (minus bloodlust/etc irrelevant to rawTotal)
    s9.players.black.relics = [];
    s9.players.white.shield = 0;
    for (let c = 2; c <= 5; c++) setCell(s9, 6, c, 'black', 'plain');
    s9.players.black.hand[0] = 'plain';
    const hit = applyAction(s9, { type: 'place', player: 'black', handIndex: 0, r: 6, c: 6 });
    expect(hit.state.lastBreakdown?.damageMultiplier).toBe(1.25);
    expect(hit.state.lastBreakdown?.rawTotal).toBe(8);
  });

  it('prevents mid-match relic flooding in Endless mode (no Turn-10 handout, no enemy mid-match draft)', () => {
    const s = createEndlessStage1(13, 55, '节奏测试');
    s.turn = 10;
    s.players.white.shield = 0;
    // Black deals heavy damage pushing white below 40% HP
    for (let c = 2; c <= 5; c++) setCell(s, 6, c, 'black', 'double');
    s.players.black.hand[0] = 'plain';
    const r = applyAction(s, { type: 'place', player: 'black', handIndex: 0, r: 6, c: 6 });
    // White is Endless boss -> no mid-match relic draft queued; turn 10 -> no milestone draft queued
    expect(r.state.pendingDrafts.length).toBe(0);
  });

  it('scales last_stand to 40% maxHp and caps bloodlust single-hit vampirism at 35% maxHp', () => {
    const s = createInitialState({ boardSize: 13, startingHp: 100, seed: 61, enableRelics: false });
    s.players.black.relics.push('last_stand', 'bloodlust');
    s.players.black.hp = 38; // <= 40% of 100 HP -> activates last_stand (+35%)!
    s.players.black.bonusLineDamage = 60;
    s.players.white.hp = 500;
    s.players.white.maxHp = 500;
    s.players.white.shield = 0;
    for (let c = 2; c <= 5; c++) setCell(s, 6, c, 'black', 'double');
    s.players.black.hand[0] = 'plain';

    const res = applyAction(s, { type: 'place', player: 'black', handIndex: 0, r: 6, c: 6 });
    expect(res.state.lastBreakdown?.lastStandMultiplier).toBe(1.35);
    // Raw damage is huge (~312), 20% would be 62, capped at 35% of 100 = 35 HP
    expect(res.state.players.black.hp).toBe(38 + 35);
  });
});

describe('Board Stone Inspection & Placement Outcome Preview', () => {
  it('inspects a double stone at a 2-axis intersection and projects both single & multi-line outcomes', () => {
    const s = createInitialState({ boardSize: 13, startingHp: 30, seed: 31, enableRelics: false });
    // Center (6,6) is double, horizontal has 3 contiguous, vertical has 2 contiguous + heal
    setCell(s, 6, 5, 'black', 'plain');
    setCell(s, 6, 6, 'black', 'double');
    setCell(s, 6, 7, 'black', 'plain');
    setCell(s, 5, 6, 'black', 'heal');

    const info = inspectBoardStone(s, 6, 6);
    expect(info).not.toBeNull();
    expect(info!.activeAxisCount).toBe(2);
    expect(info!.axes.find((a) => a.direction === 'H')?.contiguousLen).toBe(3);
    expect(info!.axes.find((a) => a.direction === 'V')?.contiguousLen).toBe(2);
    // Single line with 1 double stone = 12 dmg
    expect(info!.bestSingle?.rawDamage).toBe(12);
    // Double line intersection where center is double: (12 + 12) * 1.5 = 36 dmg, heal +5
    expect(info!.projectedMulti?.axisCount).toBe(2);
    expect(info!.projectedMulti?.outcome.rawDamage).toBe(36);
    expect(info!.projectedMulti?.outcome.healAmount).toBe(5);
  });

  it('previews exact double-line damage when hovering a winning intersection', () => {
    const s = createInitialState({ boardSize: 13, startingHp: 30, seed: 32, enableRelics: false });
    s.players.white.shield = 0;
    for (let i = 1; i <= 4; i++) {
      setCell(s, 6, 6 - i, 'black', 'plain');
      setCell(s, 6 - i, 6, 'black', 'plain');
    }
    s.players.black.hand[0] = 'double';

    const preview = previewPlacementOutcome(s, 'black', 0, 6, 6);
    expect(preview).not.toBeNull();
    expect(preview!.willFormLines).toBe(2);
    expect(preview!.rawDamage).toBe(36);
    expect(preview!.comboMultiplier).toBe(1.5);
  });
});
