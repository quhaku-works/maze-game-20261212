import assert from 'node:assert/strict';
import test from 'node:test';
import { dailyLevel, LEVELS } from '../src/levels.js';
import {
  adjacentCell, edgeId, generateMaze, passageOpen, placeKeyAndDoor, placePickups, seededRng, shortestPathCells,
} from '../src/maze-gen.js';
import { exploredPercent, revealAroundPlayer } from '../src/fog-map.js';
import { boardLayout, cellCenter } from '../src/render-maze.js';
import { arriveAtCell, breakCrackedWall, drainTorch, refillTorch, totalTime, tryOpenDoor } from '../src/tools.js';

test('Both generators produce distinct, deterministic, fully connected mazes', () => {
  const layouts = [];
  for (const algorithm of ['backtracker', 'prim']) {
    const maze = generateMaze(29, 21, 7, algorithm);
    assert.deepEqual(maze, generateMaze(29, 21, 7, algorithm));
    assert.notDeepEqual(maze.walls, generateMaze(29, 21, 8, algorithm).walls);
    for (const cell of maze.walls.keys()) {
      assert.ok(shortestPathCells(maze, maze.start, cell).length);
      for (let d = 0; d < 4; d++) {
        const next = adjacentCell(maze, cell, d);
        assert.equal(passageOpen(maze, cell, next), passageOpen(maze, next, cell));
      }
    }
    layouts.push(maze.walls);
  }
  assert.notDeepEqual(layouts[0], layouts[1]);
});

test('All 120 campaign mazes have reachable keys and a path through every unlocked door', () => {
  assert.equal(LEVELS.length, 120);
  const counts = new Map();
  for (const level of LEVELS) {
    counts.set(level.biome.name, (counts.get(level.biome.name) ?? 0) + 1);
    const maze = generateMaze(level.cols, level.rows, level.seed, level.algorithm);
    const rng = seededRng(level.seed ^ 0x8df24a93);
    placeKeyAndDoor(maze, level.doors, rng);
    placePickups(maze, level, rng);
    assert.equal(maze.doors.size, level.doors);
    assert.equal(maze.warps.size, level.warps * 2);
    assert.deepEqual([...maze.warps].map(([a, b]) => maze.warps.get(b) === a), [...maze.warps].map(() => true));
    assert.deepEqual(shortestPathCells(maze, maze.start, maze.exit, { warp: false }), []);
    for (const door of maze.doors.values()) {
      assert.ok(shortestPathCells(maze, maze.start, door.key).length,
        'key before door ' + door.id + ' in level ' + level.id);
      assert.equal(maze.pickups.get(door.key).id, door.id);
      door.open = true;
    }
    assert.ok(shortestPathCells(maze, maze.start, maze.exit).length);
  }
  assert.deepEqual([...counts.values()], [20, 20, 20, 20, 20, 20]);
});

test('Daily layouts repeat for the same UTC date and change with the date', () => {
  const date = '2026-12-12';
  const level = dailyLevel(date);
  const layout = spec => generateMaze(spec.cols, spec.rows, spec.seed, spec.algorithm).walls;
  assert.deepEqual(layout(level), layout(dailyLevel(date)));
  assert.notDeepEqual(layout(level), layout(dailyLevel('2026-12-13')));
});

test('Opening an edge spends its key or charge and reveals a route', () => {
  const level = LEVELS[0];
  const maze = generateMaze(level.cols, level.rows, level.seed, level.algorithm);
  placeKeyAndDoor(maze, 1, seededRng(level.seed));
  const door = [...maze.doors.values()][0];
  const run = { maze, level, cell: door.from, keys: new Set(), sound() {}, charges: 1 };
  assert.equal(tryOpenDoor(run, door.from, door.to), false);
  run.keys.add(door.id);
  assert.equal(tryOpenDoor(run, door.from, door.to), true);
  assert.equal(run.keys.size, 0);
  const facing = [0, 1, 2, 3].find(d => {
    const next = adjacentCell(maze, run.cell, d);
    return next >= 0 && !passageOpen(maze, run.cell, next);
  });
  const next = adjacentCell(maze, run.cell, facing);
  const crack = edgeId(run.cell, next);
  maze.cracks.add(crack);
  run.facing = facing;
  breakCrackedWall(run);
  assert.equal(run.charges, 0);
  assert.equal(maze.cracks.has(crack), false);
  assert.equal(passageOpen(maze, run.cell, next), true);
});

test('Light expands revealed area and an entered dead end adds five seconds', () => {
  const maze = generateMaze(3, 2, 4);
  maze.walls.set([13, 1, 7, 15, 8, 7]);
  const run = {
    maze, level: LEVELS[0], sound() {}, cell: 0, light: 1.7, seconds: 10,
    wrongTurns: 0, trail: [], warpSteps: new Set(), revealedCount: 0,
    revealed: new Uint8Array(6), visible: new Uint8Array(6),
  };
  revealAroundPlayer(run);
  const percent = exploredPercent(run);
  drainTorch(run, 1);
  assert.ok(run.light < 1.7);
  refillTorch(run);
  revealAroundPlayer(run);
  assert.ok(exploredPercent(run) > percent);
  run.cell = 1;
  arriveAtCell(run, 2);
  assert.equal(run.wrongTurns, 1);
  assert.equal(totalTime(run), 15);
  assert.equal(run.penaltyNotice.text, '+5s WRONG TURN');
});

