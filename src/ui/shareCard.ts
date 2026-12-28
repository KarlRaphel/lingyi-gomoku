import {
  ENDLESS_MAIN_STAGES,
  formatEndlessStageName,
  RELIC_DEFS,
  STONE_DEFS,
  type GameMode,
  type GameState,
  type PlayerId,
} from '../engine/index.ts';
import type { EndlessRecord, ThemeMode } from '../store/gameStore.ts';
import { APP_VERSION } from '../pwa/registerPwa.ts';

export interface ShareCardOptions {
  game: GameState;
  mode: GameMode;
  humanSide: PlayerId;
  endlessRecord: EndlessRecord;
  theme: ThemeMode;
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

/** Pure offline local Canvas renderer for a rice-paper / ink-jade battle report card. */
export async function renderBattleReportCard(opts: ShareCardOptions): Promise<Blob> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch { /* ignore */ }
  }

  const { game, mode, humanSide, endlessRecord, theme } = opts;
  const dark = theme === 'dark';

  const W = 750;
  const H = 1040;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  const palette = dark
    ? {
        bgTop: '#0b1c16',
        bgBot: '#06110d',
        cardBg: 'rgba(18, 42, 34, 0.86)',
        ink: '#f1ead7',
        inkSoft: '#9ab0a3',
        gold: '#d9b562',
        goldLine: 'rgba(217, 181, 98, 0.34)',
        accent: '#39a888',
        boardBg1: '#193128',
        boardBg2: '#10211b',
        boardGrid: 'rgba(217, 181, 98, 0.32)',
      }
    : {
        bgTop: '#f7f1e3',
        bgBot: '#e7ddc6',
        cardBg: 'rgba(255, 252, 244, 0.86)',
        ink: '#262014',
        inkSoft: '#736851',
        gold: '#a98232',
        goldLine: 'rgba(154, 122, 56, 0.32)',
        accent: '#246c58',
        boardBg1: '#eedcb2',
        boardBg2: '#ddc490',
        boardGrid: 'rgba(68, 49, 19, 0.45)',
      };

  const serif = '"Noto Serif SC", "Songti SC", serif';
  const sans = 'system-ui, -apple-system, "PingFang SC", sans-serif';

  // Background gradient
  const bgGrad = ctx.createLinearGradient(0, 0, W, H);
  bgGrad.addColorStop(0, palette.bgTop);
  bgGrad.addColorStop(1, palette.bgBot);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  // Compass watermark
  ctx.save();
  ctx.strokeStyle = palette.goldLine;
  ctx.globalAlpha = 0.35;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(W / 2, 280, 220, 0, Math.PI * 2);
  ctx.stroke();
  ctx.translate(W / 2, 280);
  ctx.rotate(Math.PI / 4);
  ctx.strokeRect(-155, -155, 310, 310);
  ctx.restore();

  // Outer double gilt frame
  roundRectPath(ctx, 26, 26, W - 52, H - 52, 32);
  ctx.strokeStyle = palette.goldLine;
  ctx.lineWidth = 2;
  ctx.stroke();
  roundRectPath(ctx, 36, 36, W - 72, H - 72, 26);
  ctx.strokeStyle = palette.goldLine;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Header brand + mode pill
  const stage = game.config.endlessStage ?? 1;
  const stageText = formatEndlessStageName(stage);
  const modeLabel =
    mode === 'endless'
      ? `无尽闯关 · ${stageText}`
      : mode === 'pvp'
        ? `本地双人 · ${game.config.boardSize}路`
        : `单机人机 · ${game.config.boardSize}路`;

  ctx.textAlign = 'center';
  ctx.fillStyle = palette.gold;
  ctx.font = `700 22px ${serif}`;
  ctx.fillText('灵 弈 · 战 绩 录', W / 2, 86);

  // Mode badge pill
  ctx.font = `600 18px ${sans}`;
  const pillW = ctx.measureText(modeLabel).width + 44;
  roundRectPath(ctx, W / 2 - pillW / 2, 102, pillW, 34, 17);
  ctx.fillStyle = dark ? 'rgba(217, 181, 98, 0.16)' : 'rgba(169, 130, 50, 0.14)';
  ctx.fill();
  ctx.fillStyle = palette.gold;
  ctx.fillText(modeLabel, W / 2, 125);

  // Subject player & hero title
  const focusSide: PlayerId = mode === 'endless' ? 'black' : mode === 'ai' ? humanSide : (game.winner ?? 'black');
  const me = game.players[focusSide];
  const won = game.winner === focusSide;

  let headline = '';
  let subline = '';
  if (mode === 'endless') {
    const bestLabel = formatEndlessStageName(Math.max(stage, endlessRecord.bestStage));
    if (won) {
      headline =
        stage === ENDLESS_MAIN_STAGES
          ? '八关通关 · 斩破劫主！'
          : `${stageText}告捷！`;
      subline = `${me.name} · 历史最高${bestLabel} · 第 ${game.turn} 手`;
    } else {
      headline = `止步无尽 · ${stageText}`;
      subline = `${me.name} · 历史最高${formatEndlessStageName(Math.max(1, endlessRecord.bestStage))} · 第 ${game.turn} 手终局`;
    }
  } else {
    headline = game.winner ? `${game.players[game.winner].name} 胜` : '棋局复盘';
    subline = `第 ${game.turn} 手终结 · ${game.players.black.name} vs ${game.players.white.name}`;
  }

  ctx.fillStyle = palette.ink;
  ctx.font = `900 44px ${serif}`;
  ctx.fillText(headline, W / 2, 198);

  ctx.fillStyle = palette.inkSoft;
  ctx.font = `500 19px ${sans}`;
  ctx.fillText(subline, W / 2, 232);

  // Miniature final board rendering
  const boardBox = 310;
  const bx = (W - boardBox) / 2;
  const by = 258;
  const bGrad = ctx.createRadialGradient(bx + 90, by + 70, 20, bx + boardBox / 2, by + boardBox / 2, boardBox * 0.72);
  bGrad.addColorStop(0, palette.boardBg1);
  bGrad.addColorStop(1, palette.boardBg2);
  roundRectPath(ctx, bx, by, boardBox, boardBox, 18);
  ctx.fillStyle = bGrad;
  ctx.fill();
  ctx.strokeStyle = palette.goldLine;
  ctx.lineWidth = 2;
  ctx.stroke();

  const N = game.config.boardSize;
  const pad = 20;
  const cellSpan = (boardBox - pad * 2) / (N - 1);
  ctx.strokeStyle = palette.boardGrid;
  ctx.lineWidth = 1;
  for (let i = 0; i < N; i++) {
    const p = pad + i * cellSpan;
    ctx.beginPath();
    ctx.moveTo(bx + pad, by + p);
    ctx.lineTo(bx + boardBox - pad, by + p);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(bx + p, by + pad);
    ctx.lineTo(bx + p, by + boardBox - pad);
    ctx.stroke();
  }

  const stoneR = Math.max(4.5, cellSpan * 0.43);
  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N; c++) {
      const cell = game.board[r][c];
      if (!cell) continue;
      const cx = bx + pad + c * cellSpan;
      const cy = by + pad + r * cellSpan;
      ctx.beginPath();
      ctx.arc(cx, cy, stoneR, 0, Math.PI * 2);
      if (cell.owner === 'black') {
        ctx.fillStyle = '#18201d';
        ctx.fill();
      } else {
        ctx.fillStyle = '#faf5e8';
        ctx.fill();
        ctx.strokeStyle = 'rgba(40,32,20,0.28)';
        ctx.lineWidth = 0.8;
        ctx.stroke();
      }
      if (cell.kind !== 'plain') {
        ctx.beginPath();
        ctx.arc(cx, cy, stoneR * 0.42, 0, Math.PI * 2);
        ctx.fillStyle = STONE_DEFS[cell.kind].accentHex;
        ctx.fill();
      }
      if (game.lastMove && game.lastMove.coord.r === r && game.lastMove.coord.c === c) {
        ctx.beginPath();
        ctx.arc(cx, cy, stoneR + 2.5, 0, Math.PI * 2);
        ctx.strokeStyle = '#e5b84b';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
    }
  }

  // 4-cell KPI Stat Grid
  const multVal = Number((me.damageMultiplier ?? 1).toFixed(2));
  const kpis = [
    { label: '最高单次爆发', value: `${me.stats.maxSingleHit}`, unit: '伤' },
    { label: '累计总伤害', value: `${me.stats.damageDealt}`, unit: 'HP' },
    { label: '连线 / 最高多连', value: `${me.stats.linesFormed} / ${me.stats.maxMultiLine}连`, unit: '' },
    {
      label: multVal > 1 ? '剑意 / 破劫锋芒' : '累计消子 / 剑意',
      value: multVal > 1 ? `+${me.bonusLineDamage} / ×${multVal}` : `${me.stats.stonesCleared} / +${me.bonusLineDamage}`,
      unit: '',
    },
  ];

  const gx = 60;
  const gy = 594;
  const gw = (W - 120 - 16) / 2;
  const gh = 86;

  kpis.forEach((k, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const x = gx + col * (gw + 16);
    const y = gy + row * (gh + 14);
    roundRectPath(ctx, x, y, gw, gh, 18);
    ctx.fillStyle = palette.cardBg;
    ctx.fill();
    ctx.strokeStyle = palette.goldLine;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = palette.inkSoft;
    ctx.font = `500 16px ${sans}`;
    ctx.fillText(k.label, x + 20, y + 30);

    ctx.fillStyle = idx === 0 ? palette.gold : palette.ink;
    ctx.font = `900 28px ${serif}`;
    ctx.fillText(`${k.value}${k.unit ? ` ${k.unit}` : ''}`, x + 20, y + 66);
  });

  // Relics section
  const ry = 796;
  roundRectPath(ctx, 60, ry, W - 120, 146, 20);
  ctx.fillStyle = palette.cardBg;
  ctx.fill();
  ctx.strokeStyle = palette.goldLine;
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = palette.inkSoft;
  ctx.font = `600 16px ${sans}`;
  ctx.fillText(`本局构筑秘宝（${me.relics.length} 件）`, 82, ry + 32);

  if (me.relics.length === 0) {
    ctx.fillStyle = palette.inkSoft;
    ctx.font = `500 17px ${sans}`;
    ctx.fillText('无秘宝纯弈对决', 82, ry + 84);
  } else {
    let cx = 82;
    let cy = ry + 52;
    const maxPerRow = 4;
    const shown = me.relics.slice(0, 8);
    const chipW = (W - 164 - 10 * (maxPerRow - 1)) / maxPerRow;
    shown.forEach((rid, i) => {
      const def = RELIC_DEFS[rid];
      const col = i % maxPerRow;
      const row = Math.floor(i / maxPerRow);
      const px = cx + col * (chipW + 10);
      const py = cy + row * 40;
      roundRectPath(ctx, px, py, chipW, 32, 10);
      ctx.fillStyle = `${def.accentHex}24`;
      ctx.fill();
      ctx.strokeStyle = `${def.accentHex}66`;
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle = def.accentHex;
      ctx.font = `700 15px ${serif}`;
      ctx.fillText(def.glyph, px + 10, py + 21);

      ctx.fillStyle = palette.ink;
      ctx.font = `600 14px ${sans}`;
      ctx.fillText(def.name, px + 32, py + 21);
    });
    if (me.relics.length > 8) {
      ctx.textAlign = 'right';
      ctx.fillStyle = palette.gold;
      ctx.font = `600 14px ${sans}`;
      ctx.fillText(`+${me.relics.length - 8} 件`, W - 82, ry + 32);
    }
  }

  // Footer
  ctx.textAlign = 'center';
  ctx.fillStyle = palette.inkSoft;
  ctx.font = `500 16px ${sans}`;
  ctx.fillText(`game.599600.xyz/gomoku · 灵弈 ${APP_VERSION} · 纯离线策略五子棋`, W / 2, H - 54);

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Canvas export failed'));
    }, 'image/png');
  });
}
