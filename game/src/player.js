// Player ship physics, drift inertia, aiming, firing, and damage/invulnerability.

import { ARENA, PICKUP_CONFIG, PLAYER_CONFIG } from './config.js';

export function createPlayer() {
  return {
    x: ARENA.width * 0.5,
    y: ARENA.height * 0.5,
    vx: 0,
    vy: 0,
    angle: 0,
    radius: PLAYER_CONFIG.radius,
    lives: PLAYER_CONFIG.maxLives,
    invulnTimer: 0,
    fireTimer: 0,
    shieldTimer: 0,
    overdriveTimer: 0,
    muzzleFlash: 0,
    thrusting: false,
    trail: [],
  };
}

export function updatePlayer(player, moveVec, aimX, aimY, firing, dt) {
  player.thrusting = moveVec.x !== 0 || moveVec.y !== 0;

  if (player.thrusting) {
    player.vx += moveVec.x * PLAYER_CONFIG.accel * dt;
    player.vy += moveVec.y * PLAYER_CONFIG.accel * dt;
  }

  const damp = Math.exp(-PLAYER_CONFIG.drag * dt);
  player.vx *= damp;
  player.vy *= damp;

  const speed = Math.hypot(player.vx, player.vy);
  if (speed > PLAYER_CONFIG.maxSpeed) {
    const scale = PLAYER_CONFIG.maxSpeed / speed;
    player.vx *= scale;
    player.vy *= scale;
  }

  player.x += player.vx * dt;
  player.y += player.vy * dt;

  const minX = ARENA.wallMargin + player.radius;
  const maxX = ARENA.width - ARENA.wallMargin - player.radius;
  const minY = ARENA.wallMargin + player.radius;
  const maxY = ARENA.height - ARENA.wallMargin - player.radius;

  if (player.x < minX) {
    player.x = minX;
    player.vx = Math.abs(player.vx) * 0.3;
  } else if (player.x > maxX) {
    player.x = maxX;
    player.vx = -Math.abs(player.vx) * 0.3;
  }
  if (player.y < minY) {
    player.y = minY;
    player.vy = Math.abs(player.vy) * 0.3;
  } else if (player.y > maxY) {
    player.y = maxY;
    player.vy = -Math.abs(player.vy) * 0.3;
  }

  const dx = aimX - player.x;
  const dy = aimY - player.y;
  if (dx * dx + dy * dy > 1) {
    player.angle = Math.atan2(dy, dx);
  }

  if (player.invulnTimer > 0) player.invulnTimer = Math.max(0, player.invulnTimer - dt);
  if (player.fireTimer > 0) player.fireTimer = Math.max(0, player.fireTimer - dt);
  if (player.shieldTimer > 0) player.shieldTimer = Math.max(0, player.shieldTimer - dt);
  if (player.overdriveTimer > 0) player.overdriveTimer = Math.max(0, player.overdriveTimer - dt);
  if (player.muzzleFlash > 0) player.muzzleFlash = Math.max(0, player.muzzleFlash - dt);

  player.trail.push({ x: player.x, y: player.y, alpha: 1 });
  if (player.trail.length > 14) {
    player.trail.shift();
  }
  for (let i = 0; i < player.trail.length; i++) {
    player.trail[i].alpha = (i + 1) / player.trail.length;
  }

  if (firing && player.fireTimer <= 0) {
    const overdrive = player.overdriveTimer > 0;
    player.fireTimer = overdrive
      ? PLAYER_CONFIG.overdriveFireCooldown
      : PLAYER_CONFIG.fireCooldown;
    player.muzzleFlash = 0.06;

    const cos = Math.cos(player.angle);
    const sin = Math.sin(player.angle);
    return {
      x: player.x + cos * PLAYER_CONFIG.muzzleOffset,
      y: player.y + sin * PLAYER_CONFIG.muzzleOffset,
      vx: cos * PLAYER_CONFIG.bulletSpeed + player.vx * 0.16,
      vy: sin * PLAYER_CONFIG.bulletSpeed + player.vy * 0.16,
      radius: PLAYER_CONFIG.bulletRadius,
      life: PLAYER_CONFIG.bulletLife,
      overdrive,
      angle: player.angle,
    };
  }

  return null;
}

export function damagePlayer(player, sourceX, sourceY) {
  if (player.invulnTimer > 0 || player.lives <= 0) {
    return { hit: false, shieldBlocked: false, dead: false };
  }

  let dx = player.x - sourceX;
  let dy = player.y - sourceY;
  const dist = Math.hypot(dx, dy);
  if (dist < 0.001) {
    dx = 1;
    dy = 0;
  } else {
    dx /= dist;
    dy /= dist;
  }

  if (player.shieldTimer > 0) {
    player.shieldTimer = 0;
    player.invulnTimer = 0.9;
    player.vx = dx * PLAYER_CONFIG.knockbackSpeed * 0.65;
    player.vy = dy * PLAYER_CONFIG.knockbackSpeed * 0.65;
    return { hit: true, shieldBlocked: true, dead: false };
  }

  player.lives = Math.max(0, player.lives - 1);
  player.invulnTimer = PLAYER_CONFIG.invulnDuration;
  player.vx = dx * PLAYER_CONFIG.knockbackSpeed;
  player.vy = dy * PLAYER_CONFIG.knockbackSpeed;

  return {
    hit: true,
    shieldBlocked: false,
    dead: player.lives <= 0,
  };
}

export function grantPickupToPlayer(player, kind) {
  if (kind === 'shield') {
    player.shieldTimer = PICKUP_CONFIG.shield.duration;
  } else if (kind === 'overdrive') {
    player.overdriveTimer = PICKUP_CONFIG.overdrive.duration;
  }
}
