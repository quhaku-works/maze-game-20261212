import { adjacentCell, deadEnd, edgeId, openWall, passageOpen, shortestPathCells } from './maze-gen.js';
import { exploredPercent, revealAroundPlayer } from './fog-map.js';

export const MAX_LIGHT = 7;
export const MIN_LIGHT = 1.65;
export const WRONG_TURN_SECONDS = 5;

export function drainTorch(run, seconds) {
  run.light = Math.max(MIN_LIGHT, run.light - seconds * run.level.drain);
}

export function refillTorch(run) {
  run.light = Math.min(MAX_LIGHT, run.light + 2.6);
  run.sound('oil');
}

export function tryOpenDoor(run, from, to) {
  if (!passageOpen(run.maze, from, to, 'ignore')) return false;
  const door = run.maze.doors.get(edgeId(from, to));
  if (!door || door.open) return true;
  if (!run.keys.has(door.id)) {
    showNotice(run, 'KEY NEEDED', '#ffc486', from);
    return false;
  }
  run.keys.delete(door.id);
  door.open = true;
  run.lastDoor = door;
  updateExitDistance(run);
  run.sound('door');
  showNotice(run, 'DOOR OPEN', '#ffce88', to);
  return true;
}

export function breakCrackedWall(run) {
  const to = adjacentCell(run.maze, run.cell, run.facing);
  const edge = edgeId(run.cell, to);
  if (!run.maze.cracks.has(edge)) {
    showNotice(run, 'FACE A CRACK', '#e4c9a0');
    return;
  }
  if (run.charges === 0) {
    showNotice(run, 'CHARGE NEEDED', '#ffc486');
    return;
  }
  run.charges--;
  run.maze.cracks.delete(edge);
  openWall(run.maze, run.cell, to);
  run.sound('door');
  showNotice(run, 'WALL BROKEN', '#ffce88', to);
  updateExitDistance(run);
}

export function arriveAtCell(run, to) {
  registerWrongTurn(run, run.cell, to);
  run.cell = to;
  run.trail.push(to);
  const item = run.maze.pickups.get(to);
  if (item) {
    run.maze.pickups.delete(to);
    if (item.type === 'key') {
      run.keys.add(item.id);
      run.sound('key');
      showNotice(run, 'KEY FOUND', '#ffce88');
    } else if (item.type === 'oil') {
      refillTorch(run);
      showNotice(run, 'OIL + LIGHT', '#ffce88');
    } else {
      run.charges++;
      run.sound('key');
      showNotice(run, 'CHARGE FOUND', '#ffce88');
    }
  }
  const landing = run.maze.warps.get(to);
  revealAroundPlayer(run);
  if (landing !== undefined) {
    run.cell = landing;
    run.trail[run.trail.length - 1] = landing;
    run.warpSteps.add(run.trail.length - 1);
    run.sound('warp');
    showNotice(run, 'WARP', '#dfb7ff');
    revealAroundPlayer(run);
  }
  updateExitDistance(run);
}

export function registerWrongTurn(run, from, to) {
  const { maze } = run;
  const passages = cell => [0, 1, 2, 3].map(d => adjacentCell(maze, cell, d))
    .filter(neighbor => passageOpen(maze, cell, neighbor, 'ignore'));
  if (passages(from).length === 2 && from !== maze.start) return;
  const visited = new Set([from]);
  let previous = from;
  let cell = to;
  while (!visited.has(cell)) {
    if (cell === maze.start || cell === maze.exit || maze.warps.has(cell)) return;
    if (deadEnd(maze, cell)) {
      run.wrongTurns++;
      showNotice(run, '+5s WRONG TURN', '#ffab94', to);
      return;
    }
    visited.add(cell);
    const onward = passages(cell).filter(neighbor => neighbor !== previous);
    if (onward.length !== 1) return;
    previous = cell;
    cell = onward[0];
  }
}

export function showNotice(run, text, color, cell = run.cell) {
  const notice = { text, color, cell, age: 0 };
  if (text === '+5s WRONG TURN') run.penaltyNotice = notice;
  else run.notice = notice;
}

export function updateExitDistance(run) {
  const path = shortestPathCells(run.maze, run.cell, run.maze.exit);
  run.distance = path.length ? path.length - 1 : null;
}

export function totalTime(run) {
  return run.seconds + run.wrongTurns * WRONG_TURN_SECONDS;
}

export function scoreBreakdown(run) {
  const survey = Math.round(exploredPercent(run) * 12);
  const pace = Math.max(0, 3000 - Math.floor(totalTime(run) * 15));
  const escape = run.cell === run.maze.exit ? 1200 : 0;
  const multiplier = run.level.biome.multiplier || 1;
  return { survey, pace, escape, multiplier, total: (survey + pace + escape) * multiplier };
}

export function escapeGrade(run) {
  const allowance = run.par * 0.9 + 12;
  const ratio = totalTime(run) / allowance;
  if (ratio <= 0.8 && run.wrongTurns <= run.maze.doors.size + 2) return 'S';
  if (ratio <= 1.2) return 'A';
  if (ratio <= 1.8) return 'B';
  return 'C';
}

export function createSound(isMuted) {
  const frequencies = {
    step: [128], key: [490, 740], door: [180, 270],
    oil: [315, 475, 632], warp: [630, 320], goal: [392, 494, 587, 784],
  };
  let audio;
  return {
    unlock() {
      if (!window.AudioContext) return;
      try {
        audio ||= new AudioContext();
        if (audio.state === 'suspended') audio.resume().catch(() => {});
      } catch {
        audio = undefined;
      }
    },
    play(name) {
      if (!audio || isMuted()) return;
      frequencies[name].forEach((frequency, index) => {
        const wave = audio.createOscillator();
        const gain = audio.createGain();
        const start = audio.currentTime + index * 0.065;
        wave.type = name === 'step' ? 'triangle' : 'sine';
        wave.frequency.value = frequency;
        gain.gain.setValueAtTime(name === 'step' ? 0.023 : 0.065, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.13);
        wave.connect(gain);
        gain.connect(audio.destination);
        wave.start(start);
        wave.stop(start + 0.14);
      });
    },
  };
}
