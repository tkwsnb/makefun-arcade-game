# NOVA CHAIN

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/tkwsnb/makefun-arcade-game/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/tkwsnb/makefun-arcade-game/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Node 22](https://img.shields.io/badge/Node-22-brightgreen.svg)](https://nodejs.org/)

A neon chain-reaction arena shooter. Blast one enemy to detonate nearby foes — stack CHAIN multipliers for huge scores.

Built for make.fun's **Make the best arcade game** bounty (`best-arcade-game-20261201-2000`).

## Play

Open `game/index.html` in a desktop browser (or `node serve.ts` and visit http://localhost:8080).

- **Move:** WASD / arrow keys
- **Aim:** mouse — **Fire:** hold left click / Space
- **Pause:** P / Esc — **Mute:** M — **Retry:** R / Enter on the game-over screen

## The game

Four enemy types fill the arena: Drifters that swarm, Darters that telegraph a lunge, Splitters that break into shards, and Mines that anchor huge chain blasts. Every kill bursts outward — caught enemies burst too, and the chain multiplier climbs. Pry open a cluster near a mine and the score explodes; get caught in the blast yourself and you lose a hull.

- Waves escalate in size, speed and mix; clear a wave for a bonus.
- Pickups: Prism (+250, extends the chain window), Shield (blocks one hit), Overdrive (double fire rate).
- 3 hulls. Final score, wave reached and best chain on the game-over screen; best score is saved locally.

## Files

- `game/` — the playable game as static files (Canvas 2D, no libraries, no network)
- `screenshots/` — 4 real renders of the game
- `main.ts` — hands the game in (copies `game/` + `screenshots/` and writes `dossier.json`)
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged
