import { BIOMES } from './biomes.js';
import { LEVELS, levelFor } from './levels.js';
import { generateMaze } from './maze-gen.js';
import { drawLantern, drawMazeThumbnail } from './render-maze.js';
import { GOLD, ICE, INK, LINE, MUTED, PAPER, drawRule, drawText, drawTicker, formatTime } from './hud.js';
import { exploredPercent } from './fog-map.js';
import { escapeGrade, scoreBreakdown, totalTime } from './tools.js';

const THUMBNAILS = new Map();
const TITLE_MAZES = BIOMES.map((_, i) => generateMaze(13, 8, 97 + i * 14, i % 2 ? 'prim' : 'backtracker'));

export function drawTitleBiomeMontage(ctx, ui) {
  paintAtlasPaper(ctx);
  drawRule(ctx, 40, 50, 1200, '#5d767e');
  drawText(ctx, 'A TORCHLIT MAZE', 42, 28, 20, GOLD);
  drawText(ctx, 'SIX BIOMES   /   120 LEVELS', 1238, 28, 20, MUTED, { align: 'right' });
  drawTitleLantern(ctx, 1083, 168);
  drawText(ctx, 'LANTERNFALL', 34, 169, 117, PAPER, { weight: 900, family: 'Georgia, serif' });
  drawText(ctx, 'Your torchlight is your map. Light radius fills it, oil detours keep it wide, and wrong turns cost +5s.',
    45, 289, 23, GOLD, { weight: 700, family: 'Georgia, serif' });
  const buttons = [
    { x: 44, y: 345, w: 253, h: 55, label: 'CAMPAIGN', action: 'ladder', primary: true },
    { x: 309, y: 345, w: 244, h: 55, label: 'DAILY SEED', action: 'daily' },
  ];
  buttons.forEach(button => drawButton(ctx, button, ui.pointer));
  const cleared = Object.keys(ui.save.bests).length;
  const best = Math.min(...Object.values(ui.save.bests));
  drawText(ctx, cleared + ' / 120 CLEARED', 1237, 358, 22, PAPER, { align: 'right' });
  drawText(ctx, Number.isFinite(best) ? 'FASTEST  ' + formatTime(best) : 'BEST TIME  —', 1237, 386, 20, MUTED, { align: 'right' });
  drawRule(ctx, 44, 425, 1193);
  BIOMES.forEach((biome, i) => {
    const x = 44 + i * 201;
    ctx.fillStyle = '#192830';
    ctx.fillRect(x, 448, 188, 235);
    ctx.fillStyle = biome.palette.edge;
    ctx.fillRect(x, 448, 188, 139);
    drawMazeThumbnail(ctx, TITLE_MAZES[i], biome.palette, x + 6, 454, 176, 127);
    ctx.fillStyle = biome.palette.accent;
    ctx.fillRect(x, 587, 188, 3);
    drawText(ctx, biome.name, x + 11, 612, 25, PAPER, { family: 'Georgia, serif', weight: 700 });
    const lines = wrapTrait(biome.trait);
    lines.forEach((line, index) => drawText(ctx, line, x + 11, 643 + 20 * index, 17, biome.palette.accent));
  });
  drawText(ctx, 'WASD / ARROWS / CLICK  MOVE     SPACE  BREAK     R  RESTART     P  PAUSE     M  MUTE',
    640, 721, 20, MUTED, { align: 'center' });
  drawTicker(ctx);
  return buttons;
}

function wrapTrait(trait) {
  if (trait.length <= 17) return [trait];
  const words = trait.split(' ');
  const midpoint = Math.ceil(words.length / 2);
  return [words.slice(0, midpoint).join(' '), words.slice(midpoint).join(' ')];
}

function paintAtlasPaper(ctx) {
  ctx.fillStyle = INK;
  ctx.fillRect(0, 0, 1280, 800);
  ctx.strokeStyle = '#263740';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 20; x < 1280; x += 24) {
    for (let y = 10; y < 760; y += 24) {
      ctx.moveTo(x, y);
      ctx.lineTo(x + 2, y);
    }
  }
  ctx.stroke();
}

function drawTitleLantern(ctx, x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = '#635f51';
  ctx.lineWidth = 1;
  for (const radius of [68, 95, 111]) {
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, 2 * Math.PI);
    ctx.stroke();
  }
  for (let tick = 0; tick < 24; tick++) {
    const angle = tick * Math.PI / 12;
    const r = tick % 6 === 0 ? 119 : 104;
    ctx.beginPath();
    ctx.moveTo(Math.cos(angle) * 96, Math.sin(angle) * 96);
    ctx.lineTo(Math.cos(angle) * r, Math.sin(angle) * r);
    ctx.stroke();
  }
  drawLantern(ctx, 0, -2, 110);
  ctx.restore();
}

