import { adjacentCell, edgeId } from './maze-gen.js';
import { isSlipperyCell } from './biomes.js';

const WARM = '#ffd086';
const AQUA = '#a5fffa';
const FOG_WALL = { ember: '#3e4f5d', crystal: '#435665', abyss: '#2f3d4f' };

export function boardLayout(maze) {
  const size = Math.min(928 / maze.cols, 672 / maze.rows);
  const width = size * maze.cols, height = size * maze.rows;
  return { x: 30 + (928 - width) / 2, y: 72 + (672 - height) / 2, width, height, size };
}

export function cellCenter(maze, board, cell) {
  return {
    x: board.x + (cell % maze.cols + 0.5) * board.size,
    y: board.y + (Math.floor(cell / maze.cols) + 0.5) * board.size,
  };
}

export function drawMaze(ctx, run, board) {
  const { maze, level, revealed, visible } = run;
  const { palette } = level.biome;
  const fogFloor = level.biome.prop === 'abyss' ? '#141f2c' : '#16222e';
  const size = board.size;
  ctx.fillStyle = '#0a1219';
  ctx.fillRect(18, 64, 952, 688);
  ctx.strokeStyle = '#42606a';
  ctx.lineWidth = 1;
  ctx.strokeRect(18.5, 64.5, 951, 687);
  ctx.save();
  ctx.beginPath();
  ctx.rect(board.x - 4, board.y - 4, board.width + 8, board.height + 8);
  ctx.clip();
  for (const cell of maze.walls.keys()) {
    const { x, y } = cellCenter(maze, board, cell);
    ctx.fillStyle = revealed[cell] ? '#121e28' : fogFloor;
    ctx.fillRect(x - size / 2, y - size / 2, size + 0.5, size + 0.5);
    if (!revealed[cell]) {
      ctx.fillStyle = '#223440';
      ctx.fillRect(x - 0.7, y - 0.7, 1.4, 1.4);
      continue;
    }
    ctx.globalAlpha = visible[cell] ? 0.88 : level.biome.memory || 0.6;
    ctx.fillStyle = palette.floor;
    ctx.fillRect(x - size / 2, y - size / 2, size + 0.5, size + 0.5);
    drawGroundMarks(ctx, x, y, size, cell, maze, level.biome);
    ctx.globalAlpha = 1;
  }
  for (const cell of maze.walls.keys()) {
    for (let d = 0; d < 4; d++) {
      if (!(maze.walls[cell] & (1 << d))) continue;
      const neighbor = adjacentCell(maze, cell, d);
      if (neighbor >= 0 && (d === 0 || d === 3)) continue;
      const lit = visible[cell] || visible[neighbor];
      const memory = revealed[cell] || revealed[neighbor];
      const { x, y } = cellCenter(maze, board, cell);
      const horizontal = d % 2 === 0;
      const wallX = horizontal ? x - size / 2 : x + (d === 3 ? -1 : 1) * size / 2;
      const wallY = horizontal ? y + (d === 0 ? -1 : 1) * size / 2 : y - size / 2;
      drawStoneWall(ctx, wallX, wallY, size, horizontal, lit, memory, level.biome);
      if (memory && maze.cracks.has(edgeId(cell, neighbor))) {
        drawCrack(ctx, wallX, wallY, size, horizontal, palette.accent);
      }
    }
  }
  for (const door of maze.doors.values()) {
    if (revealed[door.from] || revealed[door.to]) drawDoor(ctx, maze, board, door);
  }
  drawTorchGlow(ctx, run, board);
  ctx.restore();
}

function drawGroundMarks(ctx, x, y, size, cell, maze, biome) {
  if (biome.slide ? !isSlipperyCell(maze, cell) : (cell * 17 + 9) % 11 > 4) return;
  ctx.save();
  ctx.translate(x + size * (((cell * 13) % 7) - 3) / 16, y + size * 0.19);
  ctx.strokeStyle = biome.palette.edge;
  ctx.fillStyle = biome.palette.accent;
  ctx.lineWidth = 1;
  ctx.beginPath();
  switch (biome.prop) {
    case 'ice':
      ctx.strokeStyle = '#d8f8f6';
      ctx.moveTo(-7, 2); ctx.lineTo(3, -5);
      ctx.moveTo(-2, 4); ctx.lineTo(8, -3);
      break;
    case 'ember':
      ctx.fillRect(-2, -2, 3, 2); ctx.fillRect(4, 2, 2, 2);
      break;
    case 'moss':
      ctx.moveTo(-5, 1); ctx.quadraticCurveTo(0, -11, 4, 0); ctx.lineTo(0, 3); ctx.closePath();
      ctx.fill();
      break;
    case 'crystal':
      ctx.moveTo(-5, 0); ctx.lineTo(0, -7); ctx.lineTo(5, -1); ctx.lineTo(1, 3); ctx.closePath();
      break;
    case 'sand':
      ctx.moveTo(-6, 0); ctx.quadraticCurveTo(0, -6, 7, -2);
      ctx.moveTo(-6, 3); ctx.quadraticCurveTo(0, -3, 7, 1);
      break;
    case 'abyss':
      ctx.fillRect(-2, -2, 2, 2); ctx.fillRect(5, 0, 1, 1);
      break;
  }
  ctx.stroke();
  ctx.restore();
}

