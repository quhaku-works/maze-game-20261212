import { dailyLevel, levelFor } from './levels.js';
import { isSlipperyCell } from './biomes.js';
import { adjacentCell, directionBetween, generateMaze, placeKeyAndDoor, placePickups, seededRng, shortestPathCells } from './maze-gen.js';
import { revealAroundPlayer } from './fog-map.js';
import { arriveAtCell, breakCrackedWall, createSound, drainTorch, totalTime, tryOpenDoor, updateExitDistance } from './tools.js';
import { boardLayout, drawDoorCallout, drawExit, drawMaze, drawPickups, drawPlayer, drawTrail } from './render-maze.js';
import { drawHud, drawRunNotices, drawTicker, INK } from './hud.js';
import { drawGoalScreen, drawLevelLadder, drawPauseScreen, drawTitleBiomeMontage, hitsButton } from './screens.js';
import { bindInput, planMouseWalk } from './input.js';

const SAVE_KEY = 'lanternfall-save-v1';
const STEP_SECONDS = 0.135;
const canvas = document.querySelector('#game');
const ctx = canvas.getContext('2d', { alpha: false });
const query = new URLSearchParams(window.location.search);
const shot = ['cover', 'goal', 'ladder', 'biomes'].find(name => name === query.get('shot'));
const seed = Number(query.get('seed') ?? 7) >>> 0;
const ui = { save: shot ? previewSave() : readSave(), selected: 1, pointer: null };
const audio = createSound(() => ui.save.muted);
let run;
let result;
let screen = 'title';
let mode = 'campaign';
let buttons = [];
let lastFrame = null;
let screenDirty = true;

if (shot) {
  prepareShot(shot, seed);
  renderScreen();
} else {
  const input = bindInput(canvas, {
    unlock: audio.unlock,
    move(direction) {
      if (screen === 'ladder') {
        ui.selected = Math.max(1, Math.min(120, ui.selected + [-20, 1, 20, -1][direction]));
        screenDirty = true;
        return;
      }
      if (screen !== 'run') return;
      run.walk.length = 0;
      run.nextDirection = direction;
      run.facing = direction;
    },
    action: handleKey,
    click: handleClick,
    hover(x, y) {
      const hovered = buttons.find(button => hitsButton(button, x, y));
      const old = ui.pointer && buttons.find(button => hitsButton(button, ui.pointer.x, ui.pointer.y));
      if (old?.label !== hovered?.label) screenDirty = true;
      ui.pointer = { x, y };
      canvas.style.cursor = hovered ? 'pointer' : 'default';
    },
  });
  requestAnimationFrame(function frame(now) {
    const dt = lastFrame === null ? 0 : Math.min(0.1, (now - lastFrame) / 1000);
    lastFrame = now;
    if (screen === 'run') tickRun(dt, input.heldDirection());
    if (screen === 'run' || screenDirty) renderScreen();
    requestAnimationFrame(frame);
  });
}

function blankSave() {
  return { unlocked: 1, bests: {}, daily: {}, muted: false };
}

function readSave() {
  try {
    const data = JSON.parse(localStorage.getItem(SAVE_KEY));
    if (!data || typeof data !== 'object') return blankSave();
    const validTimes = values => Object.fromEntries(Object.entries(values || {}).filter(([, time]) =>
      typeof time === 'number' && Number.isFinite(time) && time >= 0,
    ));
    return {
      unlocked: Math.max(1, Math.min(120, Math.floor(Number(data.unlocked) || 1))),
      bests: validTimes(data.bests),
      daily: validTimes(data.daily),
      muted: data.muted === true,
    };
  } catch {
    return blankSave();
  }
}

function persistSave() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(ui.save));
  } catch {
    // Play and record results in memory when storage is restricted.
  }
}

function createRun(level, sound = () => {}, doorPositions = null) {
  const maze = generateMaze(level.cols, level.rows, level.seed, level.algorithm);
  const par = shortestPathCells(maze, maze.start, maze.exit).length - 1;
  const rng = seededRng(level.seed ^ 0x8df24a93);
  placeKeyAndDoor(maze, level.doors, rng, doorPositions);
  placePickups(maze, level, rng);
  const state = {
    maze, level, par, sound,
    cell: maze.start, trail: [], warpSteps: new Set(),
    keys: new Set(), charges: 0, facing: 1, light: 6.2,
    visible: new Uint8Array(maze.walls.length), revealed: new Uint8Array(maze.walls.length), revealedCount: 0,
    seconds: 0, wrongTurns: 0, lastDoor: null, distance: null,
    walk: [], nextDirection: undefined, slideDirection: undefined, motion: null,
    notice: null, penaltyNotice: null,
  };
  revealAroundPlayer(state);
  updateExitDistance(state);
  return state;
}

function startRun(level, nextMode) {
  mode = nextMode;
  run = createRun(level, audio.play);
  screen = 'run';
}