export function drawLevelLadder(ctx, ui) {
  paintAtlasPaper(ctx);
  drawText(ctx, 'CAMPAIGN', 36, 62, 65, PAPER, { family: 'Georgia, serif', weight: 900 });
  drawText(ctx, Object.keys(ui.save.bests).length + ' / 120 CLEARED', 1020, 68, 26, GOLD, { align: 'right' });
  const buttons = [{ x: 1061, y: 41, w: 182, h: 49, label: 'TITLE', action: 'title' }];
  drawRule(ctx, 36, 111, 1207);
  BIOMES.forEach((biome, i) => {
    const y = 131 + i * 89;
    ctx.fillStyle = '#1a2830';
    ctx.fillRect(36, y, 1208, 79);
    ctx.fillStyle = biome.palette.stone;
    ctx.fillRect(36, y, 3, 79);
    drawText(ctx, biome.name, 51, y + 26, 25, PAPER, { family: 'Georgia, serif' });
    const clear = LEVELS.slice(i * 20, i * 20 + 20).filter(level => ui.save.bests[level.id] !== undefined).length;
    drawText(ctx, clear + ' / 20', 51, y + 54, 17, biome.palette.accent);
    for (let rung = 0; rung < 20; rung++) {
      const level = LEVELS[i * 20 + rung];
      const x = 207 + rung * 51.5;
      const locked = level.id > ui.save.unlocked;
      drawLadderTile(ctx, ui, level, x, y, locked);
      buttons.push({ x, y, w: 49, h: 77, action: 'select', id: level.id });
    }
  });
  const selected = levelFor(ui.selected);
  drawText(ctx, 'LEVEL ' + selected.id + '  /  ' + selected.biome.name.toUpperCase(), 36, 698, 25, GOLD);
  const locked = selected.id > ui.save.unlocked;
  const best = ui.save.bests[selected.id];
  const detail = locked ? '  ·  LOCKED' : best !== undefined ? '  ·  BEST ' + formatTime(best) : '  ·  READY';
  drawText(ctx, selected.cols + ' × ' + selected.rows + '  ·  ' + selected.algorithm.toUpperCase() + detail, 37, 730, 20, MUTED);
  if (!locked) buttons.push({ x: 981, y: 684, w: 262, h: 57, label: 'ENTER LEVEL', action: 'start', primary: true });
  buttons.filter(button => button.label).forEach(button => drawButton(ctx, button, ui.pointer));
  drawTicker(ctx, 'SELECT A MAZE   ·   CLEAR IT TO UNLOCK THE NEXT LEVEL');
  return buttons;
}

function drawLadderTile(ctx, ui, level, x, y, locked) {
  const selected = level.id === ui.selected;
  const cleared = ui.save.bests[level.id] !== undefined;
  ctx.fillStyle = selected ? '#edca93' : locked ? '#142029' : '#293c43';
  ctx.fillRect(x, y + 2, 49, 75);
  if (!locked) {
    if (!THUMBNAILS.has(level.id)) {
      THUMBNAILS.set(level.id, generateMaze(7, 5, level.seed, level.algorithm));
    }
    const accent = level.biome.palette.accent;
    drawMazeThumbnail(ctx, THUMBNAILS.get(level.id), { edge: '#10202a', stone: accent, accent },
      x + 3, y + 21, 43, 32);
  }
  drawText(ctx, level.id, x + 24.5, y + 13, 15, selected ? INK : locked ? MUTED : GOLD, { align: 'center' });
  drawText(ctx, level.cols + '×' + level.rows, x + 24.5, y + 65, 13, selected ? INK : MUTED, { align: 'center' });
  if (locked) drawLock(ctx, x + 25, y + 37);
  if (cleared) {
    ctx.fillStyle = '#c0dec1';
    ctx.fillRect(x + 41, y + 6, 4, 4);
  }
}

function drawLock(ctx, x, y) {
  ctx.fillStyle = '#0c151d';
  ctx.fillRect(x - 8, y - 7, 16, 15);
  ctx.strokeStyle = '#b2c1c5';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(x, y - 1, 3, Math.PI, 0);
  ctx.stroke();
  ctx.fillStyle = '#b2c1c5';
  ctx.fillRect(x - 4, y - 1, 8, 6);
}