function drawStoneWall(ctx, x, y, size, horizontal, lit, memory, biome) {
  ctx.save();
  ctx.translate(x, y);
  if (!horizontal) ctx.transform(0, 1, 1, 0, 0, 0);
  ctx.fillStyle = memory ? '#1a2830' : '#0e1720';
  ctx.fillRect(-1, -2, size + 2, 8);
  if (memory) {
    if (!lit) ctx.globalAlpha = biome.memory || 0.6;
    ctx.fillStyle = biome.palette.edge;
    ctx.fillRect(-1, -2, size + 2, 6);
    ctx.fillStyle = biome.palette.stone;
    ctx.fillRect(-1, -3, size + 2, 3);
    ctx.fillStyle = '#263a45';
    ctx.fillRect(size * 0.64, -3, 1, 4);
  } else {
    ctx.fillStyle = FOG_WALL[biome.prop] || '#465c6b';
    ctx.fillRect(-1, -2, size + 2, 3);
  }
  ctx.restore();
}

function drawCrack(ctx, x, y, size, horizontal, color) {
  ctx.save();
  ctx.translate(x, y);
  if (!horizontal) ctx.transform(0, 1, 1, 0, 0, 0);
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(size * 0.3, -2);
  ctx.lineTo(size * 0.44, 3);
  ctx.lineTo(size * 0.55, -4);
  ctx.lineTo(size * 0.67, 2);
  ctx.stroke();
  ctx.restore();
}

function drawDoor(ctx, maze, board, door) {
  const a = cellCenter(maze, board, door.from), b = cellCenter(maze, board, door.to);
  const size = board.size;
  ctx.save();
  ctx.translate((a.x + b.x) / 2, (a.y + b.y) / 2);
  if (a.y === b.y) ctx.rotate(Math.PI / 2);
  if (door.open) {
    ctx.strokeStyle = '#c09466';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-size * 0.42, 0);
    ctx.lineTo(size * 0.42, 0);
    ctx.stroke();
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(side * size * 0.42, 0);
      ctx.rotate(-side * Math.PI / 7);
      const width = size * 0.20;
      const height = size * 0.47;
      ctx.fillStyle = '#48271d';
      ctx.fillRect(-width / 2, -height, width, height);
      ctx.strokeStyle = '#ffbd70';
      ctx.strokeRect(-width / 2, -height, width, height);
      ctx.fillStyle = '#fff1be';
      ctx.fillRect(-width / 3, -height * 0.68, width * 2 / 3, 2);
      ctx.fillRect(-2, -2, 4, 4);
      ctx.restore();
    }
    ctx.restore();
    return;
  }
  ctx.fillStyle = '#332421';
  ctx.fillRect(-size / 2, -5, size, 10);
  ctx.fillStyle = '#ffc276';
  const length = size * 0.48;
  ctx.fillRect(-size / 2, -3, length, 5);
  ctx.fillRect(size / 2 - length, -3, length, 5);
  ctx.fillRect(-3, -5, 6, 10);
  ctx.restore();
}

