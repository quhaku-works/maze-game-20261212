export const DIRECTIONS = [
  { x: 0, y: -1 }, { x: 1, y: 0 }, { x: 0, y: 1 }, { x: -1, y: 0 },
];

export function seededRng(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let bits = Math.imul(state ^ (state >>> 15), state | 1);
    bits ^= bits + Math.imul(bits ^ (bits >>> 7), bits | 61);
    return ((bits ^ (bits >>> 14)) >>> 0) / 4294967296;
  };
}

export function adjacentCell(maze, cell, direction) {
  if (cell < 0 || cell >= maze.walls.length || !DIRECTIONS[direction]) return -1;
  const x = cell % maze.cols + DIRECTIONS[direction].x;
  const y = Math.floor(cell / maze.cols) + DIRECTIONS[direction].y;
  return x >= 0 && y >= 0 && x < maze.cols && y < maze.rows ? y * maze.cols + x : -1;
}

export function directionBetween(maze, from, to) {
  return DIRECTIONS.findIndex((_, direction) => adjacentCell(maze, from, direction) === to);
}

export function edgeId(a, b) {
  return Math.min(a, b) + ':' + Math.max(a, b);
}

export function openWall(maze, from, to) {
  const direction = directionBetween(maze, from, to);
  if (direction < 0) return;
  maze.walls[from] &= ~(1 << direction);
  maze.walls[to] &= ~(1 << ((direction + 2) % 4));
}

export function generateMaze(cols, rows, seed, algorithm = 'backtracker') {
  const maze = {
    cols, rows, start: 0, exit: cols * rows - 1, seed, algorithm,
    walls: new Uint8Array(cols * rows).fill(15),
    doors: new Map(), cracks: new Set(), pickups: new Map(), warps: new Map(),
  };
  const rng = seededRng(seed);
  const visited = new Uint8Array(maze.walls.length);
  visited[maze.start] = 1;
  if (algorithm === 'prim') carvePrim(maze, rng, visited);
  else carveBacktracker(maze, rng, visited);
  return maze;
}

// The stack implements recursive backtracking without depending on the JS stack limit.
function carveBacktracker(maze, rng, visited) {
  const stack = [maze.start];
  while (stack.length) {
    const from = stack.at(-1);
    const next = DIRECTIONS.map((_, d) => adjacentCell(maze, from, d))
      .filter(cell => cell >= 0 && !visited[cell]);
    if (!next.length) {
      stack.pop();
      continue;
    }
    const to = next[Math.floor(rng() * next.length)];
    openWall(maze, from, to);
    visited[to] = 1;
    stack.push(to);
  }
}

function carvePrim(maze, rng, visited) {
  const frontier = [];
  function addFrontier(from) {
    for (let d = 0; d < 4; d++) {
      const to = adjacentCell(maze, from, d);
      if (to >= 0 && !visited[to]) frontier.push([from, to]);
    }
  }
  addFrontier(maze.start);
  while (frontier.length) {
    const index = Math.floor(rng() * frontier.length);
    const [from, to] = frontier[index];
    frontier[index] = frontier.at(-1);
    frontier.pop();
    if (visited[to]) continue;
    openWall(maze, from, to);
    visited[to] = 1;
    addFrontier(to);
  }
}

export function passageOpen(maze, from, to, doors = 'open') {
  if (to < 0) return false;
  const direction = directionBetween(maze, from, to);
  if (direction < 0 || (maze.walls[from] & (1 << direction))) return false;
  const door = maze.doors.get(edgeId(from, to));
  return !door || door.open || doors === 'ignore' || doors.has?.(door.id) === true;
}

export function shortestPathCells(maze, start, goal, { doors = 'open', warp = true } = {}) {
  if (start < 0 || goal < 0 || start >= maze.walls.length || goal >= maze.walls.length) return [];
  const search = searchCells(maze, start, doors, warp, goal);
  if (search.distance[goal] < 0) return [];
  const path = [];
  for (let cell = goal; cell >= 0; cell = search.previous[cell]) path.push(cell);
  return path.reverse();
}

