import { ALL_RELIC_IDS, drawRelicChoices, RELIC_DEFS } from './data/relics.ts';
import { drawWeightedStone } from './data/stones.ts';
import { SeededRng } from './rng.ts';
import { createInitialState, getHandCap } from './rules.ts';
import type {
  AIDifficulty,
  BoardSize,
  EndlessReward,
  GameState,
  RelicId,
} from './types.ts';

/** Number of main campaign stages in Endless mode. Clearing stage 8 triggers formal Victory Settlement! */
export const ENDLESS_MAIN_STAGES = 8;

export interface EndlessStageMeta {
  stage: number;
  tribulation: number;          // 0 for stages 1..8; 1, 2, 3... for stage 9+
  isBoss: boolean;              // true for stage 8 and all tribulation stages
  isTribulation: boolean;       // true for stage 9+ (exponential scaling zone)
  enemyTitle: string;
  stageLabel: string;           // e.g. "第 8 关" or "劫 1"
  shortBadge: string;           // e.g. "无尽8关" or "劫1"
  aiDifficulty: AIDifficulty;
  enemyHp: number;
  enemyShield: number;
  enemyBonusLineDamage: number;
  enemyRelicCount: number;
}

interface MainStagePreset {
  enemyTitle: string;
  aiDifficulty: AIDifficulty;
  enemyHp: number;
  enemyShield: number;
  enemyBonusLineDamage: number;
  enemyRelicCount: number;
}

const MAIN_STAGE_PRESETS: readonly MainStagePreset[] = [
  { enemyTitle: '初阶剑童', aiDifficulty: 'easy',   enemyHp: 26,  enemyShield: 2,  enemyBonusLineDamage: 0, enemyRelicCount: 0 },
  { enemyTitle: '谋士守擂', aiDifficulty: 'normal', enemyHp: 38,  enemyShield: 4,  enemyBonusLineDamage: 0, enemyRelicCount: 1 },
  { enemyTitle: '玄甲校尉', aiDifficulty: 'master', enemyHp: 54,  enemyShield: 8,  enemyBonusLineDamage: 1, enemyRelicCount: 1 },
  { enemyTitle: '霜华琴师', aiDifficulty: 'master', enemyHp: 74,  enemyShield: 10, enemyBonusLineDamage: 2, enemyRelicCount: 2 },
  { enemyTitle: '无双棋圣', aiDifficulty: 'master', enemyHp: 98,  enemyShield: 13, enemyBonusLineDamage: 3, enemyRelicCount: 2 },
  { enemyTitle: '破军战傀', aiDifficulty: 'master', enemyHp: 128, enemyShield: 16, enemyBonusLineDamage: 5, enemyRelicCount: 3 },
  { enemyTitle: '天劫弈尊', aiDifficulty: 'master', enemyHp: 164, enemyShield: 20, enemyBonusLineDamage: 7, enemyRelicCount: 3 },
  { enemyTitle: '太虚劫主', aiDifficulty: 'master', enemyHp: 210, enemyShield: 24, enemyBonusLineDamage: 9, enemyRelicCount: 4 },
];

export function formatEndlessStageName(stage: number): string {
  if (stage <= ENDLESS_MAIN_STAGES) return `第 ${stage} 关`;
  return `劫 ${stage - ENDLESS_MAIN_STAGES}`;
}

export function getEndlessStageMeta(stage: number): EndlessStageMeta {
  const safeStage = Math.max(1, Math.floor(stage));

  if (safeStage <= ENDLESS_MAIN_STAGES) {
    const preset = MAIN_STAGE_PRESETS[safeStage - 1];
    return {
      stage: safeStage,
      tribulation: 0,
      isBoss: safeStage === ENDLESS_MAIN_STAGES,
      isTribulation: false,
      enemyTitle: preset.enemyTitle,
      stageLabel: `第 ${safeStage} 关`,
      shortBadge: safeStage === ENDLESS_MAIN_STAGES ? '终局劫主' : `无尽${safeStage}关`,
      aiDifficulty: preset.aiDifficulty,
      enemyHp: preset.enemyHp,
      enemyShield: preset.enemyShield,
      enemyBonusLineDamage: preset.enemyBonusLineDamage,
      enemyRelicCount: preset.enemyRelicCount,
    };
  }

  // Balatro-style Exponential Tribulation Zone (劫 1 = Stage 9, 劫 2 = Stage 10, ...)
  const k = safeStage - ENDLESS_MAIN_STAGES;
  const base = MAIN_STAGE_PRESETS[ENDLESS_MAIN_STAGES - 1];
  const enemyHp = Math.round((base.enemyHp * Math.pow(1.58, k)) / 10) * 10;
  const enemyShield = Math.round(base.enemyShield * Math.pow(1.32, k));
  const enemyBonusLineDamage = Math.round(base.enemyBonusLineDamage * Math.pow(1.30, k));
  const enemyRelicCount = Math.min(8, base.enemyRelicCount + Math.floor(k / 2));

  return {
    stage: safeStage,
    tribulation: k,
    isBoss: true,
    isTribulation: true,
    enemyTitle: `太虚劫主·劫${k}`,
    stageLabel: `劫 ${k}`,
    shortBadge: `劫${k}`,
    aiDifficulty: 'master',
    enemyHp,
    enemyShield,
    enemyBonusLineDamage,
    enemyRelicCount,
  };
}

