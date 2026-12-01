// Deterministic screenshot scene composer triggered by ?shot=title|play|chain|gameover&seed=N.

import { CHAIN_CONFIG, PALETTE, getChainColor } from './config.js';
import { createEnemy } from './enemies.js';
import {
  spawnChainLink,
  spawnExplosion,
  spawnFloatText,
  updateEffects,
} from './effects.js';
import { createWorld } from './world.js';

export function parseShotParams(search) {
  const params = new URLSearchParams(search);
  const shot = params.get('shot');
  if (!shot) return null;
  const rawSeed = Number(params.get('seed'));
  const seed = Number.isFinite(rawSeed) ? Math.floor(rawSeed) : 1;
  return { shot: shot.toLowerCase(), seed };
}

export function buildShotScene(shot, seed) {
  if (shot === 'title') return buildTitleShot(seed);
  if (shot === 'play') return buildPlayShot(seed);
  if (shot === 'chain') return buildChainShot(seed);
  if (shot === 'gameover') return buildGameOverShot(seed);
  return buildPlayShot(seed);
}

function addTrail(player, points) {
  player.trail = points.map((pt, idx) => ({
    x: pt[0],
    y: pt[1],
    alpha: (idx + 1) / points.length,
  }));
}

function addShotBullet(world, x, y, angle, overdrive = false) {
  world.bullets.push({
    x,
    y,
    vx: Math.cos(angle) * 880,
    vy: Math.sin(angle) * 880,
    radius: 4.5,
    life: 0.8,
    overdrive,
    angle,
  });
}

function buildTitleShot(seed) {
  const world = createWorld(seed, 46900);
  world.elapsed = 3.2;

  const ambientSpecs = [
    ['drifter', 112, 145],
    ['drifter', 1155, 165],
    ['darter', 150, 560],
    ['splitter', 1140, 535],
    ['mine', 1020, 120],
    ['mine', 225, 625],
    ['shard', 1070, 610],
    ['drifter', 140, 340],
  ];
  for (const [kind, x, y] of ambientSpecs) {
    world.enemies.push(createEnemy(kind, x, y, 3, world.rand));
  }

  spawnExplosion(world.effects, 1140, 260, 100, PALETTE.drifter, 2, false, world.rand);
  updateEffects(world.effects, 0.14);

  return {
    world,
    viewState: {
      mode: 'title',
      aimX: 900,
      aimY: 360,
      muted: false,
    },
  };
}

function buildPlayShot(seed) {
  const world = createWorld(seed, 28400);
  world.wave = 3;
  world.score = 14800;
  world.bestScore = 28400;
  world.chainCount = 4;
  world.chainTimer = 1.85;
  world.chainMaxTimer = CHAIN_CONFIG.graceDuration;
  world.elapsed = 14.6;
  world.spawnQueue = ['drifter', 'darter', 'splitter', 'drifter'];

  // Player positioned in left-mid arena firing toward dense enemy pack
  const p = world.player;
  p.x = 395;
  p.y = 425;
  p.lives = 3;
  p.shieldTimer = 14.2;
  p.overdriveTimer = 5.4;
  p.thrusting = true;
  p.muzzleFlash = 0.04;
  const aimX = 835;
  const aimY = 340;
  p.angle = Math.atan2(aimY - p.y, aimX - p.x);
  addTrail(p, [
    [290, 485], [304, 478], [318, 470], [332, 462], [346, 453],
    [360, 444], [374, 435], [385, 430], [395, 425],
  ]);

  // Stream of overdrive plasma bolts
  addShotBullet(world, 465, 412, p.angle, true);
  addShotBullet(world, 565, 392, p.angle, true);
  addShotBullet(world, 675, 370, p.angle, true);

  // Active enemy formation showcasing all 4 archetypes + shards
  const placements = [
    ['drifter', 865, 295],
    ['drifter', 930, 355],
    ['drifter', 1020, 445],
    ['drifter', 210, 260],
    ['splitter', 960, 215],
    ['splitter', 575, 580],
    ['shard', 740, 515],
    ['shard', 785, 560],
    ['mine', 980, 495],
    ['mine', 265, 540],
  ];
  for (const [kind, x, y] of placements) {
    world.enemies.push(createEnemy(kind, x, y, 3, world.rand));
  }

  // Charging orange Darter with visible telegraph sightline
  const darter = createEnemy('darter', 1075, 295, 3, world.rand);
  darter.phase = 'charge';
  darter.phaseTimer = 0.24;
  const dx = p.x - darter.x;
  const dy = p.y - darter.y;
  const len = Math.hypot(dx, dy);
  darter.dashDirX = dx / len;
  darter.dashDirY = dy / len;
  darter.angle = Math.atan2(dy, dx);
  world.enemies.push(darter);

  // Floating Prism pickup
  world.pickups.push({
    kind: 'prism',
    x: 615,
    y: 255,
    radius: 13,
    life: 8.5,
    age: 2.1,
  });

  // Active CHAIN x4 explosion cascade in center-right
  const blasts = [
    { x: 675, y: 270, r: 98, level: 2, mine: false, pts: '+200' },
    { x: 758, y: 318, r: 108, level: 3, mine: false, pts: '+300' },
    { x: 828, y: 392, r: 122, level: 4, mine: false, pts: '+400' },
  ];
  for (let i = 0; i < blasts.length; i++) {
    const b = blasts[i];
    spawnExplosion(world.effects, b.x, b.y, b.r, PALETTE.drifter, b.level, b.mine, world.rand);
    if (i > 0) {
      spawnChainLink(world.effects, blasts[i - 1].x, blasts[i - 1].y, b.x, b.y, getChainColor(b.level));
    }
    spawnFloatText(world.effects, b.x, b.y - 14, b.pts, getChainColor(b.level), b.level >= 4 ? 1.25 : 1.05);
    updateEffects(world.effects, 0.055);
  }
  spawnFloatText(world.effects, 828, 344, 'CHAIN x4!', getChainColor(4), 1.45);

  return {
    world,
    viewState: {
      mode: 'playing',
      aimX,
      aimY,
      muted: false,
    },
  };
}

