// Four enemy archetypes (Drifter, Darter, Splitter + Shards, Mine) and their behaviors.

import { ARENA, ENEMY_CONFIG, WAVE_CONFIG } from './config.js';

let nextEnemyId = 1;

export function resetEnemyIds() {
  nextEnemyId = 1;
}

export function createEnemy(kind, x, y, wave, rand) {
  const spec = ENEMY_CONFIG[kind];
  const speedScale = Math.min(
    WAVE_CONFIG.maxSpeedScale,
    1 + Math.max(0, wave - 1) * WAVE_CONFIG.speedScalePerWave,
  );
  const angle = rand() * Math.PI * 2;

  return {
    id: nextEnemyId++,
    kind,
    x,
    y,
    vx: 0,
    vy: 0,
    hp: spec.hp,
    maxHp: spec.hp,
    radius: spec.radius,
    blastRadius: spec.blastRadius,
    blastDamage: spec.blastDamage,
    harmsPlayer: Boolean(spec.harmsPlayer),
    color: spec.color,
    core: spec.core,
    angle,
    spin: (rand() > 0.5 ? 1 : -1) * (1.2 + rand() * 1.4),
    age: 0,
    hitFlash: 0,
    speedScale,
    dead: false,
    pendingBlast: false,
    blastImmunity: 0,
    // Darter state machine
    phase: 'stalk',
    phaseTimer: 0.75 + rand() * 0.7,
    dashDirX: 1,
    dashDirY: 0,
    wobbleOffset: rand() * Math.PI * 2,
  };
}

export function updateEnemy(enemy, player, dt) {
  enemy.age += dt;
  if (enemy.hitFlash > 0) enemy.hitFlash = Math.max(0, enemy.hitFlash - dt);
  if (enemy.blastImmunity > 0) enemy.blastImmunity = Math.max(0, enemy.blastImmunity - dt);

  const dx = player.x - enemy.x;
  const dy = player.y - enemy.y;
  const dist = Math.hypot(dx, dy) || 1;
  const dirX = dx / dist;
  const dirY = dy / dist;

  if (enemy.kind === 'drifter') {
    const baseSpeed = ENEMY_CONFIG.drifter.speed * enemy.speedScale;
    const sway = Math.sin(enemy.age * 2.6 + enemy.wobbleOffset) * 0.34;
    const perpX = -dirY;
    const perpY = dirX;
    const targetVx = (dirX + perpX * sway) * baseSpeed;
    const targetVy = (dirY + perpY * sway) * baseSpeed;
    const blend = Math.min(1, dt * 3.8);
    enemy.vx += (targetVx - enemy.vx) * blend;
    enemy.vy += (targetVy - enemy.vy) * blend;
    enemy.angle += enemy.spin * dt;
  } else if (enemy.kind === 'darter') {
    updateDarter(enemy, dirX, dirY, dist, dt);
  } else if (enemy.kind === 'splitter') {
    const baseSpeed = ENEMY_CONFIG.splitter.speed * enemy.speedScale;
    const blend = Math.min(1, dt * 3.2);
    enemy.vx += (dirX * baseSpeed - enemy.vx) * blend;
    enemy.vy += (dirY * baseSpeed - enemy.vy) * blend;
    enemy.angle += enemy.spin * 0.65 * dt;
  } else if (enemy.kind === 'shard') {
    const baseSpeed = ENEMY_CONFIG.shard.speed * enemy.speedScale;
    const blend = Math.min(1, dt * 4.5);
    enemy.vx += (dirX * baseSpeed - enemy.vx) * blend;
    enemy.vy += (dirY * baseSpeed - enemy.vy) * blend;
    enemy.angle = Math.atan2(enemy.vy, enemy.vx);
  } else if (enemy.kind === 'mine') {
    const damp = Math.exp(-3.4 * dt);
    enemy.vx *= damp;
    enemy.vy *= damp;
    enemy.angle += 0.7 * dt;
  }

  enemy.x += enemy.vx * dt;
  enemy.y += enemy.vy * dt;

  keepEnemyInArena(enemy);
}