export function drawGoalScreen(ctx, run, result, ui, mode) {
  ctx.fillStyle = '#091217a6';
  ctx.fillRect(0, 63, 1280, 697);
  const x = 122, y = 105, w = 680, h = 603;
  ctx.fillStyle = '#172630';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, h);
  drawText(ctx, 'ESCAPED', x + 30, 179, 79, PAPER, { family: 'Georgia, serif', weight: 900 });
  const best = result.previous === undefined
    ? 'FIRST CLEAR' : result.diff < 0
      ? 'NEW BEST  −' + Math.abs(result.diff).toFixed(1) + 's'
      : '+' + result.diff.toFixed(1) + 's FROM BEST';
  drawText(ctx, best, x + 34, 243, 29, GOLD);
  drawGradeMedal(ctx, 710, 194, escapeGrade(run));
  drawRule(ctx, x + 32, 286, w - 64);
  const stats = [
    ['TIME', formatTime(totalTime(run))], ['STEPS', run.trail.length],
    ['WRONG TURNS', run.wrongTurns], ['EXPLORED', Math.round(exploredPercent(run)) + '%'],
  ];
  stats.forEach(([label, value], i) => {
    const column = x + 34 + i * 156;
    drawText(ctx, label, column, 312, 19, MUTED);
    drawText(ctx, value, column, 351, 36, PAPER);
  });
  drawRule(ctx, x + 32, 386, w - 64);
  const score = scoreBreakdown(run);
  const breakdown = [
    ['SURVEY', '+' + score.survey], ['PACE', '+' + score.pace],
    ['ESCAPE', '+' + score.escape], ['BIOME', '×' + score.multiplier],
  ];
  breakdown.forEach(([label, value], i) => {
    drawText(ctx, label, x + 36, 414 + 36 * i, 20, MUTED);
    drawText(ctx, value, x + 261, 414 + 36 * i, 24, PAPER, { align: 'right' });
  });
  ctx.fillStyle = '#293941';
  ctx.fillRect(x + 294, 402, 354, 132);
  drawText(ctx, 'FINAL SCORE', x + 471, 432, 20, GOLD, { align: 'center' });
  drawText(ctx, score.total, x + 471, 482, 59, PAPER, { align: 'center' });
  const buttons = [
    { x: x + 32, y: 623, w: 190, h: 51, label: 'RETRY', action: 'retry' },
    { x: x + 234, y: 623, w: 195, h: 51, label: 'TITLE', action: 'title' },
    { x: x + 441, y: 623, w: 207, h: 51, label: mode === 'daily' ? 'CAMPAIGN' : 'LEVELS', action: 'ladder', primary: true },
  ];
  buttons.forEach(button => drawButton(ctx, button, ui.pointer));
  return buttons;
}

function drawGradeMedal(ctx, x, y, grade) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = '#20343d';
  ctx.strokeStyle = ICE;
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let point = 0; point < 8; point++) {
    const angle = (point + 0.5) * Math.PI / 4;
    ctx.lineTo(Math.cos(angle) * 66, Math.sin(angle) * 66);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  drawText(ctx, 'GRADE', 0, -29, 17, ICE, { align: 'center' });
  drawText(ctx, grade, 0, 15, 68, PAPER, { family: 'Georgia, serif', align: 'center' });
  ctx.restore();
}

export function drawPauseScreen(ctx, muted, pointer) {
  ctx.fillStyle = '#081117cc';
  ctx.fillRect(0, 0, 1280, 760);
  ctx.fillStyle = '#182a32';
  ctx.fillRect(370, 225, 540, 330);
  ctx.strokeStyle = GOLD;
  ctx.strokeRect(370.5, 225.5, 539, 329);
  drawText(ctx, 'PAUSED', 640, 298, 72, PAPER, { align: 'center', family: 'Georgia, serif' });
  const buttons = [
    { x: 411, y: 354, w: 220, h: 59, label: 'RESUME', action: 'pause', primary: true },
    { x: 649, y: 354, w: 220, h: 59, label: 'RESTART', action: 'retry' },
    { x: 411, y: 428, w: 220, h: 59, label: 'TITLE', action: 'title' },
    { x: 649, y: 428, w: 220, h: 59, label: muted ? 'UNMUTE' : 'MUTE', action: 'mute' },
  ];
  buttons.forEach(button => drawButton(ctx, button, pointer));
  return buttons;
}

export function hitsButton(button, x, y) {
  return x >= button.x && x < button.x + button.w && y >= button.y && y < button.y + button.h;
}

function drawButton(ctx, button, pointer) {
  const { x, y, w, h, label, primary } = button;
  const hover = pointer && hitsButton(button, pointer.x, pointer.y);
  ctx.fillStyle = primary ? hover ? '#ffe7bd' : '#efd2a3' : hover ? '#334953' : '#20333d';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = primary ? '#ffd38d' : '#6c8490';
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  drawText(ctx, label, x + w / 2, y + h / 2, 22, primary ? INK : PAPER, { align: 'center', weight: 800 });
}
