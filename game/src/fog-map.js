export function revealAroundPlayer(run) {
  const { maze, visible, revealed, light } = run;
  let originX = run.cell % maze.cols;
  let originY = Math.floor(run.cell / maze.cols);
  if (run.motion) {
    originX += (run.motion.to % maze.cols - originX) * run.motion.progress;
    originY += (Math.floor(run.motion.to / maze.cols) - originY) * run.motion.progress;
  }
  visible.fill(0);
  for (let y = Math.max(0, Math.ceil(originY - light)); y <= Math.min(maze.rows - 1, Math.floor(originY + light)); y++) {
    for (let x = Math.max(0, Math.ceil(originX - light)); x <= Math.min(maze.cols - 1, Math.floor(originX + light)); x++) {
      if (Math.hypot(x - originX, y - originY) > light) continue;
      const cell = y * maze.cols + x;
      visible[cell] = 1;
      if (!revealed[cell]) {
        revealed[cell] = 1;
        run.revealedCount++;
      }
    }
  }
}

export function exploredPercent(run) {
  return run.revealedCount * 100 / run.maze.walls.length;
}

export function drawMinimap(ctx, run, x, y, width, height) {
  const { maze, revealed } = run;
  const cellSize = Math.min(width / maze.cols, height / maze.rows);
  const left = x + (width - maze.cols * cellSize) / 2;
  const top = y + (height - maze.rows * cellSize) / 2;
  ctx.fillStyle = '#0c151c';
  ctx.fillRect(x, y, width, height);
  for (const cell of revealed.keys()) {
    const col = cell % maze.cols, row = Math.floor(cell / maze.cols);
    const cellX = Math.round(left + col * cellSize);
    const cellY = Math.round(top + row * cellSize);
    const endX = Math.round(left + (col + 1) * cellSize);
    const endY = Math.round(top + (row + 1) * cellSize);
    const cellWidth = endX - cellX, cellHeight = endY - cellY;
    ctx.fillStyle = revealed[cell] ? '#8baeb5' : '#16242f';
    ctx.fillRect(cellX, cellY, cellWidth, cellHeight);
    const walls = maze.walls[cell];
    ctx.fillStyle = revealed[cell] ? '#526f79' : '#0c151c';
    // Inset each edge so a wall never paints into an unrevealed neighbor.
    if (walls & 1) ctx.fillRect(cellX, cellY, cellWidth, 1);
    if (walls & 2) ctx.fillRect(endX - 1, cellY, 1, cellHeight);
    if (walls & 4) ctx.fillRect(cellX, endY - 1, cellWidth, 1);
    if (walls & 8) ctx.fillRect(cellX, cellY, 1, cellHeight);
  }
  ctx.save();
  ctx.strokeStyle = '#14202a';
  ctx.lineWidth = 2;
  for (const [cell, color] of [[maze.exit, '#99ffff'], [run.cell, '#ffe084']]) {
    const cellX = left + (cell % maze.cols + 0.5) * cellSize;
    const cellY = top + (Math.floor(cell / maze.cols) + 0.5) * cellSize;
    ctx.beginPath();
    ctx.arc(cellX, cellY, Math.min(5, cellSize * 0.44), 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}