function updateDarter(enemy, dirX, dirY, dist, dt) {
  const spec = ENEMY_CONFIG.darter;
  enemy.phaseTimer -= dt;

  if (enemy.phase === 'stalk') {
    const speed = spec.stalkSpeed * enemy.speedScale;
    const blend = Math.min(1, dt * 4.2);
    enemy.vx += (dirX * speed - enemy.vx) * blend;
    enemy.vy += (dirY * speed - enemy.vy) * blend;
    enemy.angle = Math.atan2(dirY, dirX);

    if (enemy.phaseTimer <= 0 && dist < 560) {
      enemy.phase = 'charge';
      enemy.phaseTimer = spec.chargeTime;
      enemy.dashDirX = dirX;
      enemy.dashDirY = dirY;
      enemy.angle = Math.atan2(dirY, dirX);
    }
  } else if (enemy.phase === 'charge') {
    const damp = Math.exp(-9 * dt);
    enemy.vx *= damp;
    enemy.vy *= damp;
    // Track player slightly during first half of charge, then lock line cleanly
    if (enemy.phaseTimer > spec.chargeTime * 0.45) {
      enemy.dashDirX = dirX;
      enemy.dashDirY = dirY;
      enemy.angle = Math.atan2(dirY, dirX);
    }
    if (enemy.phaseTimer <= 0) {
      enemy.phase = 'dash';
      enemy.phaseTimer = spec.dashTime;
      const dashSpeed = spec.dashSpeed * enemy.speedScale;
      enemy.vx = enemy.dashDirX * dashSpeed;
      enemy.vy = enemy.dashDirY * dashSpeed;
    }
  } else if (enemy.phase === 'dash') {
    if (enemy.phaseTimer <= 0) {
      enemy.phase = 'cooldown';
      enemy.phaseTimer = spec.cooldownTime;
    }
  } else {
    const damp = Math.exp(-5.5 * dt);
    enemy.vx *= damp;
    enemy.vy *= damp;
    enemy.angle = Math.atan2(dirY, dirX);
    if (enemy.phaseTimer <= 0) {
      enemy.phase = 'stalk';
      enemy.phaseTimer = 0.65;
    }
  }
}

function keepEnemyInArena(enemy) {
  const minX = ARENA.wallMargin + enemy.radius;
  const maxX = ARENA.width - ARENA.wallMargin - enemy.radius;
  const minY = ARENA.wallMargin + enemy.radius;
  const maxY = ARENA.height - ARENA.wallMargin - enemy.radius;

  if (enemy.x < minX) {
    enemy.x = minX;
    enemy.vx = Math.abs(enemy.vx) * 0.7;
  } else if (enemy.x > maxX) {
    enemy.x = maxX;
    enemy.vx = -Math.abs(enemy.vx) * 0.7;
  }
  if (enemy.y < minY) {
    enemy.y = minY;
    enemy.vy = Math.abs(enemy.vy) * 0.7;
  } else if (enemy.y > maxY) {
    enemy.y = maxY;
    enemy.vy = -Math.abs(enemy.vy) * 0.7;
  }
}

export function createSplitShards(splitter, wave, rand) {
  const count = ENEMY_CONFIG.splitter.shardCount;
  const baseAngle = rand() * Math.PI * 2;
  const shards = [];

  for (let i = 0; i < count; i++) {
    const a = baseAngle + (i * Math.PI * 2) / count;
    const offset = 16;
    const shard = createEnemy(
      'shard',
      splitter.x + Math.cos(a) * offset,
      splitter.y + Math.sin(a) * offset,
      wave,
      rand,
    );
    shard.vx = Math.cos(a) * 260;
    shard.vy = Math.sin(a) * 260;
    shard.blastImmunity = 0.25;
    shards.push(shard);
  }

  return shards;
}

export function getEnemyBlastSpec(enemy) {
  return {
    radius: enemy.blastRadius,
    damage: enemy.blastDamage,
    harmsPlayer: enemy.harmsPlayer,
    color: enemy.color,
    isMine: enemy.kind === 'mine',
  };
}