function searchCells(maze, start, doors, warp, goal = -1) {
  const previous = new Int32Array(maze.walls.length).fill(-1);
  const distance = new Int32Array(maze.walls.length).fill(-1);
  const queue = [start];
  distance[start] = 0;
  for (let i = 0; i < queue.length; i++) {
    const from = queue[i];
    if (from === goal) break;
    for (let d = 0; d < 4; d++) {
      const step = adjacentCell(maze, from, d);
      if (!passageOpen(maze, from, step, doors)) continue;
      const to = warp ? maze.warps.get(step) ?? step : step;
      if (distance[to] >= 0) continue;
      distance[to] = distance[from] + 1;
      previous[to] = from;
      queue.push(to);
    }
  }
  return { distance, previous };
}

export function placeKeyAndDoor(maze, count, rng, positions = null) {
  const solution = shortestPathCells(maze, maze.start, maze.exit);
  const spine = new Set(solution);
  count = Math.min(count, Math.floor((solution.length - 1) / 4));
  let regionStart = maze.start;
  let regionStartIndex = 0;
  for (let id = 0; id < count; id++) {
    const fraction = positions?.[id] ?? (id + 1) / (count + 1.4);
    const index = Math.floor((solution.length - 1) * fraction);
    const from = solution[index], to = solution[index + 1];
    const door = { id, from, to, open: false };
    maze.doors.set(edgeId(from, to), door);
    const { distance } = searchCells(maze, regionStart, 'open', false);
    const target = Math.max(2, Math.floor((index - regionStartIndex) * 0.62));
    const candidates = Array.from(distance.keys()).filter(cell =>
      distance[cell] >= 1 && !spine.has(cell) && !maze.pickups.has(cell),
    );
    const ranked = candidates.map(cell => ({
      cell, cost: Math.abs(distance[cell] - target) + rng() * 2,
    })).sort((a, b) => a.cost - b.cost);
    const key = ranked[0]?.cell ?? solution[Math.max(regionStartIndex, index - 2)];
    door.key = key;
    maze.pickups.set(key, { type: 'key', id });
    regionStart = to;
    regionStartIndex = index + 1;
  }
}

export function placePickups(maze, level, rng) {
  const solution = shortestPathCells(maze, maze.start, maze.exit, { doors: 'ignore' });
  const spine = new Set(solution);
  const reserved = new Set([maze.start, maze.exit]);
  for (const door of maze.doors.values()) {
    reserved.add(door.from);
    reserved.add(door.to);
  }
  const free = Array.from(maze.walls.keys()).filter(cell => !reserved.has(cell) && !maze.pickups.has(cell));
  for (let i = free.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [free[i], free[j]] = [free[j], free[i]];
  }
  for (const cell of free.splice(0, Math.min(24, Math.ceil(spine.size / 8)))) {
    maze.pickups.set(cell, { type: 'oil' });
  }
  const oilOnRoute = solution.filter(cell => !reserved.has(cell) && !maze.pickups.has(cell));
  for (let i = 6; i < oilOnRoute.length; i += 12) {
    const cell = oilOnRoute[i];
    maze.pickups.set(cell, { type: 'oil' });
    free.splice(free.indexOf(cell), 1);
  }
  for (const cell of free.splice(0, level.oil)) maze.pickups.set(cell, { type: 'oil' });
  for (const cell of free.splice(0, 2 + Math.floor(level.rung / 7))) {
    maze.pickups.set(cell, { type: 'charge' });
  }

  const branches = free.filter(cell => !spine.has(cell) && deadEnd(maze, cell));
  for (let pair = 0; pair < level.warps && branches.length >= 2; pair++) {
    const a = branches.pop(), b = branches.pop();
    maze.warps.set(a, b);
    maze.warps.set(b, a);
  }
  const crackEdges = [];
  for (const from of maze.walls.keys()) {
    for (const d of [1, 2]) {
      const to = adjacentCell(maze, from, d);
      if (to >= 0 && (maze.walls[from] & (1 << d))) {
        crackEdges.push({ id: edgeId(from, to), order: rng() });
      }
    }
  }
  crackEdges.sort((a, b) => a.order - b.order);
  maze.cracks = new Set(crackEdges.slice(0, level.cracks).map(edge => edge.id));
}

export function deadEnd(maze, cell) {
  return [7, 11, 13, 14].includes(maze.walls[cell]);
}
