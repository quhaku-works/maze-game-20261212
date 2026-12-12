import { drawMinimap, exploredPercent } from './fog-map.js';
import { cellCenter, drawLantern } from './render-maze.js';
import { MAX_LIGHT, scoreBreakdown, totalTime } from './tools.js';

export const INK = '#101a20';
export const PAPER = '#f7e5c8';
export const MUTED = '#b9c8c8';
export const GOLD = '#ffd18b';
export const LINE = '#47606a';
export const ICE = '#a6f6f4';

export function drawText(ctx, text, x, y, size = 20, color = PAPER, {
  align = 'left', weight = 600, family = 'monospace',
} = {}) {
  ctx.font = weight + ' ' + size + 'px ' + family;
  ctx.textBaseline = 'middle';
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(String(text), x, y);
}

export function drawRule(ctx, x, y, width, color = LINE) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, width, 1);
}

export function formatTime(seconds) {
  const tenths = Math.floor(seconds * 10 + 0.000001);
  const mins = Math.floor(tenths / 600);
  return mins + ':' + String(Math.floor(tenths / 10) % 60).padStart(2, '0') + '.' + tenths % 10;
}

export function drawHud(ctx, run, mode, muted) {
  const { maze, level } = run;
  ctx.fillStyle = INK;
  ctx.fillRect(0, 0, 1280, 63);
  drawLantern(ctx, 37, 31, 23);
  drawText(ctx, 'LANTERNFALL', 65, 32, 34, PAPER, { family: 'Georgia, serif', weight: 900 });
  drawText(ctx, level.biome.name.toUpperCase(), 371, 33, 22, level.biome.palette.accent);
  drawText(ctx, mode === 'daily' ? 'DAILY SEED' : 'LEVEL ' + level.id + ' / 120', 947, 33, 20, PAPER, { align: 'right' });
  drawText(ctx, maze.cols + ' × ' + maze.rows, 1099, 33, 20, MUTED, { align: 'right' });
  drawText(ctx, muted ? 'MUTED' : 'P PAUSE', 1252, 33, 20, MUTED, { align: 'right' });
  drawRule(ctx, 986, 65, 275, GOLD);
  ctx.fillStyle = '#182730';
  ctx.fillRect(986, 66, 275, 684);
  const x = 1005, right = 1242;
  drawText(ctx, 'TIME', x, 92, 22, MUTED);
  drawText(ctx, formatTime(totalTime(run)), x - 3, 135, 54, PAPER, { weight: 800 });
  drawRule(ctx, x, 170, 237);
  drawText(ctx, 'STEPS', x, 198, 20, MUTED);
  drawText(ctx, 'SCORE', right, 198, 20, MUTED, { align: 'right' });
  drawText(ctx, run.trail.length, x, 235, 42, PAPER);
  drawText(ctx, scoreBreakdown(run).total, right, 235, 42, PAPER, { align: 'right' });
  drawRule(ctx, x, 264, 237);
  drawText(ctx, 'LIGHT', x, 291, 22, GOLD);
  drawText(ctx, 'r=' + run.light.toFixed(1), right, 297, 37, GOLD, { align: 'right' });
  ctx.fillStyle = '#35404a';
  ctx.fillRect(x, 324, 237, 15);
  ctx.fillStyle = '#f3ad67';
  ctx.fillRect(x, 324, 237 * run.light / MAX_LIGHT, 15);
  ctx.fillStyle = '#ffd48e';
  ctx.fillRect(x, 324, 237 * run.light / MAX_LIGHT, 3);
  drawText(ctx, 'OIL RESERVE', x, 356, 20, MUTED);
  drawRule(ctx, x, 377, 237);
  drawText(ctx, 'TO EXIT', x, 410, 20, ICE);
  drawText(ctx, run.distance === null ? '—' : run.distance, right, 407, 38, ICE, { align: 'right' });
  drawText(ctx, run.distance === null ? 'ROUTE LOCKED' : 'CELLS', right, 439, 20, MUTED, { align: 'right' });
  drawRule(ctx, x, 459, 237);
  drawText(ctx, 'EXPLORED', x, 491, 20, MUTED);
  drawText(ctx, Math.round(exploredPercent(run)) + '%', right, 491, 37, PAPER, { align: 'right' });
  drawMinimap(ctx, run, x, 521, 237, 168);
  drawRule(ctx, x, 705, 237);
  drawText(ctx, 'KEYS ' + run.keys.size, x, 729, 20, GOLD);
  drawText(ctx, 'CHARGES ' + run.charges, right, 729, 20, GOLD, { align: 'right' });
}

export function drawTicker(ctx, label = '6 BIOMES x 20 LEVELS = 120 MAZES · 2 GENERATORS · DAILY SEED') {
  ctx.fillStyle = '#efd5ac';
  ctx.fillRect(0, 760, 1280, 40);
  drawRule(ctx, 0, 760, 1280, '#ffd69a');
  drawText(ctx, label, 640, 780, 22, '#29363a', { align: 'center', weight: 800 });
}

export function drawRunNotices(ctx, run, board) {
  for (const [notice, offset] of [[run.notice, 0], [run.penaltyNotice, 30]]) {
    if (!notice || notice.age >= 1.8) continue;
    const point = cellCenter(run.maze, board, notice.cell);
    const x = Math.max(138, Math.min(835, point.x));
    const y = Math.max(100 + offset, point.y - 34 - notice.age * 12) - offset;
    ctx.save();
    ctx.globalAlpha = Math.min(1, (1.8 - notice.age) * 2.8);
    const width = notice.text.length * 12.2 + 22;
    ctx.fillStyle = '#161e25';
    ctx.fillRect(x - width / 2, y - 13, width, 26);
    drawText(ctx, notice.text, x, y, 20, notice.color, { align: 'center' });
    ctx.restore();
  }
}
