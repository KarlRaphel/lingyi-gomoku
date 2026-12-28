import type { PlayerState, StoneDef, StoneKind } from '../types.ts';
import type { SeededRng } from '../rng.ts';

export const STONE_DEFS: Record<StoneKind, StoneDef> = {
  plain: {
    kind: 'plain',
    name: '素玉·凡子',
    shortName: '凡子',
    glyph: '素',
    tag: '攒灵气',
    rarity: 'common',
    weight: 30,
    timing: 'passive',
    summary: '未连线积 +1 灵气，满 5 灵气获 +2 护盾与 +1 重抽',
    detail: '基础玉子，沉稳铺盘。若落子未触发连线则积攒 1 点灵气；满 5 点时自动迸发，赋予 +2 护盾并充能 1 次免费重抽。',
    accentHex: '#8d8676',
  },
  bomb: {
    kind: 'bomb',
    name: '震雷·爆裂子',
    shortName: '爆裂',
    glyph: '爆',
    tag: '清 3×3',
    rarity: 'rare',
    weight: 11,
    timing: 'on_place',
    summary: '落子立即清空周围一格（3×3）所有敌我棋子',
    detail: '落子瞬间引爆自身周围 8 格内的所有敌我棋子（自身完好）。若周围有「磐石子」，则剥除其磐石护甲化为凡子。',
    accentHex: '#d9534f',
  },
  heal: {
    kind: 'heal',
    name: '青囊·汲血子',
    shortName: '汲血',
    glyph: '愈',
    tag: '连线 +5♥',
    rarity: 'rare',
    weight: 11,
    timing: 'on_line',
    summary: '形成连线后回复 5 HP（多连每多 1 线再 +2）',
    detail: '当此棋子参与形成连线时，为己方回复 5 点生命；若同时参与多条连线，每额外一条再回复 2 点。溢出治疗的 50% 转为护盾（单次最多 +4）。',
    accentHex: '#2f9e6f',
  },
  double: {
    kind: 'double',
    name: '无双·倍击子',
    shortName: '倍击',
    glyph: '倍',
    tag: '连线 ×2',
    rarity: 'rare',
    weight: 10,
    timing: 'on_line',
    summary: '形成连线后该线伤害 ×2（同线第 2 颗起 +0.5×）',
    detail: '核心爆发棋子。参与连线时令该条连线伤害翻倍（同线内第 2 颗起每颗叠加 +0.5×）。若位于双连交叉点，两条线均享翻倍！',
    accentHex: '#e08e26',
  },
  shield: {
    kind: 'shield',
    name: '金钟·玄盾子',
    shortName: '玄盾',
    glyph: '盾',
    tag: '+2/+6盾',
    rarity: 'rare',
    weight: 9,
    timing: 'both',
    summary: '落子 +2 护盾；形成连线再 +6 护盾',
    detail: '攻守兼备。落子立刻提供 2 点护盾，参与连线再提供 6 点护盾（默认上限 18），是硬扛对手双连爆发的关键。',
    accentHex: '#3b82c4',
  },
  pierce: {
    kind: 'pierce',
    name: '破军·穿甲子',
    shortName: '穿甲',
    glyph: '破',
    tag: '破盾 +3',
    rarity: 'epic',
    weight: 7,
    timing: 'on_line',
    summary: '形成连线无视敌方护盾，且该线基础伤害 +3',
    detail: '破防利刃。参与连线时令该条连线的所有伤害完全穿透护盾，直接扣减敌方生命并附加 +3 点穿透伤害。',
    accentHex: '#9b4dca',
  },
  freeze: {
    kind: 'freeze',
    name: '玄冰·霜冻子',
    shortName: '霜冻',
    glyph: '冰',
    tag: '冰封 2T',
    rarity: 'epic',
    weight: 6,
    timing: 'on_place',
    summary: '落子冻结十字相邻敌子 2 回合（冻结期间无法连线）',
    detail: '精准控场。落子立即冻结上下左右 4 格内的敌方棋子 2 个回合。被冻结棋子呈冰封态，期间完全无法参与任何连线判定。',
    accentHex: '#2ca9bc',
  },
  anchor: {
    kind: 'anchor',
    name: '镇岳·磐石子',
    shortName: '磐石',
    glyph: '磐',
    tag: '防爆留场',
    rarity: 'epic',
    weight: 6,
    timing: 'both',
    summary: '免疫爆裂与策反；连线消融后原地留存为凡子',
    detail: '稳固阵眼。免疫爆裂清场（受击仅褪为凡子）与贪狼策反；参与连线释放伤害后不会消散，而是留在棋盘化为 1 颗己方凡子继续铺势。',
    accentHex: '#8c6d46',
  },
  corrupt: {
    kind: 'corrupt',
    name: '噬魂·贪狼子',
    shortName: '贪狼',
    glyph: '噬',
    tag: '策反敌子',
    rarity: 'legendary',
    weight: 5,
    timing: 'on_place',
    summary: '落子策反十字相邻 1 颗非磐石敌子为己方凡子',
    detail: '奇兵逆转。落子时从上下左右 4 格内随机策反 1 颗非磐石敌方棋子，将其转化为己方凡子，瞬间化敌阵为己用甚至直接凑成五连！',
    accentHex: '#b8326a',
  },
  swift: {
    kind: 'swift',
    name: '神行·连星子',
    shortName: '连星',
    glyph: '迅',
    tag: '再落一子',
    rarity: 'legendary',
    weight: 5,
    timing: 'on_place',
    summary: '落子后本回合可再落 1 子（连动当手伤害 ×0.75）',
    detail: '疾电奇袭。落子后立即获得 1 次额外落子机会（不可连续触发两次神行）；额外落子若形成连线，伤害按 ×0.75 结算。',
    accentHex: '#c9a938',
  },
};

export const ALL_STONE_KINDS: readonly StoneKind[] = Object.keys(STONE_DEFS) as StoneKind[];

export function drawWeightedStone(
  rng: SeededRng,
  player: PlayerState,
  turn: number,
  isFirstPlayerEarly: boolean,
): StoneKind {
  const hasMusou = player.relics.includes('musou_seal');
  // Prevent hand flooding with 3 identical non-plain stones and block turn 1-2 swift for first player.
  const entries = ALL_STONE_KINDS.map((kind) => {
    let w = STONE_DEFS[kind].weight;
    if (kind === 'double' && hasMusou) w *= 2;
    if (kind === 'swift' && isFirstPlayerEarly && turn <= 2) w = 0;
    // Mild duplicate damping so hand feels varied and tactical.
    if (kind !== 'plain' && player.hand.includes(kind)) {
      w *= 0.45;
    }
    return { item: kind, weight: w };
  });
  return rng.pickWeighted(entries);
}
