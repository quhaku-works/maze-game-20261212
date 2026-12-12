import { adjacentCell, passageOpen, shortestPathCells } from './maze-gen.js';

const MOVE_KEYS = new Map([
  ['arrowup', 0], ['w', 0], ['arrowright', 1], ['d', 1],
  ['arrowdown', 2], ['s', 2], ['arrowleft', 3], ['a', 3],
]);

export function bindInput(canvas, handlers) {
  const held = new Map();
  const actions = new Set([' ', 'r', 'p', 'm', 'escape', 'enter']);
  window.addEventListener('keydown', event => {
    const key = event.key.toLowerCase();
    if (!MOVE_KEYS.has(key) && !actions.has(key)) return;
    event.preventDefault();
    handlers.unlock();
    if (event.repeat) return;
    if (MOVE_KEYS.has(key)) {
      const direction = MOVE_KEYS.get(key);
      held.set(key, direction);
      handlers.move(direction);
    } else {
      handlers.action(key);
    }
  });
  window.addEventListener('keyup', event => held.delete(event.key.toLowerCase()));
  window.addEventListener('blur', () => held.clear());
  canvas.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    const bounds = canvas.getBoundingClientRect();
    canvas.focus({ preventScroll: true });
    handlers.unlock();
    handlers.click((event.clientX - bounds.left) * canvas.width / bounds.width,
      (event.clientY - bounds.top) * canvas.height / bounds.height);
  });
  canvas.addEventListener('pointermove', event => {
    const bounds = canvas.getBoundingClientRect();
    handlers.hover((event.clientX - bounds.left) * canvas.width / bounds.width,
      (event.clientY - bounds.top) * canvas.height / bounds.height);
  });
  return { heldDirection: () => [...held.values()].at(-1) };
}

export function planMouseWalk(run, destination) {
  const maze = run.maze;
  if (destination === run.cell) return [];
  const portalTarget = maze.warps.get(destination) ?? destination;
  const path = shortestPathCells(maze, run.cell, portalTarget, { doors: run.keys });
  const directions = [];
  for (let i = 1; i < path.length; i++) {
    const from = path[i - 1], landing = path[i];
    directions.push([0, 1, 2, 3].find(direction => {
      const neighbor = adjacentCell(maze, from, direction);
      return passageOpen(maze, from, neighbor, run.keys) && (maze.warps.get(neighbor) ?? neighbor) === landing;
    }));
  }
  return directions;
}
