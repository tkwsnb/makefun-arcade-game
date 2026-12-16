// NOVA CHAIN entry point: bootstrap, fixed-step game loop, screen states, and best score storage.

import { ARENA, SCORE_CONFIG } from './config.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createEnemy } from './enemies.js';
import { createWorld, startWave, stepWorld } from './world.js';
import { updateEffects } from './effects.js';
import { renderGame } from './render.js';
import { buildShotScene, parseShotParams } from './shots.js';

const canvas = document.getElementById('arena');
const ctx = canvas.getContext('2d');
canvas.width = ARENA.width;
canvas.height = ARENA.height;

function loadBestScore() {
  try {
    const raw = window.localStorage.getItem(SCORE_CONFIG.storageKey);
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : 0;
  } catch {
    return 0;
  }
}

function saveBestScore(score) {
  try {
    window.localStorage.setItem(SCORE_CONFIG.storageKey, String(Math.floor(score)));
  } catch {
    // Ignore storage unavailability in restricted contexts
  }
}

function createTitleBackdropWorld(bestScore) {
  const world = createWorld(101, bestScore);
  const ambient = [
    ['drifter', 140, 160],
    ['drifter', 1140, 180],
    ['darter', 165, 550],
    ['splitter', 1115, 540],
    ['mine', 1020, 130],
    ['mine', 240, 610],
  ];
  for (const [kind, x, y] of ambient) {
    const e = createEnemy(kind, x, y, 2, world.rand);
    e.vx = (world.rand() - 0.5) * 42;
    e.vy = (world.rand() - 0.5) * 42;
    world.enemies.push(e);
  }
  return world;
}

function stepTitleBackdrop(world, dt) {
  world.elapsed += dt;
  updateEffects(world.effects, dt);
  for (const e of world.enemies) {
    e.age += dt;
    e.angle += e.spin * 0.6 * dt;
    if (e.kind !== 'mine') {
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      if (e.x < 70 || e.x > ARENA.width - 70) e.vx *= -1;
      if (e.y < 70 || e.y > ARENA.height - 70) e.vy *= -1;
    }
  }
}

function boot() {
  const shotParams = parseShotParams(window.location.search);
  if (shotParams) {
    const scene = buildShotScene(shotParams.shot, shotParams.seed);
    renderGame(ctx, scene.world, scene.viewState);
    window.__SHOT_READY = true;
    return;
  }

  const input = createInput(canvas);
  const audio = createAudio();

  let bestScore = loadBestScore();
  let mode = 'title';
  let world = createTitleBackdropWorld(bestScore);
  let lastTime = performance.now();

  function setMode(nextMode) {
    mode = nextMode;
    canvas.classList.toggle('playing', mode === 'playing');
    if (mode === 'playing') {
      audio.startBgm();
    } else {
      audio.stopBgm();
    }
  }

  function startNewRun() {
    audio.unlock();
    const runSeed = (Date.now() ^ (Math.random() * 0x7fffffff)) | 0;
    world = createWorld(runSeed, bestScore);
    startWave(world, 1, audio);
    input.clearActions();
    setMode('playing');
  }

  function tick(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;

    if (input.consume('mute')) {
      audio.toggleMute();
    }

    if (mode === 'title') {
      stepTitleBackdrop(world, dt);
      if (input.consume('start')) {
        startNewRun();
      }
    } else if (mode === 'playing') {
      if (input.consume('pause')) {
        setMode('paused');
      } else {
        stepWorld(world, input, dt, audio);
        if (world.score > bestScore) {
          bestScore = world.score;
          saveBestScore(bestScore);
        }
        if (world.gameOver) {
          input.clearActions();
          setMode('gameover');
        }
      }
    } else if (mode === 'paused') {
      if (input.consume('pause')) {
        setMode('playing');
      } else if (input.consume('restart')) {
        startNewRun();
      }
    } else if (mode === 'gameover') {
      updateEffects(world.effects, dt);
      if (input.consume('restart')) {
        startNewRun();
      }
    }

    renderGame(ctx, world, {
      mode,
      aimX: input.state.aimX,
      aimY: input.state.aimY,
      muted: audio.isMuted(),
    });

    window.requestAnimationFrame(tick);
  }

  // Read-only debug hook for automated play-testing (does not affect play).
  window.__game = {
    state() {
      return {
        mode,
        score: world.score,
        wave: world.wave,
        lives: world.player.lives,
        enemies: world.enemies.length,
        enemyPos: world.enemies.slice(0, 8).map((e) => [Math.round(e.x), Math.round(e.y)]),
        playerPos: [Math.round(world.player.x), Math.round(world.player.y)],
        chain: world.chainCount,
        bestChain: world.maxChain,
        gameOver: world.gameOver,
      };
    },
  };

  renderGame(ctx, world, {
    mode,
    aimX: input.state.aimX,
    aimY: input.state.aimY,
    muted: audio.isMuted(),
  });
  window.requestAnimationFrame(tick);
}

boot();
