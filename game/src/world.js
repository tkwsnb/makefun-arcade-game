// Arena simulation: wave generation, spawn queue, collisions, pickups, and chain reactions.

import {
  ARENA,
  CHAIN_CONFIG,
  ENEMY_CONFIG,
  PALETTE,
  PICKUP_CONFIG,
  SCORE_CONFIG,
  WAVE_CONFIG,
  getChainColor,
} from './config.js';
import { createRandom } from './random.js';
import { createPlayer, damagePlayer, grantPickupToPlayer, updatePlayer } from './player.js';
import { createEnemy, createSplitShards, getEnemyBlastSpec, resetEnemyIds, updateEnemy } from './enemies.js';
import {
  createEffects,
  spawnChainLink,
  spawnExplosion,
  spawnFloatText,
  spawnHitSparks,
  triggerScreenFlash,
  updateEffects,
} from './effects.js';

export function createWorld(seed = 1, bestScore = 0) {
  resetEnemyIds();
  const rand = createRandom(seed);
  const world = {
    seed,
    rand,
    player: createPlayer(),
    enemies: [],
    bullets: [],
    pickups: [],
    pendingBlasts: [],
    effects: createEffects(rand),
    wave: 1,
    waveBannerTimer: 0,
    spawnQueue: [],
    spawnTimer: 0.4,
    score: 0,
    bestScore,
    kills: 0,
    maxChain: 0,
    chainCount: 0,
    chainTimer: 0,
    chainMaxTimer: CHAIN_CONFIG.graceDuration,
    elapsed: 0,
    gameOver: false,
    lastDeathReason: '',
  };
  return world;
}

export function buildWaveQueue(wave, rand) {
  const budget = WAVE_CONFIG.baseBudget + (wave - 1) * WAVE_CONFIG.budgetPerWave;
  const queue = [];

  // Early waves introduce mechanics smoothly; later waves raise Darter & Mine ratios.
  let remaining = budget;
  if (wave === 1) {
    queue.push('drifter', 'drifter', 'drifter', 'mine', 'drifter', 'drifter', 'splitter', 'drifter');
    return queue;
  }

  const darterWeight = Math.min(0.32, 0.12 + (wave - 2) * 0.045);
  const mineWeight = Math.min(0.24, 0.11 + (wave - 2) * 0.028);
  const splitterWeight = Math.min(0.26, 0.14 + (wave - 2) * 0.022);

  while (remaining > 0) {
    const roll = rand();
    let kind = 'drifter';
    if (roll < mineWeight && remaining >= ENEMY_CONFIG.mine.cost) {
      kind = 'mine';
    } else if (roll < mineWeight + darterWeight && remaining >= ENEMY_CONFIG.darter.cost) {
      kind = 'darter';
    } else if (roll < mineWeight + darterWeight + splitterWeight && remaining >= ENEMY_CONFIG.splitter.cost) {
      kind = 'splitter';
    }
    queue.push(kind);
    remaining -= ENEMY_CONFIG[kind].cost;
  }

  // Shuffle queue deterministically so waves feel lively
  for (let i = queue.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = queue[i];
    queue[i] = queue[j];
    queue[j] = tmp;
  }
  return queue;
}

export function startWave(world, wave, audio = null) {
  world.wave = wave;
  world.waveBannerTimer = WAVE_CONFIG.bannerDuration;
  world.spawnQueue = buildWaveQueue(wave, world.rand);
  world.spawnTimer = 0.55;
  if (audio) audio.playWaveStart(wave);
}

function getWaveSpawnInterval(wave) {
  const interval = WAVE_CONFIG.baseSpawnInterval - (wave - 1) * 0.075;
  return Math.max(WAVE_CONFIG.minSpawnInterval, interval);
}

function pickSpawnPosition(world, kind) {
  const m = ARENA.wallMargin + 24;
  if (kind === 'mine') {
    // Mines materialize inside the arena away from the player as volatile chain anchors
    for (let tries = 0; tries < 16; tries++) {
      const x = m + 70 + world.rand() * (ARENA.width - (m + 70) * 2);
      const y = m + 70 + world.rand() * (ARENA.height - (m + 70) * 2);
      if (Math.hypot(x - world.player.x, y - world.player.y) > 210) {
        return { x, y };
      }
    }
  }

  for (let tries = 0; tries < 14; tries++) {
    const edge = Math.floor(world.rand() * 4);
    let x = m;
    let y = m;
    if (edge === 0) {
      x = m + world.rand() * (ARENA.width - m * 2);
      y = m;
    } else if (edge === 1) {
      x = ARENA.width - m;
      y = m + world.rand() * (ARENA.height - m * 2);
    } else if (edge === 2) {
      x = m + world.rand() * (ARENA.width - m * 2);
      y = ARENA.height - m;
    } else {
      x = m;
      y = m + world.rand() * (ARENA.height - m * 2);
    }
    if (Math.hypot(x - world.player.x, y - world.player.y) > 220) {
      return { x, y };
    }
  }
  return { x: m, y: m };
}