function drawTorchGlow(ctx, run, board) {
  const { x, y } = playerCenter(run, board);
  const radius = run.light * board.size;
  const glow = ctx.createRadialGradient(x, y, 0, x, y, radius);
  glow.addColorStop(0, '#ffcb7085');
  glow.addColorStop(0.3, '#ffb75c50');
  glow.addColorStop(0.76, '#ffbc7929');
  glow.addColorStop(1, '#ffbc7900');
  ctx.fillStyle = glow;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

export function drawTrail(ctx, run, board) {
  ctx.save();
  ctx.strokeStyle = '#29211de0';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  const start = cellCenter(run.maze, board, run.maze.start);
  ctx.moveTo(start.x, start.y);
  run.trail.forEach((cell, index) => {
    const { x, y } = cellCenter(run.maze, board, cell);
    if (run.warpSteps.has(index)) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  if (run.motion) {
    const { x, y } = playerCenter(run, board);
    ctx.lineTo(x, y);
  }
  ctx.lineWidth = 7;
  ctx.stroke();
  ctx.strokeStyle = '#ffce86ef';
  ctx.lineWidth = 3.1;
  ctx.stroke();
  ctx.restore();
}

function playerCenter(run, board) {
  const from = cellCenter(run.maze, board, run.cell);
  if (!run.motion) return from;
  const to = cellCenter(run.maze, board, run.motion.to);
  const t = run.motion.progress;
  return { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t };
}

export function drawPlayer(ctx, run, board) {
  const { x, y } = playerCenter(run, board);
  const size = board.size;
  drawLantern(ctx, x, y + size * 0.06, size * 1.08);
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, size * 0.68, 0, Math.PI * 2);
  ctx.strokeStyle = '#5c3525';
  ctx.lineWidth = 7;
  ctx.stroke();
  ctx.strokeStyle = '#ffe9a5';
  ctx.lineWidth = 3.5;
  ctx.shadowColor = '#ffb65a';
  ctx.shadowBlur = 10;
  ctx.stroke();
  ctx.restore();
}

export function drawLantern(ctx, x, y, size) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 20, size / 20);
  const halo = ctx.createRadialGradient(0, 0, 4, 0, 0, 24);
  halo.addColorStop(0, '#ffe4a1dd');
  halo.addColorStop(0.46, '#ffc06c88');
  halo.addColorStop(1, '#ffb35500');
  ctx.fillStyle = halo;
  ctx.fillRect(-24, -24, 48, 48);
  ctx.strokeStyle = '#42251d';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, -10, 4.5, Math.PI, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#412922';
  ctx.beginPath();
  ctx.moveTo(-8, -8); ctx.lineTo(8, -8); ctx.lineTo(10, 10); ctx.lineTo(-10, 10);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fff1ae';
  ctx.fillRect(-6, -5, 12, 12);
  ctx.fillStyle = '#ffb454';
  ctx.fillRect(-6, 3, 12, 4);
  ctx.fillStyle = '#613523';
  ctx.fillRect(-1, -6, 2, 14);
  ctx.fillRect(-10, 9, 20, 3);
  ctx.restore();
}

export function drawExit(ctx, run, board) {
  const { x, y } = cellCenter(run.maze, board, run.maze.exit);
  const radius = board.size * 0.36;
  drawPortal(ctx, x, y, radius, AQUA, true);
  ctx.save();
  ctx.font = 'bold 27px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const labelX = x - (run.maze.exit % run.maze.cols === run.maze.cols - 1 ? 15 : 0);
  ctx.fillStyle = '#0d222a';
  ctx.fillRect(labelX - 39, y - radius - 31, 78, 29);
  ctx.fillStyle = AQUA;
  ctx.fillText('EXIT', labelX, y - radius - 17);
  ctx.restore();
}

function drawPortal(ctx, x, y, radius, color, strong) {
  const glowRadius = radius * (strong ? 1.32 : 2.1);
  const halo = ctx.createRadialGradient(x, y, 2, x, y, glowRadius);
  halo.addColorStop(0, color + '99');
  halo.addColorStop(strong ? 0.7 : 0.5, color + (strong ? '70' : '18'));
  halo.addColorStop(1, color + '00');
  ctx.fillStyle = halo;
  ctx.fillRect(x - glowRadius, y - glowRadius, glowRadius * 2, glowRadius * 2);
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = color;
  ctx.lineWidth = strong ? 3 : 2;
  ctx.beginPath();
  ctx.ellipse(0, 0, radius * (strong ? 0.91 : 0.76), radius, -0.16, 0, Math.PI * 2);
  ctx.stroke();
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = color;
  ctx.fillRect(-radius / 4, -radius / 4, radius / 2, radius / 2);
  ctx.restore();
}

export function drawPickups(ctx, run, board) {
  const { maze, revealed, visible } = run;
  for (const [cell, item] of maze.pickups) {
    if (!revealed[cell]) continue;
    const { x, y } = cellCenter(maze, board, cell);
    ctx.save();
    ctx.globalAlpha = visible[cell] ? 1 : 0.67;
    if (item.type === 'key') drawKeyIcon(ctx, x, y, board.size * 0.58);
    else if (item.type === 'oil') drawOil(ctx, x, y, board.size * (item.featured ? 1.03 : 0.76));
    else drawCharge(ctx, x, y, board.size);
    ctx.restore();
  }
  for (const cell of maze.warps.keys()) {
    if (!revealed[cell]) continue;
    const { x, y } = cellCenter(maze, board, cell);
    drawPortal(ctx, x, y, board.size * 0.28, '#e2b4fa', false);
  }
}

