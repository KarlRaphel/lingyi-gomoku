import type { RelicDef, RelicId } from '../types.ts';
import type { SeededRng } from '../rng.ts';

export const RELIC_DEFS: Record<RelicId, RelicDef> = {
  combo_array: {
    id: 'combo_array',
    name: '连环阵',
    glyph: '阵',
    tag: '多连爆发',
    summary: '多线连击指数底数由 1.5 升至 1.8（双连 1.8×、三连 3.24×）',
    accentHex: '#e08e26',
  },
  aftershock: {
    id: 'aftershock',
    name: '震雷余烬',
    glyph: '烬',
    tag: '爆裂流',
    summary: '爆裂子每清除 1 颗敌方棋子，直接对敌方造成 1 点震荡伤害',
    accentHex: '#d9534f',
  },
  longevity: {
    id: 'longevity',
    name: '长生玉简',
    glyph: '寿',
    tag: '续航流',
    summary: '立即提升生命上限 +6 并回复 6 HP；之后所有回血效果额外 +2',
    accentHex: '#2f9e6f',
  },
  musou_seal: {
    id: 'musou_seal',
    name: '无双印玺',
    glyph: '玺',
    tag: '暴击流',
    summary: '倍击子抽取权重翻倍，且含倍击子的连线基础伤害额外 +2',
    accentHex: '#c9a938',
  },
  aegis_vow: {
    id: 'aegis_vow',
    name: '不动明王',
    glyph: '御',
    tag: '护盾流',
    summary: '护盾上限 +8；每回合开始若护盾低于 4，自动回复 1 点护盾',
    accentHex: '#3b82c4',
  },
  last_stand: {
    id: 'last_stand',
    name: '破釜沉舟',
    glyph: '绝',
    tag: '绝境反杀',
    summary: '当己方生命 ≤ 40%（至少 12 HP）时，所有连线最终伤害提升 +35%',
    accentHex: '#b8326a',
  },
  qimen_slot: {
    id: 'qimen_slot',
    name: '奇门遁甲',
    glyph: '筹',
    tag: '战术扩充',
    summary: '手牌棋子槽由 2 格扩充至 3 格，立即补抽 1 颗棋子',
    accentHex: '#5c6bc0',
  },
  frost_nova: {
    id: 'frost_nova',
    name: '霜华漫天',
    glyph: '霜',
    tag: '冰控流',
    summary: '霜冻子冻结范围扩至 3×3（8 格），敌子解冻时每颗造成 1 点寒伤',
    accentHex: '#2ca9bc',
  },
  stone_seed: {
    id: 'stone_seed',
    name: '聚石成山',
    glyph: '岳',
    tag: '铺场流',
    summary: '每次连线消融后，你本手落下的那颗位置原地保留为 1 颗凡子',
    accentHex: '#8c6d46',
  },
  bloodlust: {
    id: 'bloodlust',
    name: '嗜血狂潮',
    glyph: '噬',
    tag: '吸血进攻',
    summary: '每次造成连线生命伤害后，回复实伤 20% 的生命（单次上限 35% 最大生命）',
    accentHex: '#a93a2c',
  },
  quick_mind: {
    id: 'quick_mind',
    name: '灵机一动',
    glyph: '机',
    tag: '运转滤牌',
    summary: '重抽冷却由 4 回合缩至 2 回合，且每次重抽额外获得 +2 护盾',
    accentHex: '#276f5c',
  },
  heart_piercer: {
    id: 'heart_piercer',
    name: '绝命穿心',
    glyph: '锋',
    tag: '破甲流',
    summary: '穿甲子额外 +4 穿透伤害，且你的所有连线有 30% 伤害无视护盾',
    accentHex: '#9b4dca',
  },
};

export const ALL_RELIC_IDS: readonly RelicId[] = Object.keys(RELIC_DEFS) as RelicId[];

export function drawRelicChoices(rng: SeededRng, owned: readonly RelicId[], count = 3): RelicId[] {
  const pool = ALL_RELIC_IDS.filter((id) => !owned.includes(id));
  if (pool.length <= count) return pool;
  return rng.shuffle(pool).slice(0, count);
}