function maybeDropPickup(world, x, y) {
  const chance = Math.min(
    PICKUP_CONFIG.maxDropChance,
    PICKUP_CONFIG.dropChance + world.chainCount * PICKUP_CONFIG.chainDropBonus,
  );
  if (world.rand() > chance) return;

  const roll = world.rand();
  let kind = 'prism';
  if (roll < 0.56) {
    kind = 'prism';
  } else if (roll < 0.78) {
    kind = 'shield';
  } else {
    kind = 'overdrive';
  }

  world.pickups.push({
    kind,
    x,
    y,
    radius: PICKUP_CONFIG[kind].radius,
    life: PICKUP_CONFIG.lifetime,
    age: 0,
  });
}

export function detonateEnemy(world, enemy, chainDepth, sourceX, sourceY, audio = null) {
  if (enemy.dead) return;
  enemy.dead = true;

  world.kills += 1;
  world.chainCount += 1;
  if (world.chainCount > world.maxChain) {
    world.maxChain = world.chainCount;
  }

  // Refresh chain grace window without shrinking a prism-extended window
  world.chainTimer = Math.max(world.chainTimer, CHAIN_CONFIG.graceDuration);
  world.chainMaxTimer = Math.max(CHAIN_CONFIG.graceDuration, world.chainTimer);

  const points = SCORE_CONFIG.killBase * world.chainCount;
  world.score += points;
  if (world.score > world.bestScore) {
    world.bestScore = world.score;
  }

  const blast = getEnemyBlastSpec(enemy);
  const chainColor = getChainColor(world.chainCount);

  spawnExplosion(
    world.effects,
    enemy.x,
    enemy.y,
    blast.radius,
    blast.color,
    world.chainCount,
    blast.isMine,
    world.rand,
  );

  if (chainDepth > 1 && sourceX !== null && sourceY !== null) {
    spawnChainLink(world.effects, sourceX, sourceY, enemy.x, enemy.y, chainColor);
  }

  spawnFloatText(
    world.effects,
    enemy.x,
    enemy.y - 12,
    `+${points}`,
    chainColor,
    world.chainCount >= 4 ? 1.25 : 1.0,
  );

  if (world.chainCount >= 2) {
    spawnFloatText(
      world.effects,
      enemy.x,
      enemy.y - 34,
      blast.isMine ? `MINE CHAIN x${world.chainCount}!` : `CHAIN x${world.chainCount}!`,
      chainColor,
      Math.min(1.55, 1.0 + world.chainCount * 0.08),
    );
  }

  if (audio) audio.playExplosion(world.chainCount, blast.isMine);

  if (enemy.kind === 'splitter') {
    const shards = createSplitShards(enemy, world.wave, world.rand);
    world.enemies.push(...shards);
  }

  maybeDropPickup(world, enemy.x, enemy.y);

  // Propagate explosion damage to nearby enemies (staggered cascade)
  for (const other of world.enemies) {
    if (other.dead || other.pendingBlast || other.blastImmunity > 0) continue;
    const dist = Math.hypot(other.x - enemy.x, other.y - enemy.y);
    if (dist <= blast.radius + other.radius) {
      other.hp -= blast.damage;
      other.hitFlash = 0.14;
      if (other.hp <= 0) {
        other.pendingBlast = true;
        world.pendingBlasts.push({
          enemy: other,
          delay: CHAIN_CONFIG.cascadeDelay,
          chainDepth: chainDepth + 1,
          sourceX: enemy.x,
          sourceY: enemy.y,
        });
      }
    }
  }

  // Mines damage the player too if caught inside the red danger ring
  if (blast.harmsPlayer) {
    const pDist = Math.hypot(world.player.x - enemy.x, world.player.y - enemy.y);
    if (pDist <= blast.radius + world.player.radius * 0.75) {
      applyPlayerHit(world, enemy.x, enemy.y, 'CAUGHT IN MINE BLAST', audio);
    }
  }
}