export function createEndlessStage1(boardSize: BoardSize, seed: number, playerName?: string): GameState {
  const meta = getEndlessStageMeta(1);
  return createInitialState({
    boardSize,
    startingHp: 32,
    seed,
    enableRelics: true,
    maxRelics: ALL_RELIC_IDS.length,
    endlessStage: 1,
    enemyStartingHp: meta.enemyHp,
    enemyStartingShield: meta.enemyShield,
    enemyBonusLineDamage: meta.enemyBonusLineDamage,
    enemyInitialRelics: [],
    blackName: playerName?.trim() || '闯关弈客',
    whiteName: `第1关·${meta.enemyTitle}`,
  });
}

/** Generate 3 post-stage rewards for Endless mode (balanced Relic + Offense + Defense choices). */
export function drawEndlessRewards(state: GameState, seed: number): EndlessReward[] {
  const rng = new SeededRng(seed);
  const me = state.players.black;
  const stage = state.config.endlessStage ?? 1;
  const enteringTribulation = stage >= ENDLESS_MAIN_STAGES;

  // Stages 1-3 offer up to 2 relics to kickstart builds; Stage 4+ offers 1 relic + 2 growth boons
  // so players always weigh Relics vs Offense vs Survival!
  const relicQuota = stage <= 3 ? 2 : 1;
  const unowned = drawRelicChoices(rng, me.relics, relicQuota);
  const rewards: EndlessReward[] = [];

  for (const rid of unowned) {
    const def = RELIC_DEFS[rid];
    rewards.push({
      id: `relic-${rid}`,
      kind: 'relic',
      relic: rid,
      title: def.name,
      glyph: def.glyph,
      tag: `秘宝 · ${def.tag}`,
      summary: def.summary,
      accentHex: def.accentHex,
    });
  }

  const intentGain = enteringTribulation ? 4 : stage >= 5 ? 3 : 2;
  const maxHpGain = enteringTribulation ? 24 : stage >= 5 ? 15 : 10;
  const healAmount = enteringTribulation ? 40 : stage >= 5 ? 26 : 18;
  const shieldGain = enteringTribulation ? 14 : stage >= 5 ? 9 : 6;
  const maxShieldGain = enteringTribulation ? 18 : stage >= 5 ? 10 : 6;

  const offenseBoons: EndlessReward[] = [
    {
      id: `sword-${stage}`,
      kind: 'sword_intent',
      amount: intentGain,
      title: '磨砺剑意',
      glyph: '剑',
      tag: '基础伤',
      summary: `连线基础伤害 +${intentGain}`,
      accentHex: '#e08e26',
    },
  ];

  if (enteringTribulation) {
    const curMult = Number((me.damageMultiplier ?? 1).toFixed(2));
    const nextMult = Number((curMult * 1.25).toFixed(2));
    offenseBoons.push({
      id: `mult-${stage}`,
      kind: 'damage_mult',
      factor: 1.25,
      title: '破劫锋芒',
      glyph: '锋',
      tag: '独立乘区',
      summary: `连线终伤 ×1.25（×${curMult} → ×${nextMult}）`,
      accentHex: '#d9534f',
    });
  }

  const defenseBoons: EndlessReward[] = [
    {
      id: `vital-${stage}`,
      kind: 'vitality',
      maxHpGain,
      healAmount,
      healPct: enteringTribulation ? 0.55 : undefined,
      title: '九转灵丹',
      glyph: '丹',
      tag: '体魄',
      summary: enteringTribulation
        ? `生命上限 +${maxHpGain}，回复 55% 生命`
        : `生命上限 +${maxHpGain}，回复 ${healAmount} 生命`,
      accentHex: '#2f9e6f',
    },
    {
      id: `fortify-${stage}`,
      kind: 'fortify',
      shieldGain,
      maxShieldGain,
      title: '玄铁金身',
      glyph: '甲',
      tag: '护盾',
      summary: `护盾上限 +${maxShieldGain}，每关开局 +${shieldGain} 盾`,
      accentHex: '#3b82c4',
    },
  ];

  const needed = Math.max(0, 3 - rewards.length);
  const shuffledOff = rng.shuffle(offenseBoons);
  const shuffledDef = rng.shuffle(defenseBoons);

  if (needed === 1) {
    const combined = rng.shuffle([...shuffledOff, ...shuffledDef]);
    rewards.push(combined[0]);
  } else if (needed === 2) {
    // Always guarantee 1 offense + 1 defense so players face a genuine risk/reward trade-off
    rewards.push(shuffledOff[0], shuffledDef[0]);
  } else if (needed >= 3) {
    // Full relic pool exhausted: guarantee both offense & defense diversity
    const picked: EndlessReward[] = [shuffledOff[0], shuffledDef[0]];
    const leftovers = rng.shuffle([...shuffledOff.slice(1), ...shuffledDef.slice(1)]);
    for (const item of leftovers) {
      if (picked.length >= 3) break;
      picked.push(item);
    }
    rewards.push(...picked);
  }

  return rewards.slice(0, 3);
}