function buildChainShot(seed) {
  const world = createWorld(seed, 52000);
  world.wave = 4;
  world.score = 38650;
  world.bestScore = 52000;
  world.chainCount = 6;
  world.chainTimer = 2.2;
  world.chainMaxTimer = CHAIN_CONFIG.graceDuration;
  world.elapsed = 27.4;
  world.spawnQueue = ['drifter', 'darter', 'mine'];

  // Player banking cleanly away from the giant Mine detonation
  const p = world.player;
  p.x = 270;
  p.y = 435;
  p.lives = 2;
  p.shieldTimer = 11.5;
  p.overdriveTimer = 0;
  p.thrusting = true;
  const aimX = 680;
  const aimY = 360;
  p.angle = Math.atan2(aimY - p.y, aimX - p.x);
  addTrail(p, [
    [350, 390], [336, 398], [322, 406], [308, 414],
    [294, 422], [282, 429], [270, 435],
  ]);

  addShotBullet(world, 395, 412, p.angle, false);

  // Remaining surrounding enemies drawn into the arena
  const enemies = [
    ['drifter', 1075, 235],
    ['drifter', 1110, 355],
    ['splitter', 1055, 525],
    ['darter', 320, 210],
    ['shard', 965, 285],
    ['mine', 200, 585],
  ];
  for (const [kind, x, y] of enemies) {
    world.enemies.push(createEnemy(kind, x, y, 4, world.rand));
  }

  world.pickups.push({
    kind: 'overdrive',
    x: 475,
    y: 525,
    radius: 14,
    life: 9.2,
    age: 1.0,
  });

  // Massive 6-link Mine cascade across center-right
  const cascade = [
    { x: 540, y: 380, r: 100, level: 2, mine: false, pts: '+200' },
    { x: 660, y: 355, r: 184, level: 3, mine: true, pts: '+300' },
    { x: 775, y: 265, r: 112, level: 4, mine: false, pts: '+400' },
    { x: 805, y: 445, r: 116, level: 5, mine: false, pts: '+500' },
    { x: 915, y: 365, r: 132, level: 6, mine: false, pts: '+600' },
  ];

  for (let i = 0; i < cascade.length; i++) {
    const c = cascade[i];
    spawnExplosion(world.effects, c.x, c.y, c.r, c.mine ? PALETTE.mine : PALETTE.drifter, c.level, c.mine, world.rand);
    if (i > 0) {
      const prev = i === 3 ? cascade[1] : cascade[i - 1];
      spawnChainLink(world.effects, prev.x, prev.y, c.x, c.y, getChainColor(c.level));
    }
    spawnFloatText(world.effects, c.x, c.y - 12, c.pts, getChainColor(c.level), 1.15 + i * 0.08);
    updateEffects(world.effects, 0.045);
  }

  spawnFloatText(world.effects, 660, 300, 'MINE BLAST!', PALETTE.mine, 1.35);
  spawnFloatText(world.effects, 915, 315, 'CHAIN x6!', getChainColor(6), 1.6);

  return {
    world,
    viewState: {
      mode: 'playing',
      aimX,
      aimY,
      muted: false,
    },
  };
}

function buildGameOverShot(seed) {
  const world = createWorld(seed, 46900);
  world.wave = 5;
  world.score = 46900;
  world.bestScore = 46900;
  world.maxChain = 8;
  world.kills = 94;
  world.player.lives = 0;
  world.gameOver = true;
  world.lastDeathReason = 'CAUGHT IN MINE BLAST';
  world.elapsed = 84.5;

  const remnants = [
    ['drifter', 180, 210],
    ['drifter', 1100, 240],
    ['darter', 1050, 560],
    ['splitter', 235, 565],
    ['mine', 1085, 420],
    ['shard', 145, 430],
  ];
  for (const [kind, x, y] of remnants) {
    world.enemies.push(createEnemy(kind, x, y, 5, world.rand));
  }

  spawnExplosion(world.effects, 640, 360, 170, PALETTE.mine, 5, true, world.rand);
  spawnExplosion(world.effects, 520, 310, 115, PALETTE.player, 4, false, world.rand);
  updateEffects(world.effects, 0.16);

  return {
    world,
    viewState: {
      mode: 'gameover',
      aimX: 640,
      aimY: 360,
      muted: false,
    },
  };
}