function applyPlayerHit(world, sourceX, sourceY, reason, audio) {
  const result = damagePlayer(world.player, sourceX, sourceY);
  if (!result.hit) return;

  if (result.shieldBlocked) {
    spawnHitSparks(world.effects, world.player.x, world.player.y, PALETTE.shield, 22, world.rand);
    spawnFloatText(world.effects, world.player.x, world.player.y - 26, 'SHIELD BLOCK!', PALETTE.shield, 1.15);
    triggerScreenFlash(world.effects, 'rgba(56, 232, 255, 0.25)', 0.45, 7);
    if (audio) audio.playPlayerHit(true);
    return;
  }

  world.lastDeathReason = reason;
  spawnHitSparks(world.effects, world.player.x, world.player.y, PALETTE.player, 26, world.rand);
  spawnFloatText(world.effects, world.player.x, world.player.y - 28, 'HULL HIT!', PALETTE.mine, 1.25);
  triggerScreenFlash(world.effects, PALETTE.dangerFlash, 0.9, 14);
  if (audio) audio.playPlayerHit(false);

  if (result.dead) {
    world.gameOver = true;
    spawnExplosion(
      world.effects,
      world.player.x,
      world.player.y,
      140,
      PALETTE.player,
      4,
      true,
      world.rand,
    );
    if (audio) audio.playGameOver();
  }
}