export function drawKeyIcon(ctx, x, y, size) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 20, size / 20);
  ctx.strokeStyle = '#43291e';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(-5, 0, 4, 0, Math.PI * 2);
  ctx.moveTo(-1, 0); ctx.lineTo(9, 0); ctx.lineTo(9, 4);
  ctx.moveTo(5, 0); ctx.lineTo(5, 3);
  ctx.stroke();
  ctx.strokeStyle = WARM;
  ctx.lineWidth = 2.8;
  ctx.stroke();
  ctx.restore();
}

function drawOil(ctx, x, y, size) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 20, size / 20);
  ctx.beginPath();
  ctx.moveTo(-3, -7);
  ctx.lineTo(3, -7);
  ctx.lineTo(3, -4);
  ctx.quadraticCurveTo(7.5, -3, 7.5, 2);
  ctx.quadraticCurveTo(7.5, 9, 0, 9);
  ctx.quadraticCurveTo(-7.5, 9, -7.5, 2);
  ctx.quadraticCurveTo(-7.5, -3, -3, -4);
  ctx.closePath();
  ctx.fillStyle = '#ff9c47';
  ctx.fill();
  ctx.strokeStyle = '#462717';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#ffe1a5';
  ctx.fillRect(-4, -10, 8, 3);
  ctx.fillRect(-4, 0, 2, 5);
  ctx.restore();
}

function drawCharge(ctx, x, y, size) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = '#302820';
  ctx.fillRect(-size * 0.18, -size * 0.18, size * 0.36, size * 0.36);
  ctx.fillStyle = '#fff3cf';
  ctx.fillRect(-size * 0.1, -size * 0.1, size * 0.2, size * 0.2);
  ctx.restore();
}

export function drawDoorCallout(ctx, run, board) {
  if (!run.lastDoor) return;
  const a = cellCenter(run.maze, board, run.lastDoor.from);
  const b = cellCenter(run.maze, board, run.lastDoor.to);
  const x = (a.x + b.x) / 2, y = (a.y + b.y) / 2;
  const sign = x > board.x + board.width - 170 ? -1 : 1;
  const up = y < board.y + 90 ? 1 : -1;
  const keyX = x + sign * 68, keyY = y + up * 56;
  ctx.save();
  ctx.strokeStyle = WARM;
  ctx.lineWidth = 2.5;
  ctx.setLineDash([2, 6]);
  ctx.beginPath();
  ctx.moveTo(keyX, keyY); ctx.lineTo(x + sign * 12, keyY); ctx.lineTo(x, y);
  ctx.stroke();
  ctx.setLineDash([]);
  const plateX = sign > 0 ? keyX - 18 : keyX - 134;
  ctx.fillStyle = '#1d2227';
  ctx.fillRect(plateX, keyY - 17, 152, 34);
  ctx.strokeRect(plateX + 0.5, keyY - 16.5, 151, 33);
  drawKeyIcon(ctx, plateX + 18, keyY, 23);
  ctx.fillStyle = WARM;
  ctx.font = 'bold 20px monospace';
  ctx.textBaseline = 'middle';
  ctx.fillText('DOOR OPEN', plateX + 34, keyY);
  ctx.restore();
}

export function drawMazeThumbnail(ctx, maze, palette, x, y, width, height) {
  const step = Math.min(width / maze.cols, height / maze.rows);
  const left = x + (width - maze.cols * step) / 2, top = y + (height - maze.rows * step) / 2;
  ctx.fillStyle = palette.edge;
  ctx.fillRect(left, top, maze.cols * step, maze.rows * step);
  ctx.strokeStyle = palette.stone;
  ctx.lineWidth = Math.max(0.55, step * 0.14);
  ctx.beginPath();
  for (const cell of maze.walls.keys()) {
    const cx = left + (cell % maze.cols) * step, cy = top + Math.floor(cell / maze.cols) * step;
    if (maze.walls[cell] & 1) { ctx.moveTo(cx, cy); ctx.lineTo(cx + step, cy); }
    if (maze.walls[cell] & 8) { ctx.moveTo(cx, cy); ctx.lineTo(cx, cy + step); }
  }
  ctx.rect(left, top, maze.cols * step, maze.rows * step);
  ctx.stroke();
  ctx.fillStyle = palette.accent;
  ctx.fillRect(left, top, step, step);
  ctx.fillRect(left + (maze.cols - 1) * step, top + (maze.rows - 1) * step, step, step);
}