function tickRun(dt, heldDirection) {
  run.seconds += dt;
  drainTorch(run, dt);
  if (run.notice) run.notice.age += dt;
  if (run.penaltyNotice) run.penaltyNotice.age += dt;
  if (run.motion) {
    run.motion.progress = Math.min(1, run.motion.progress + dt / STEP_SECONDS);
    if (run.motion.progress < 1) {
      revealAroundPlayer(run);
      return;
    }
    const { to, direction, icy } = run.motion;
    run.motion = null;
    arriveAtCell(run, to);
    run.sound('step');
    if (run.cell === run.maze.exit) {
      finishRun();
      return;
    }
    if (icy && run.cell === to) run.slideDirection = direction;
  } else revealAroundPlayer(run);
  if (run.slideDirection !== undefined) {
    const direction = run.slideDirection;
    run.slideDirection = undefined;
    if (beginStep(direction, false)) return;
  }
  const planned = run.walk.length > 0;
  const direction = run.nextDirection ?? heldDirection ?? run.walk.shift();
  run.nextDirection = undefined;
  if (direction !== undefined) {
    const moved = beginStep(direction, !planned);
    if (!moved) run.walk.length = 0;
  }
}

function beginStep(direction, canSlide) {
  run.facing = direction;
  const to = adjacentCell(run.maze, run.cell, direction);
  if (!tryOpenDoor(run, run.cell, to)) return false;
  const icy = canSlide && run.level.biome.slide && isSlipperyCell(run.maze, to);
  run.motion = { to, direction, progress: 0, icy };
  return true;
}

function finishRun() {
  const id = mode === 'daily' ? run.level.seed : run.level.id;
  const times = mode === 'daily' ? ui.save.daily : ui.save.bests;
  const previous = times[id];
  const time = totalTime(run);
  result = { previous, diff: previous === undefined ? 0 : time - previous };
  if (previous === undefined || time < previous) times[id] = time;
  if (mode === 'campaign') {
    ui.save.unlocked = Math.max(ui.save.unlocked, Math.min(120, run.level.id + 1));
  }
  persistSave();
  run.sound('goal');
  screen = 'goal';
  screenDirty = true;
}

function handleKey(key) {
  if (key === 'm') activate('mute');
  else if (key === 'p' || key === 'escape') {
    if (screen === 'run' || screen === 'pause') activate('pause');
    else if (key === 'escape') activate('title');
  } else if (key === 'r' && ['run', 'pause', 'goal'].includes(screen)) {
    activate('retry');
  } else if (key === ' ' && screen === 'run' && !run.motion) {
    breakCrackedWall(run);
  } else if (key === 'enter') {
    if (screen === 'title' || screen === 'goal') activate('ladder');
    else if (screen === 'ladder') activate('start');
    else if (screen === 'pause') activate('pause');
  }
}

function handleClick(x, y) {
  const button = buttons.find(item => hitsButton(item, x, y));
  if (button) {
    activate(button.action, button.id);
    return;
  }
  if (screen !== 'run') return;
  if (x > 1120 && y < 62) {
    activate('pause');
    return;
  }
  const board = boardLayout(run.maze);
  const col = Math.floor((x - board.x) / board.size);
  const row = Math.floor((y - board.y) / board.size);
  if (col < 0 || row < 0 || col >= run.maze.cols || row >= run.maze.rows) return;
  const destination = row * run.maze.cols + col;
  const origin = run.motion ? run.maze.warps.get(run.motion.to) ?? run.motion.to : run.cell;
  run.nextDirection = undefined;
  run.slideDirection = undefined;
  if (run.motion) run.motion.icy = false;
  run.walk = planMouseWalk({ ...run, cell: origin }, destination);
}

function activate(action, id) {
  screenDirty = true;
  switch (action) {
    case 'ladder':
      ui.selected = ui.save.unlocked;
      screen = 'ladder';
      break;
    case 'title':
      screen = 'title';
      break;
    case 'select':
      ui.selected = id;
      break;
    case 'start':
      if (ui.selected <= ui.save.unlocked) startRun(levelFor(ui.selected), 'campaign');
      break;
    case 'daily':
      startRun(dailyLevel(new Date().toISOString().slice(0, 10)), 'daily');
      break;
    case 'retry':
      startRun(run.level, mode);
      break;
    case 'pause':
      screen = screen === 'run' ? 'pause' : 'run';
      break;
    case 'mute':
      ui.save.muted = !ui.save.muted;
      persistSave();
      break;
  }
}

