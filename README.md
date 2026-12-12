# maze-game-20261212

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/quhaku-works/maze-game-20261212/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/quhaku-works/maze-game-20261212/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

## LANTERNFALL

Your torchlight is your map. The torch reveals every cell within its radius and leaves a dim memory as it burns down. Follow side passages for oil or head for the exit. Entering a dead-end branch adds five seconds to your time.

Campaign has 120 seeded mazes across six biomes. Daily Seed gives everyone the same maze for the current UTC date. Progress, best times, and mute state are saved in your browser.

## Run

From the repository root, run `python3 -m http.server 8000 --directory game` and open `http://localhost:8000` in a browser. The game runs locally with no downloads or build step.

## Controls

| Input | Action |
| --- | --- |
| WASD or arrow keys | Move and face a direction, or select a maze in the campaign. Frostvault ice can carry you one extra cell. |
| Click a cell | Walk a reachable path to it. Clicking a warp enters the portal. |
| Space | Spend a charge to break the cracked wall you are facing. |
| R | Restart the current maze. |
| P or Esc | Pause or resume. |
| M | Toggle sound. |

Pick up a key and walk through its matching door to unlock it. The distance readout shows how many steps remain along an open route, accounting for warp shortcuts. When all routes are locked, look for a key or a breakable shortcut.

## Checks

Run `node --test game/checks/maze.test.mjs` with Node 22 or later.