test('Each shot renders one deterministic frame with its required readouts', async () => {
  const expected = {
    cover: ['TIME', 'STEPS', 'SCORE', 'LIGHT', 'TO EXIT', 'EXPLORED', 'EXIT', 'DOOR OPEN', 'KEYS 0'],
    goal: ['ESCAPED', 'GRADE', 'WRONG TURNS', 'NEW BEST  −4.2s', 'FINAL SCORE'],
    ladder: ['CAMPAIGN', '47 / 120 CLEARED', 'LEVEL 48  /  MOSSWAKE', 'ENTER LEVEL'],
    biomes: ['LANTERNFALL', 'CAMPAIGN', 'DAILY SEED', 'Frostvault', 'The Abyss'],
  };
  for (const [shot, labels] of Object.entries(expected)) {
    const scene = await loadGame('?shot=' + shot + '&seed=7', shot);
    for (const label of labels) assert.ok(scene.labels.includes(label), shot + ' draws ' + label);
    assert.equal(scene.frames.length, 0);
    if (shot === 'cover') {
      assert.equal(scene.labels.filter(label => label === 'DOOR OPEN').length, 1);
      const radius = Number(scene.labels.find(label => label.startsWith('r=')).slice(2));
      assert.ok(radius > 4);
      assert.equal(scene.radii[0], 32 * radius);
      assert.notEqual(scene.labels[scene.labels.indexOf('TO EXIT') + 1], '—');
    }
    const repeat = await loadGame('?shot=' + shot + '&seed=7', shot + '-repeat');
    assert.deepEqual(scene.labels, repeat.labels);
  }
});

test('Campaign can be played from title to goal using the keyboard and mouse', async () => {
  const scene = await loadGame('', 'campaign');
  scene.advance(1);
  assert.ok(scene.labels.includes('DAILY SEED'));
  scene.press('Enter');
  scene.advance(1);
  assert.ok(scene.labels.includes('LEVEL 1  /  FROSTVAULT'));
  scene.press('Enter');
  scene.advance(1);
  assert.ok(scene.labels.includes('ROUTE LOCKED'));
  scene.press('ArrowUp');
  scene.advance(6);
  assert.equal(scene.labels[scene.labels.lastIndexOf('SCORE') + 1], '0');
  scene.press('p');
  scene.advance(1);
  assert.ok(scene.labels.includes('PAUSED'));
  scene.press('m');
  scene.advance(1);
  assert.ok(scene.labels.includes('UNMUTE'));
  scene.press('p');
  scene.advance(1);

  const level = LEVELS[0];
  const maze = generateMaze(level.cols, level.rows, level.seed, level.algorithm);
  placeKeyAndDoor(maze, level.doors, seededRng(level.seed ^ 0x8df24a93));
  const door = [...maze.doors.values()][0];
  const board = boardLayout(maze);
  scene.click(cellCenter(maze, board, door.key));
  scene.advance(2 * shortestPathCells(maze, maze.start, door.key).length + 4);
  assert.equal(scene.labels[scene.labels.lastIndexOf('KEYS 1')], 'KEYS 1');
  scene.click(cellCenter(maze, board, maze.exit));
  scene.advance(2 * shortestPathCells(maze, door.key, maze.exit, { doors: 'ignore' }).length + 4);
  assert.ok(scene.labels.includes('ESCAPED'));
  const save = JSON.parse(scene.storage.get('lanternfall-save-v1'));
  assert.equal(save.unlocked, 2);
  assert.ok(save.bests[1] > 0);
  assert.equal(save.muted, true);
});

async function loadGame(search, instance) {
  const labels = [], radii = [], frames = [];
  const canvasEvents = new Map(), windowEvents = new Map(), storage = new Map();
  const ctx = new Proxy({
    fillText(value) { labels.push(String(value)); },
    createRadialGradient(...parameters) {
      radii.push(parameters[5]);
      return { addColorStop() {} };
    },
  }, { get: (value, key) => value[key] ?? (() => {}) });
  const canvas = {
    width: 1280, height: 800, style: {},
    getContext: () => ctx,
    addEventListener: (name, callback) => canvasEvents.set(name, callback),
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 1280, height: 800 }),
    focus() {},
  };
  globalThis.document = { querySelector: () => canvas };
  globalThis.window = {
    location: { search },
    addEventListener: (name, callback) => windowEvents.set(name, callback),
  };
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value) },
  });
  globalThis.requestAnimationFrame = frame => frames.push(frame);
  await import('../src/main.js?test=' + instance);
  let now = 0;
  return {
    labels, radii, frames, storage,
    advance(count) {
      labels.length = 0;
      radii.length = 0;
      for (let i = 0; i < count; i++) frames.shift()(now += 100);
    },
    press(key) {
      windowEvents.get('keydown')({ key, preventDefault() {} });
      windowEvents.get('keyup')({ key });
    },
    click({ x, y }) {
      canvasEvents.get('pointerdown')({ button: 0, clientX: x, clientY: y });
    },
  };
}