export function stepWorld(world, input, dt, audio = null) {
  world.elapsed += dt;
  updateEffects(world.effects, dt);

  if (world.gameOver) return;

  if (world.waveBannerTimer > 0) {
    world.waveBannerTimer = Math.max(0, world.waveBannerTimer - dt);
  }

  if (world.chainTimer > 0) {
    world.chainTimer = Math.max(0, world.chainTimer - dt);
    if (world.chainTimer === 0) {
      world.chainCount = 0;
      world.chainMaxTimer = CHAIN_CONFIG.graceDuration;
    }
  }

  // Player update & weapon fire
  const moveVec = input.getMoveVector();
  const bullet = updatePlayer(
    world.player,
    moveVec,
    input.state.aimX,
    input.state.aimY,
    input.isFiring(),
    dt,
  );
  if (bullet) {
    world.bullets.push(bullet);
    if (audio) audio.playShoot(bullet.overdrive);
  }

  // Wave spawner
  if (world.spawnQueue.length > 0 && world.waveBannerTimer <= WAVE_CONFIG.bannerDuration - 0.65) {
    world.spawnTimer -= dt;
    if (world.spawnTimer <= 0) {
      const kind = world.spawnQueue.shift();
      const pos = pickSpawnPosition(world, kind);
      const enemy = createEnemy(kind, pos.x, pos.y, world.wave, world.rand);
      world.enemies.push(enemy);
      spawnHitSparks(world.effects, pos.x, pos.y, enemy.color, 8, world.rand);
      world.spawnTimer = getWaveSpawnInterval(world.wave);
    }
  }

  // Pending chain detonations
  for (let i = world.pendingBlasts.length - 1; i >= 0; i--) {
    const entry = world.pendingBlasts[i];
    entry.delay -= dt;
    if (entry.delay <= 0) {
      world.pendingBlasts.splice(i, 1);
      detonateEnemy(
        world,
        entry.enemy,
        entry.chainDepth,
        entry.sourceX,
        entry.sourceY,
        audio,
      );
    }
  }

  // Bullets movement & hits
  for (let i = world.bullets.length - 1; i >= 0; i--) {
    const b = world.bullets[i];
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;

    const outOfBounds =
      b.life <= 0 ||
      b.x < ARENA.wallMargin ||
      b.x > ARENA.width - ARENA.wallMargin ||
      b.y < ARENA.wallMargin ||
      b.y > ARENA.height - ARENA.wallMargin;

    if (outOfBounds) {
      world.bullets.splice(i, 1);
      continue;
    }

    let hitEnemy = false;
    for (const enemy of world.enemies) {
      if (enemy.dead || enemy.pendingBlast) continue;
      const dist = Math.hypot(enemy.x - b.x, enemy.y - b.y);
      if (dist <= enemy.radius + b.radius) {
        hitEnemy = true;
        enemy.hp -= 1;
        enemy.hitFlash = 0.12;
        if (enemy.hp <= 0) {
          detonateEnemy(world, enemy, 1, null, null, audio);
        } else {
          spawnHitSparks(world.effects, b.x, b.y, enemy.color, 7, world.rand);
        }
        break;
      }
    }

    if (hitEnemy) {
      world.bullets.splice(i, 1);
    }
  }

  // Enemy updates & player contact
  for (let i = world.enemies.length - 1; i >= 0; i--) {
    const enemy = world.enemies[i];
    if (enemy.dead) {
      world.enemies.splice(i, 1);
      continue;
    }
    updateEnemy(enemy, world.player, dt);

    const dist = Math.hypot(enemy.x - world.player.x, enemy.y - world.player.y);
    if (dist <= enemy.radius + world.player.radius - 2) {
      if (enemy.kind === 'mine') {
        detonateEnemy(world, enemy, 1, null, null, audio);
      } else {
        const label = ENEMY_CONFIG[enemy.kind].label;
        applyPlayerHit(world, enemy.x, enemy.y, `STRUCK BY ${label}`, audio);
        // Push enemy slightly away on contact so player sees clear separation
        const nx = (enemy.x - world.player.x) / (dist || 1);
        const ny = (enemy.y - world.player.y) / (dist || 1);
        enemy.vx = nx * 240;
        enemy.vy = ny * 240;
      }
    }
  }

  // Pickups update & collection
  for (let i = world.pickups.length - 1; i >= 0; i--) {
    const p = world.pickups[i];
    p.age += dt;
    p.life -= dt;
    if (p.life <= 0) {
      world.pickups.splice(i, 1);
      continue;
    }

    const dx = world.player.x - p.x;
    const dy = world.player.y - p.y;
    const dist = Math.hypot(dx, dy);
    if (dist < PICKUP_CONFIG.magnetRadius && dist > 1) {
      const pull = (1 - dist / PICKUP_CONFIG.magnetRadius) * PICKUP_CONFIG.magnetSpeed;
      p.x += (dx / dist) * pull * dt;
      p.y += (dy / dist) * pull * dt;
    }

    if (dist <= p.radius + world.player.radius + 4) {
      collectPickup(world, p, audio);
      world.pickups.splice(i, 1);
    }
  }

  // Advance wave when arena and queue are clear
  if (
    !world.gameOver &&
    world.spawnQueue.length === 0 &&
    world.enemies.length === 0 &&
    world.pendingBlasts.length === 0
  ) {
    const clearBonus = SCORE_CONFIG.waveClearBase + SCORE_CONFIG.waveClearPerWave * world.wave;
    world.score += clearBonus;
    if (world.score > world.bestScore) {
      world.bestScore = world.score;
    }
    spawnFloatText(
      world.effects,
      ARENA.width * 0.5,
      ARENA.height * 0.36,
      `WAVE ${world.wave} CLEAR +${clearBonus}`,
      PALETTE.overdrive,
      1.35,
    );
    startWave(world, world.wave + 1, audio);
  }
}

function collectPickup(world, pickup, audio) {
  if (pickup.kind === 'prism') {
    world.score += SCORE_CONFIG.prismBonus;
    if (world.score > world.bestScore) {
      world.bestScore = world.score;
    }
    if (world.chainCount > 0) {
      world.chainTimer = Math.min(
        CHAIN_CONFIG.maxGraceDuration,
        world.chainTimer + CHAIN_CONFIG.prismGraceBonus,
      );
      world.chainMaxTimer = Math.max(world.chainMaxTimer, world.chainTimer);
    }
    spawnFloatText(world.effects, pickup.x, pickup.y - 16, `PRISM +${SCORE_CONFIG.prismBonus}`, PALETTE.prismAccent, 1.18);
  } else if (pickup.kind === 'shield') {
    grantPickupToPlayer(world.player, 'shield');
    spawnFloatText(world.effects, pickup.x, pickup.y - 16, 'SHIELD ACTIVE', PALETTE.shield, 1.18);
  } else if (pickup.kind === 'overdrive') {
    grantPickupToPlayer(world.player, 'overdrive');
    spawnFloatText(world.effects, pickup.x, pickup.y - 16, 'OVERDRIVE x2', PALETTE.overdrive, 1.22);
  }

  spawnHitSparks(world.effects, pickup.x, pickup.y, PICKUP_CONFIG[pickup.kind].color, 14, world.rand);
  if (audio) audio.playPickup(pickup.kind);
}