/** Advance Endless mode into stage + 1 while carrying over player build, relics, HP, and chosen boon. */
export function advanceEndlessStage(
  prevState: GameState,
  reward: EndlessReward,
  nextSeed: number,
): { state: GameState; meta: EndlessStageMeta } {
  const nextStage = (prevState.config.endlessStage ?? 1) + 1;
  const meta = getEndlessStageMeta(nextStage);
  const rng = new SeededRng(nextSeed);

  const enemyRelics: RelicId[] =
    meta.enemyRelicCount > 0 ? drawRelicChoices(rng, [], meta.enemyRelicCount) : [];

  const fresh = createInitialState({
    boardSize: prevState.config.boardSize,
    startingHp: prevState.players.black.maxHp,
    seed: nextSeed,
    enableRelics: true,
    maxRelics: ALL_RELIC_IDS.length,
    endlessStage: nextStage,
    enemyStartingHp: meta.enemyHp,
    enemyStartingShield: meta.enemyShield,
    enemyBonusLineDamage: meta.enemyBonusLineDamage,
    enemyInitialRelics: enemyRelics,
    blackName: prevState.players.black.name,
    whiteName: meta.isTribulation ? `劫${meta.tribulation}·太虚劫主` : `第${nextStage}关·${meta.enemyTitle}`,
  });

  // Carry over player progression
  const prevMe = prevState.players.black;
  const nextMe = fresh.players.black;
  nextMe.maxHp = prevMe.maxHp;
  nextMe.maxShield = prevMe.maxShield;
  nextMe.relics = Array.from(new Set(prevMe.relics));
  nextMe.bonusLineDamage = prevMe.bonusLineDamage;
  nextMe.damageMultiplier = prevMe.damageMultiplier ?? 1;
  nextMe.startShieldBonus = prevMe.startShieldBonus;
  nextMe.stats = { ...prevMe.stats };

  // Between-stage recovery: heal 40% of max HP
  const stageRecover = Math.ceil(nextMe.maxHp * 0.4);
  nextMe.hp = Math.min(nextMe.maxHp, prevMe.hp + stageRecover);

  // Apply chosen reward
  if (reward.kind === 'relic') {
    if (!nextMe.relics.includes(reward.relic)) {
      nextMe.relics.push(reward.relic);
      if (reward.relic === 'longevity') {
        nextMe.maxHp += 6;
        nextMe.hp = Math.min(nextMe.maxHp, nextMe.hp + 6);
      } else if (reward.relic === 'aegis_vow') {
        nextMe.maxShield += 8;
      }
    }
  } else if (reward.kind === 'sword_intent') {
    nextMe.bonusLineDamage += reward.amount;
  } else if (reward.kind === 'damage_mult') {
    nextMe.damageMultiplier = Number((nextMe.damageMultiplier * reward.factor).toFixed(3));
  } else if (reward.kind === 'vitality') {
    nextMe.maxHp += reward.maxHpGain;
    const bonusHeal = Math.max(
      reward.healAmount,
      reward.healPct ? Math.ceil(nextMe.maxHp * reward.healPct) : 0,
    );
    nextMe.hp = Math.min(nextMe.maxHp, nextMe.hp + bonusHeal);
  } else if (reward.kind === 'fortify') {
    nextMe.maxShield += reward.maxShieldGain ?? reward.shieldGain;
    nextMe.startShieldBonus += reward.shieldGain;
  }

  // Apply starting shield bonus & hand slot capacity (e.g. if player owns qimen_slot)
  nextMe.shield = Math.min(
    nextMe.maxShield,
    nextMe.startShieldBonus + (nextMe.relics.includes('aegis_vow') ? 2 : 0),
  );
  const handRng = new SeededRng(fresh.rngState);
  while (nextMe.hand.length < getHandCap(nextMe)) {
    nextMe.hand.push(nextMe.nextStone);
    nextMe.nextStone = drawWeightedStone(handRng, nextMe, 1, true);
  }
  fresh.rngState = handRng.getState();

  fresh.log.push(`过关休整回复 +${stageRecover} HP，已择取【${reward.title}】！`);
  return { state: fresh, meta };
}