function renderScreen() {
  screenDirty = false;
  buttons = [];
  if (screen === 'title') {
    buttons = drawTitleBiomeMontage(ctx, ui);
    return;
  }
  if (screen === 'ladder') {
    buttons = drawLevelLadder(ctx, ui);
    return;
  }
  const board = boardLayout(run.maze);
  ctx.fillStyle = INK;
  ctx.fillRect(0, 0, 1280, 800);
  drawMaze(ctx, run, board);
  drawTrail(ctx, run, board);
  drawPickups(ctx, run, board);
  drawPlayer(ctx, run, board);
  drawExit(ctx, run, board);
  if (shot === 'cover') drawDoorCallout(ctx, run, board);
  else if (!shot && screen === 'run') drawRunNotices(ctx, run, board);
  drawHud(ctx, run, mode, ui.save.muted);
  if (screen === 'goal') buttons = drawGoalScreen(ctx, run, result, ui, mode);
  if (screen === 'pause') buttons = drawPauseScreen(ctx, ui.save.muted, ui.pointer);
  drawTicker(ctx);
}

function prepareShot(name, shotSeed) {
  if (name === 'ladder') {
    ui.selected = ui.save.unlocked;
    screen = 'ladder';
  } else if (name === 'cover') {
    run = createCoverRun(shotSeed);
    screen = 'run';
  } else if (name === 'goal') {
    const level = { ...levelFor(34), seed: shotSeed, warps: 0 };
    run = createRun(level);
    for (const door of run.maze.doors.values()) {
      replayTo(run, door.key);
      replayTo(run, door.to);
    }
    replayTo(run, run.maze.exit);
    result = { previous: totalTime(run) + 4.2, diff: -4.2 };
    screen = 'goal';
  }
}

function createCoverRun(shotSeed) {
  const level = { ...levelFor(19), cols: 29, rows: 21, seed: shotSeed, doors: 1, warps: 0 };
  const cover = createRun(level, () => {}, [0.58]);
  const { maze } = cover;
  const door = [...maze.doors.values()][0];
  const approach = shortestPathCells(maze, maze.start, door.key);
  const toDoor = shortestPathCells(maze, door.key, door.from);
  const exitRoute = shortestPathCells(maze, door.to, maze.exit);
  const traveled = new Set([...approach, ...toDoor, ...exitRoute]);
  const fallbackStop = exitRoute[Math.min(4, exitRoute.length - 1)];
  let choice;
  let nearbyBranch;
  for (const [i, cell] of exitRoute.entries()) {
    for (let d = 0; d < 4; d++) {
      const oil = adjacentCell(maze, cell, d);
      if (oil < 0 || maze.walls[cell] & (1 << d) || traveled.has(oil)) continue;
      const distance = Math.hypot(oil % maze.cols - fallbackStop % maze.cols,
        Math.floor(oil / maze.cols) - Math.floor(fallbackStop / maze.cols));
      if (!nearbyBranch || distance < nearbyBranch.distance) nearbyBranch = { oil, distance };
      if (i < 2 || i > 10) continue;
      const goalDistance = Math.abs(oil % maze.cols - 28) + 20 - Math.floor(oil / maze.cols);
      const value = goalDistance + Math.min(i, 6);
      if (!choice || value > choice.value) choice = { cell, oil, value };
    }
  }
  const stop = choice?.cell ?? fallbackStop;
  for (const [cell, pickup] of maze.pickups) {
    if (pickup.type === 'oil') maze.pickups.delete(cell);
  }
  // Stage the replay's refills along its real approach, including one just before the gate.
  const gateApproach = toDoor.slice(1);
  for (let i = 19; i < approach.length - 1; i += 35) {
    if (!maze.pickups.has(approach[i])) maze.pickups.set(approach[i], { type: 'oil' });
  }
  for (let i = 14; i < gateApproach.length; i += 29) {
    if (!maze.pickups.has(gateApproach[i])) maze.pickups.set(gateApproach[i], { type: 'oil' });
  }
  maze.pickups.set(door.from, { type: 'oil' });
  if (choice) maze.pickups.set(choice.oil, { type: 'oil', featured: true });
  cover.light = 5.4;
  cover.visible.fill(0);
  cover.revealed.fill(0);
  cover.revealedCount = 0;
  revealAroundPlayer(cover);
  replayTo(cover, door.key);
  replayTo(cover, stop);
  cover.light = Number(cover.light.toFixed(1));
  revealAroundPlayer(cover);
  if (!choice && nearbyBranch && cover.revealed[nearbyBranch.oil]) {
    maze.pickups.set(nearbyBranch.oil, { type: 'oil', featured: true });
  }
  return cover;
}

function replayTo(state, destination) {
  const path = shortestPathCells(state.maze, state.cell, destination, { doors: 'ignore', warp: false });
  for (const next of path.slice(1)) {
    if (!tryOpenDoor(state, state.cell, next)) break;
    state.facing = directionBetween(state.maze, state.cell, next);
    state.seconds += 0.41;
    drainTorch(state, 0.41);
    arriveAtCell(state, next);
  }
}

function previewSave() {
  const save = blankSave();
  save.unlocked = 48;
  for (let id = 1; id < save.unlocked; id++) save.bests[id] = 18.7 + (id * 13 % 37);
  return save;
}
