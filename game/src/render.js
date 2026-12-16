// Layered Canvas 2D renderer for NOVA CHAIN: arena, entities, chain effects, HUD, and overlays.

import {
  ARENA,
  ENEMY_CONFIG,
  PALETTE,
  PICKUP_CONFIG,
  PLAYER_CONFIG,
  WAVE_CONFIG,
  getChainColor,
} from './config.js';
import { getShakeOffset } from './effects.js';

export function renderGame(ctx, world, viewState) {
  const { mode, aimX, aimY, muted } = viewState;
  const shake = mode === 'playing' ? getShakeOffset(world.effects, world.elapsed) : { x: 0, y: 0 };

  ctx.save();
  drawBackground(ctx, world);

  ctx.save();
  ctx.translate(shake.x, shake.y);

  drawArenaFrame(ctx, world);
  drawPickups(ctx, world);
  drawExplosionRings(ctx, world);
  drawChainLinks(ctx, world);
  drawEnemies(ctx, world);
  drawBullets(ctx, world);

  if (mode !== 'title' && world.player.lives > 0) {
    drawPlayer(ctx, world);
  }

  drawParticles(ctx, world);
  drawFloatTexts(ctx, world);

  if (mode === 'playing') {
    drawAimReticle(ctx, world.player, aimX, aimY);
  }

  ctx.restore();

  if (world.effects.flashAlpha > 0.01 && mode === 'playing') {
    ctx.save();
    ctx.globalAlpha = world.effects.flashAlpha;
    ctx.fillStyle = world.effects.flashColor;
    ctx.fillRect(0, 0, ARENA.width, ARENA.height);
    ctx.restore();
  }

  if (mode === 'playing' || mode === 'paused') {
    drawHud(ctx, world, muted);
    if (world.waveBannerTimer > 0 && mode === 'playing') {
      drawWaveBanner(ctx, world);
    }
  }

  if (mode === 'title') {
    drawTitleOverlay(ctx, world);
  } else if (mode === 'paused') {
    drawPauseOverlay(ctx);
  } else if (mode === 'gameover') {
    drawHud(ctx, world, muted, 0.35);
    drawGameOverOverlay(ctx, world);
  }

  ctx.restore();
}

function drawBackground(ctx, world) {
  const grad = ctx.createRadialGradient(
    ARENA.width * 0.5,
    ARENA.height * 0.5,
    60,
    ARENA.width * 0.5,
    ARENA.height * 0.5,
    ARENA.width * 0.72,
  );
  grad.addColorStop(0, PALETTE.bgCenter);
  grad.addColorStop(1, PALETTE.bgDeep);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, ARENA.width, ARENA.height);

  // Subtle tactical grid
  ctx.save();
  ctx.strokeStyle = PALETTE.gridLine;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = ARENA.wallMargin; x <= ARENA.width - ARENA.wallMargin; x += ARENA.gridStep) {
    ctx.moveTo(x, ARENA.wallMargin);
    ctx.lineTo(x, ARENA.height - ARENA.wallMargin);
  }
  for (let y = ARENA.wallMargin; y <= ARENA.height - ARENA.wallMargin; y += ARENA.gridStep) {
    ctx.moveTo(ARENA.wallMargin, y);
    ctx.lineTo(ARENA.width - ARENA.wallMargin, y);
  }
  ctx.stroke();

  // Subtle grid crosshairs at intersections
  ctx.fillStyle = PALETTE.gridAccent;
  for (let x = ARENA.wallMargin + ARENA.gridStep; x < ARENA.width - ARENA.wallMargin; x += ARENA.gridStep * 2) {
    for (let y = ARENA.wallMargin + ARENA.gridStep; y < ARENA.height - ARENA.wallMargin; y += ARENA.gridStep * 2) {
      ctx.fillRect(x - 1.5, y - 1.5, 3, 3);
    }
  }

  // Drifting starfield dust
  for (const s of world.effects.stars) {
    const twinkle = 0.7 + 0.3 * Math.sin(s.twinkle);
    ctx.globalAlpha = s.alpha * twinkle;
    ctx.fillStyle = s.size > 1.7 ? '#bfe8ff' : '#7ba6e8';
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawArenaFrame(ctx, world) {
  const m = ARENA.wallMargin;
  const w = ARENA.width - m * 2;
  const h = ARENA.height - m * 2;
  const chainColor = world.chainCount >= 2 ? getChainColor(world.chainCount) : PALETTE.borderGlow;

  ctx.save();
  ctx.strokeStyle = PALETTE.borderInner;
  ctx.lineWidth = 2;
  ctx.strokeRect(m, m, w, h);

  // Glowing corner brackets
  const len = 34;
  ctx.strokeStyle = chainColor;
  ctx.lineWidth = 3.5;
  ctx.shadowColor = chainColor;
  ctx.shadowBlur = 14;
  ctx.beginPath();
  // Top-left
  ctx.moveTo(m, m + len);
  ctx.lineTo(m, m);
  ctx.lineTo(m + len, m);
  // Top-right
  ctx.moveTo(m + w - len, m);
  ctx.lineTo(m + w, m);
  ctx.lineTo(m + w, m + len);
  // Bottom-right
  ctx.moveTo(m + w, m + h - len);
  ctx.lineTo(m + w, m + h);
  ctx.lineTo(m + w - len, m + h);
  // Bottom-left
  ctx.moveTo(m + len, m + h);
  ctx.lineTo(m, m + h);
  ctx.lineTo(m, m + h - len);
  ctx.stroke();
  ctx.restore();
}

function drawPlayer(ctx, world) {
  const p = world.player;

  // Thruster ribbon trail
  if (p.trail.length > 2) {
    ctx.save();
    for (let i = 1; i < p.trail.length; i++) {
      const a = p.trail[i - 1];
      const b = p.trail[i];
      ctx.strokeStyle = p.overdriveTimer > 0 ? PALETTE.overdrive : PALETTE.playerTrail;
      ctx.globalAlpha = b.alpha * 0.45;
      ctx.lineWidth = b.alpha * 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Invulnerability blink
  if (p.invulnTimer > 0 && Math.floor(p.invulnTimer * 16) % 2 === 0) {
    ctx.save();
    ctx.globalAlpha = 0.35;
  } else {
    ctx.save();
  }

  ctx.translate(p.x, p.y);

  // Shield hexagonal barrier
  if (p.shieldTimer > 0) {
    const pulse = 1 + Math.sin(world.elapsed * 7) * 0.05;
    const shieldR = (p.radius + 14) * pulse;
    ctx.save();
    ctx.rotate(world.elapsed * 0.8);
    ctx.strokeStyle = PALETTE.shield;
    ctx.fillStyle = 'rgba(56, 232, 255, 0.12)';
    ctx.lineWidth = 2.6;
    ctx.shadowColor = PALETTE.shield;
    ctx.shadowBlur = 16;
    drawPolygon(ctx, 6, shieldR);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  ctx.rotate(p.angle);

  // Engine flame
  const flameLen = (p.thrusting ? 18 : 10) + Math.sin(world.elapsed * 45) * 4;
  ctx.fillStyle = p.overdriveTimer > 0 ? PALETTE.overdrive : '#64e8ff';
  ctx.shadowColor = p.overdriveTimer > 0 ? PALETTE.overdrive : PALETTE.player;
  ctx.shadowBlur = 14;
  ctx.beginPath();
  ctx.moveTo(-11, -5.5);
  ctx.lineTo(-11 - flameLen, 0);
  ctx.lineTo(-11, 5.5);
  ctx.closePath();
  ctx.fill();

  // Overdrive wing glow
  if (p.overdriveTimer > 0) {
    ctx.strokeStyle = PALETTE.overdrive;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(14, 0);
    ctx.lineTo(-14, -17);
    ctx.lineTo(-8, 0);
    ctx.lineTo(-14, 17);
    ctx.closePath();
    ctx.stroke();
  }

  // Cyan delta hull
  ctx.fillStyle = PALETTE.player;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.shadowColor = PALETTE.player;
  ctx.shadowBlur = 16;
  ctx.beginPath();
  ctx.moveTo(20, 0);
  ctx.lineTo(-13, -14);
  ctx.lineTo(-7, 0);
  ctx.lineTo(-13, 14);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Bright cockpit core
  ctx.fillStyle = PALETTE.playerCore;
  ctx.beginPath();
  ctx.moveTo(9, 0);
  ctx.lineTo(-3, -4.5);
  ctx.lineTo(-3, 4.5);
  ctx.closePath();
  ctx.fill();

  // Muzzle flash
  if (p.muzzleFlash > 0) {
    ctx.fillStyle = p.overdriveTimer > 0 ? PALETTE.bulletOverdrive : '#ffffff';
    ctx.beginPath();
    ctx.arc(23, 0, 6.5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawBullets(ctx, world) {
  ctx.save();
  for (const b of world.bullets) {
    const color = b.overdrive ? PALETTE.bulletOverdrive : PALETTE.bullet;
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.angle);
    ctx.shadowColor = color;
    ctx.shadowBlur = 12;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(-10, -3.2, 18, 6.4, 3.2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.roundRect(-5, -1.5, 11, 3, 1.5);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

function drawEnemies(ctx, world) {
  for (const e of world.enemies) {
    if (e.dead) continue;
    drawSingleEnemy(ctx, e, world.elapsed);
  }
}

function drawSingleEnemy(ctx, e, time) {
  ctx.save();
  ctx.translate(e.x, e.y);

  // Darter charge telegraph sightline
  if (e.kind === 'darter' && e.phase === 'charge') {
    const chargeProgress = 1 - Math.max(0, e.phaseTimer / ENEMY_CONFIG.darter.chargeTime);
    ctx.save();
    ctx.strokeStyle = PALETTE.darterTelegraph;
    ctx.lineWidth = 2 + chargeProgress * 2.5;
    ctx.setLineDash([12, 8]);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(e.dashDirX * 360, e.dashDirY * 360);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = '#ffcb6b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, e.radius + 16 * (1 - chargeProgress), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Mine volatile blast-radius danger ring
  if (e.kind === 'mine') {
    const pulse = 0.5 + 0.5 * Math.sin(time * 5.2 + e.id);
    ctx.save();
    ctx.rotate(time * 0.45);
    ctx.strokeStyle = PALETTE.mineDanger;
    ctx.fillStyle = `rgba(255, 51, 75, ${0.035 + pulse * 0.035})`;
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 8]);
    ctx.beginPath();
    ctx.arc(0, 0, e.blastRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  const fillColor = e.hitFlash > 0 ? '#ffffff' : e.color;
  ctx.rotate(e.angle);
  ctx.shadowColor = e.color;
  ctx.shadowBlur = 15;
  ctx.fillStyle = fillColor;
  ctx.strokeStyle = e.core;
  ctx.lineWidth = 2;

  if (e.kind === 'drifter') {
    // 4-point neon diamond star
    const r = e.radius;
    const inner = r * 0.48;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const rad = i % 2 === 0 ? r * 1.12 : inner;
      const px = Math.cos(a) * rad;
      const py = Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = e.core;
    ctx.beginPath();
    ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (e.kind === 'darter') {
    // Sharp orange interceptor chevron
    const r = e.radius;
    ctx.beginPath();
    ctx.moveTo(r * 1.35, 0);
    ctx.lineTo(-r * 0.95, -r * 0.95);
    ctx.lineTo(-r * 0.35, 0);
    ctx.lineTo(-r * 0.95, r * 0.95);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = e.core;
    ctx.beginPath();
    ctx.moveTo(r * 0.65, 0);
    ctx.lineTo(-r * 0.2, -r * 0.32);
    ctx.lineTo(-r * 0.2, r * 0.32);
    ctx.closePath();
    ctx.fill();
  } else if (e.kind === 'splitter') {
    // Armored emerald hexagon with dual cores
    drawPolygon(ctx, 6, e.radius);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#072415';
    drawPolygon(ctx, 6, e.radius * 0.58);
    ctx.fill();

    ctx.fillStyle = e.core;
    if (e.hp >= 2) {
      ctx.beginPath();
      ctx.arc(-5.5, 0, 3.6, 0, Math.PI * 2);
      ctx.arc(5.5, 0, 3.6, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (e.kind === 'shard') {
    // Fast lime triangular dart
    const r = e.radius;
    ctx.beginPath();
    ctx.moveTo(r * 1.35, 0);
    ctx.lineTo(-r * 0.9, -r * 0.85);
    ctx.lineTo(-r * 0.9, r * 0.85);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (e.kind === 'mine') {
    // Pulsing spiked crimson mine
    const pulse = 1 + Math.sin(time * 7.5 + e.id) * 0.1;
    const outer = e.radius * 1.24 * pulse;
    const inner = e.radius * 0.72 * pulse;
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8;
      const rad = i % 2 === 0 ? outer : inner;
      const px = Math.cos(a) * rad;
      const py = Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, 5.5 * pulse, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawPickups(ctx, world) {
  for (const p of world.pickups) {
    const spec = PICKUP_CONFIG[p.kind];
    const bob = Math.sin(world.elapsed * 5 + p.x) * 3;
    const blink = p.life < 2.4 && Math.floor(p.life * 10) % 2 === 0 ? 0.45 : 1;

    ctx.save();
    ctx.translate(p.x, p.y + bob);
    ctx.globalAlpha = blink;
    ctx.shadowColor = spec.color;
    ctx.shadowBlur = 16;

    // Soft glow ring
    ctx.strokeStyle = spec.color;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, 0, p.radius + 5 + Math.sin(world.elapsed * 6) * 2, 0, Math.PI * 2);
    ctx.stroke();

    if (p.kind === 'prism') {
      ctx.rotate(world.elapsed * 2.2);
      ctx.fillStyle = PALETTE.prism;
      ctx.strokeStyle = PALETTE.prismAccent;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(0, -p.radius);
      ctx.lineTo(p.radius * 0.85, 0);
      ctx.lineTo(0, p.radius);
      ctx.lineTo(-p.radius * 0.85, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (p.kind === 'shield') {
      ctx.fillStyle = 'rgba(56, 232, 255, 0.28)';
      ctx.strokeStyle = PALETTE.shield;
      ctx.lineWidth = 2.6;
      drawPolygon(ctx, 6, p.radius);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      drawPolygon(ctx, 6, p.radius * 0.42);
      ctx.fill();
    } else {
      ctx.fillStyle = PALETTE.overdrive;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(4, -p.radius);
      ctx.lineTo(-7, 2);
      ctx.lineTo(0, 2);
      ctx.lineTo(-4, p.radius);
      ctx.lineTo(7, -2);
      ctx.lineTo(0, -2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();
  }
}

function drawExplosionRings(ctx, world) {
  ctx.save();
  for (const r of world.effects.rings) {
    const t = 1 - Math.max(0, r.life / r.maxLife);
    const eased = 1 - Math.pow(1 - t, 3);
    const radius = r.startRadius + (r.endRadius - r.startRadius) * eased;
    const alpha = Math.max(0, 1 - t);

    ctx.save();
    ctx.beginPath();
    ctx.arc(r.x, r.y, radius, 0, Math.PI * 2);

    ctx.globalAlpha = alpha * r.fillAlpha;
    ctx.fillStyle = r.color;
    ctx.fill();

    ctx.globalAlpha = Math.min(1, alpha * 1.15);
    ctx.strokeStyle = r.color;
    ctx.lineWidth = r.lineWidth * (0.55 + 0.45 * alpha);
    ctx.shadowColor = r.color;
    ctx.shadowBlur = 18;
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

function drawChainLinks(ctx, world) {
  ctx.save();
  for (const link of world.effects.chainLinks) {
    const alpha = Math.max(0, link.life / link.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = link.color;
    ctx.lineWidth = 4.5 * alpha + 1.2;
    ctx.shadowColor = link.color;
    ctx.shadowBlur = 16;

    const midX = (link.x1 + link.x2) * 0.5;
    const midY = (link.y1 + link.y2) * 0.5;
    const dx = link.x2 - link.x1;
    const dy = link.y2 - link.y1;
    const perpX = -dy * 0.12;
    const perpY = dx * 0.12;

    ctx.beginPath();
    ctx.moveTo(link.x1, link.y1);
    ctx.lineTo(midX + perpX, midY + perpY);
    ctx.lineTo(link.x2, link.y2);
    ctx.stroke();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

function drawParticles(ctx, world) {
  ctx.save();
  for (const p of world.effects.particles) {
    const alpha = Math.max(0, p.life / p.maxLife);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    ctx.shadowColor = p.color;
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * (0.4 + 0.6 * alpha), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawFloatTexts(ctx, world) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const ft of world.effects.floatTexts) {
    const alpha = Math.min(1, (ft.life / ft.maxLife) * 1.5);
    const fontSize = Math.round(21 * ft.scale);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = `900 ${fontSize}px "Trebuchet MS", system-ui, sans-serif`;
    ctx.lineWidth = 4.5;
    ctx.strokeStyle = 'rgba(4, 8, 22, 0.9)';
    ctx.strokeText(ft.text, ft.x, ft.y);
    ctx.fillStyle = ft.color;
    ctx.shadowColor = ft.color;
    ctx.shadowBlur = 12;
    ctx.fillText(ft.text, ft.x, ft.y);
    ctx.restore();
  }
  ctx.restore();
}

function drawAimReticle(ctx, player, aimX, aimY) {
  ctx.save();
  // Faint sightline from ship to reticle
  ctx.strokeStyle = 'rgba(60, 242, 255, 0.14)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([6, 10]);
  ctx.beginPath();
  ctx.moveTo(player.x, player.y);
  ctx.lineTo(aimX, aimY);
  ctx.stroke();
  ctx.setLineDash([]);

  // Crisp reticle crosshair
  ctx.translate(aimX, aimY);
  ctx.strokeStyle = PALETTE.player;
  ctx.lineWidth = 2;
  ctx.shadowColor = PALETTE.player;
  ctx.shadowBlur = 10;
  ctx.beginPath();
  ctx.arc(0, 0, 11, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(-17, 0);
  ctx.lineTo(-7, 0);
  ctx.moveTo(7, 0);
  ctx.lineTo(17, 0);
  ctx.moveTo(0, -17);
  ctx.lineTo(0, -7);
  ctx.moveTo(0, 7);
  ctx.lineTo(0, 17);
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(0, 0, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawHud(ctx, world, muted, opacity = 1) {
  ctx.save();
  ctx.globalAlpha = opacity;

  // TOP-LEFT: WAVE BADGE
  drawHudBox(ctx, 42, 36, 168, 62, PALETTE.borderGlow);
  ctx.fillStyle = PALETTE.hudMuted;
  ctx.font = '800 13px "Trebuchet MS", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('WAVE', 58, 45);
  ctx.fillStyle = PALETTE.player;
  ctx.font = '900 32px "Trebuchet MS", system-ui, sans-serif';
  ctx.shadowColor = PALETTE.player;
  ctx.shadowBlur = 10;
  ctx.fillText(String(world.wave), 58, 60);
  ctx.shadowBlur = 0;

  // Remaining enemies indicator inside wave box
  const leftCount = world.enemies.length + world.spawnQueue.length;
  ctx.fillStyle = PALETTE.hudMuted;
  ctx.font = '700 12px "Trebuchet MS", system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`HOSTILES`, 196, 48);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = '800 20px "Trebuchet MS", system-ui, sans-serif';
  ctx.fillText(String(leftCount), 196, 66);

  // TOP-CENTER: SCORE + CHAIN MULTIPLIER BAR
  const scoreBoxW = 300;
  const scoreBoxX = ARENA.width * 0.5 - scoreBoxW * 0.5;
  const chainActive = world.chainCount >= 2 && world.chainTimer > 0;
  const chainColor = getChainColor(world.chainCount);
  drawHudBox(ctx, scoreBoxX, 32, scoreBoxW, chainActive ? 104 : 68, chainActive ? chainColor : PALETTE.borderGlow);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillStyle = PALETTE.hudMuted;
  ctx.font = '800 13px "Trebuchet MS", system-ui, sans-serif';
  ctx.fillText('SCORE', ARENA.width * 0.5, 40);

  ctx.fillStyle = PALETTE.hudText;
  ctx.font = '900 38px "Trebuchet MS", system-ui, sans-serif';
  ctx.shadowColor = chainActive ? chainColor : PALETTE.player;
  ctx.shadowBlur = 12;
  ctx.fillText(world.score.toLocaleString('en-US'), ARENA.width * 0.5, 55);
  ctx.shadowBlur = 0;

  if (chainActive) {
    ctx.fillStyle = chainColor;
    ctx.font = '900 18px "Trebuchet MS", system-ui, sans-serif';
    ctx.shadowColor = chainColor;
    ctx.shadowBlur = 10;
    ctx.fillText(`CHAIN x${world.chainCount}`, ARENA.width * 0.5, 97);
    ctx.shadowBlur = 0;

    // Chain grace progress bar
    const barW = 244;
    const barH = 8;
    const barX = ARENA.width * 0.5 - barW * 0.5;
    const barY = 120;
    const ratio = Math.max(0, Math.min(1, world.chainTimer / Math.max(0.1, world.chainMaxTimer)));
    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.beginPath();
    ctx.roundRect(barX, barY, barW, barH, 4);
    ctx.fill();
    ctx.fillStyle = chainColor;
    ctx.shadowColor = chainColor;
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.roundRect(barX, barY, barW * ratio, barH, 4);
    ctx.fill();
    ctx.shadowBlur = 0;
  }

  // TOP-RIGHT: LIVES (SHIP ICONS)
  drawHudBox(ctx, ARENA.width - 216, 36, 174, 62, PALETTE.player);
  ctx.textAlign = 'right';
  ctx.textBaseline = 'top';
  ctx.fillStyle = PALETTE.hudMuted;
  ctx.font = '800 13px "Trebuchet MS", system-ui, sans-serif';
  ctx.fillText('LIVES', ARENA.width - 56, 44);

  for (let i = 0; i < PLAYER_CONFIG.maxLives; i++) {
    const shipX = ARENA.width - 178 + i * 44;
    const shipY = 74;
    const alive = i < world.player.lives;
    drawMiniShipIcon(ctx, shipX, shipY, alive);
  }

  // BOTTOM-LEFT: ACTIVE POWERUPS (SHIELD & OVERDRIVE)
  let badgeY = ARENA.height - 76;
  if (world.player.overdriveTimer > 0) {
    drawPowerupBadge(
      ctx,
      44,
      badgeY,
      'OVERDRIVE x2',
      world.player.overdriveTimer,
      PICKUP_CONFIG.overdrive.duration,
      PALETTE.overdrive,
    );
    badgeY -= 48;
  }
  if (world.player.shieldTimer > 0) {
    drawPowerupBadge(
      ctx,
      44,
      badgeY,
      'SHIELD',
      world.player.shieldTimer,
      PICKUP_CONFIG.shield.duration,
      PALETTE.shield,
    );
  }

  // BOTTOM-RIGHT: COMPACT CONTROLS / AUDIO STATUS
  ctx.textAlign = 'right';
  ctx.textBaseline = 'bottom';
  ctx.fillStyle = 'rgba(150, 180, 220, 0.65)';
  ctx.font = '700 13px "Trebuchet MS", system-ui, sans-serif';
  ctx.fillText(
    `${muted ? 'MUTED' : 'AUDIO ON'} [M]  •  PAUSE [P]`,
    ARENA.width - 42,
    ARENA.height - 38,
  );

  ctx.restore();
}

function drawHudBox(ctx, x, y, w, h, borderColor) {
  ctx.save();
  ctx.fillStyle = PALETTE.hudPanel;
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 2;
  ctx.shadowColor = borderColor;
  ctx.shadowBlur = 10;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawMiniShipIcon(ctx, x, y, active) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-Math.PI / 2);
  ctx.beginPath();
  ctx.moveTo(13, 0);
  ctx.lineTo(-9, -10);
  ctx.lineTo(-4, 0);
  ctx.lineTo(-9, 10);
  ctx.closePath();

  if (active) {
    ctx.fillStyle = PALETTE.player;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.6;
    ctx.shadowColor = PALETTE.player;
    ctx.shadowBlur = 10;
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.strokeStyle = 'rgba(110, 145, 190, 0.35)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }
  ctx.restore();
}

function drawPowerupBadge(ctx, x, y, label, remaining, total, color) {
  const w = 186;
  const h = 38;
  const ratio = Math.max(0, Math.min(1, remaining / total));
  drawHudBox(ctx, x, y, w, h, color);

  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = color;
  ctx.font = '900 13px "Trebuchet MS", system-ui, sans-serif';
  ctx.fillText(label, x + 12, y + 6);

  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = '800 13px "Trebuchet MS", system-ui, sans-serif';
  ctx.fillText(`${remaining.toFixed(1)}s`, x + w - 12, y + 6);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.beginPath();
  ctx.roundRect(x + 12, y + 25, w - 24, 6, 3);
  ctx.fill();

  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x + 12, y + 25, (w - 24) * ratio, 6, 3);
  ctx.fill();
  ctx.restore();
}

function drawWaveBanner(ctx, world) {
  const progress = world.waveBannerTimer / WAVE_CONFIG.bannerDuration;
  const alpha = progress > 0.85
    ? (1 - progress) / 0.15
    : progress < 0.2
      ? progress / 0.2
      : 1;

  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.fillStyle = 'rgba(6, 12, 30, 0.65)';
  ctx.fillRect(0, ARENA.height * 0.5 - 52, ARENA.width, 104);

  ctx.strokeStyle = PALETTE.player;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, ARENA.height * 0.5 - 52);
  ctx.lineTo(ARENA.width, ARENA.height * 0.5 - 52);
  ctx.moveTo(0, ARENA.height * 0.5 + 52);
  ctx.lineTo(ARENA.width, ARENA.height * 0.5 + 52);
  ctx.stroke();

  ctx.fillStyle = PALETTE.hudText;
  ctx.font = '900 54px "Trebuchet MS", system-ui, sans-serif';
  ctx.shadowColor = PALETTE.player;
  ctx.shadowBlur = 20;
  ctx.fillText(`WAVE ${world.wave}`, ARENA.width * 0.5, ARENA.height * 0.5 - 6);

  ctx.shadowBlur = 0;
  ctx.fillStyle = PALETTE.overdrive;
  ctx.font = '800 16px "Trebuchet MS", system-ui, sans-serif';
  ctx.fillText('CHAIN EXPLOSIONS FOR MULTIPLIED SCORE', ARENA.width * 0.5, ARENA.height * 0.5 + 31);
  ctx.restore();
}

function drawTitleOverlay(ctx, world) {
  ctx.save();

  // Center vignette card
  const cardW = 840;
  const cardH = 510;
  const cardX = (ARENA.width - cardW) * 0.5;
  const cardY = (ARENA.height - cardH) * 0.5;

  ctx.fillStyle = 'rgba(5, 10, 26, 0.82)';
  ctx.strokeStyle = PALETTE.player;
  ctx.lineWidth = 2.5;
  ctx.shadowColor = PALETTE.player;
  ctx.shadowBlur = 24;
  ctx.beginPath();
  ctx.roundRect(cardX, cardY, cardW, cardH, 18);
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Subtitle kicker
  ctx.fillStyle = PALETTE.overdrive;
  ctx.font = '800 16px "Trebuchet MS", system-ui, sans-serif';
  ctx.fillText('NEON CHAIN-REACTION ARENA SHOOTER', ARENA.width * 0.5, cardY + 56);

  // Main logo
  const logoGrad = ctx.createLinearGradient(cardX + 160, cardY + 80, cardX + cardW - 160, cardY + 150);
  logoGrad.addColorStop(0, '#4ef4ff');
  logoGrad.addColorStop(0.5, '#ffffff');
  logoGrad.addColorStop(1, '#ff449f');

  ctx.font = '900 84px "Trebuchet MS", system-ui, sans-serif';
  ctx.shadowColor = '#3cf2ff';
  ctx.shadowBlur = 28;
  ctx.fillStyle = logoGrad;
  ctx.fillText('NOVA CHAIN', ARENA.width * 0.5, cardY + 126);
  ctx.shadowBlur = 0;

  // Core 10-second rule pitch (two lines so it stays inside the card)
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = '700 20px "Trebuchet MS", system-ui, sans-serif';
  ctx.fillText('Blast one enemy to detonate nearby foes —', ARENA.width * 0.5, cardY + 186);
  ctx.fillText('stack CHAIN multipliers for huge scores.', ARENA.width * 0.5, cardY + 212);

  // Enemy legend row
  const legendY = cardY + 266;
  const legendItems = [
    { kind: 'drifter', name: 'DRIFTER', note: 'Swarms in packs', color: PALETTE.drifter },
    { kind: 'darter', name: 'DARTER', note: 'Charges & dashes', color: PALETTE.darter },
    { kind: 'splitter', name: 'SPLITTER', note: 'Splits into 2 shards', color: PALETTE.splitter },
    { kind: 'mine', name: 'MINE', note: 'Huge chain blast!', color: PALETTE.mine },
  ];
  const colW = 186;
  const startX = ARENA.width * 0.5 - colW * 1.5;

  legendItems.forEach((item, idx) => {
    const cx = startX + idx * colW;
    ctx.fillStyle = 'rgba(14, 24, 52, 0.85)';
    ctx.strokeStyle = item.color;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(cx - 82, legendY - 38, 164, 82, 10);
    ctx.fill();
    ctx.stroke();

    // Miniature actual enemy silhouette icon
    drawLegendEnemyIcon(ctx, item.kind, cx, legendY - 14, item.color);

    ctx.fillStyle = PALETTE.hudText;
    ctx.font = '900 14px "Trebuchet MS", system-ui, sans-serif';
    ctx.fillText(item.name, cx, legendY + 10);

    ctx.fillStyle = PALETTE.hudMuted;
    ctx.font = '700 12px "Trebuchet MS", system-ui, sans-serif';
    ctx.fillText(item.note, cx, legendY + 29);
  });

  // Controls strip
  ctx.fillStyle = '#c4d8f5';
  ctx.font = '700 16px "Trebuchet MS", system-ui, sans-serif';
  ctx.fillText(
    'MOVE: WASD / ARROWS   •   AIM: MOUSE   •   FIRE: CLICK / SPACE   •   PAUSE: P   •   MUTE: M',
    ARENA.width * 0.5,
    cardY + 356,
  );

  // Start button
  const pulse = 0.85 + 0.15 * Math.sin(world.elapsed * 4.5);
  const btnW = 420;
  const btnH = 58;
  const btnX = ARENA.width * 0.5 - btnW * 0.5;
  const btnY = cardY + 394;

  ctx.fillStyle = `rgba(60, 242, 255, ${0.18 * pulse})`;
  ctx.strokeStyle = PALETTE.player;
  ctx.lineWidth = 2.6;
  ctx.shadowColor = PALETTE.player;
  ctx.shadowBlur = 18;
  ctx.beginPath();
  ctx.roundRect(btnX, btnY, btnW, btnH, 12);
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 22px "Trebuchet MS", system-ui, sans-serif';
  ctx.fillText('CLICK OR PRESS ENTER TO START', ARENA.width * 0.5, btnY + btnH * 0.5 + 1);

  if (world.bestScore > 0) {
    ctx.fillStyle = PALETTE.overdrive;
    ctx.font = '800 15px "Trebuchet MS", system-ui, sans-serif';
    ctx.fillText(`BEST SCORE: ${world.bestScore.toLocaleString('en-US')}`, ARENA.width * 0.5, cardY + 478);
  }

  ctx.restore();
}

function drawPauseOverlay(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(4, 8, 22, 0.72)';
  ctx.fillRect(0, 0, ARENA.width, ARENA.height);

  const boxW = 460;
  const boxH = 220;
  const boxX = (ARENA.width - boxW) * 0.5;
  const boxY = (ARENA.height - boxH) * 0.5;
  drawHudBox(ctx, boxX, boxY, boxW, boxH, PALETTE.player);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 52px "Trebuchet MS", system-ui, sans-serif';
  ctx.shadowColor = PALETTE.player;
  ctx.shadowBlur = 18;
  ctx.fillText('PAUSED', ARENA.width * 0.5, boxY + 76);
  ctx.shadowBlur = 0;

  ctx.fillStyle = PALETTE.player;
  ctx.font = '800 20px "Trebuchet MS", system-ui, sans-serif';
  ctx.fillText('PRESS P OR ESC TO RESUME', ARENA.width * 0.5, boxY + 136);

  ctx.fillStyle = PALETTE.hudMuted;
  ctx.font = '700 15px "Trebuchet MS", system-ui, sans-serif';
  ctx.fillText('R: RESTART RUN   •   M: TOGGLE AUDIO', ARENA.width * 0.5, boxY + 174);
  ctx.restore();
}

function drawGameOverOverlay(ctx, world) {
  ctx.save();
  ctx.fillStyle = 'rgba(4, 7, 18, 0.68)';
  ctx.fillRect(0, 0, ARENA.width, ARENA.height);

  const cardW = 660;
  const cardH = 440;
  const cardX = (ARENA.width - cardW) * 0.5;
  const cardY = (ARENA.height - cardH) * 0.5;

  ctx.fillStyle = 'rgba(8, 12, 28, 0.9)';
  ctx.strokeStyle = PALETTE.mine;
  ctx.lineWidth = 3;
  ctx.shadowColor = PALETTE.mine;
  ctx.shadowBlur = 24;
  ctx.beginPath();
  ctx.roundRect(cardX, cardY, cardW, cardH, 18);
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.fillStyle = PALETTE.mine;
  ctx.font = '900 64px "Trebuchet MS", system-ui, sans-serif';
  ctx.shadowColor = PALETTE.mine;
  ctx.shadowBlur = 22;
  ctx.fillText('GAME OVER', ARENA.width * 0.5, cardY + 70);
  ctx.shadowBlur = 0;

  if (world.lastDeathReason) {
    ctx.fillStyle = '#ff9aa8';
    ctx.font = '800 16px "Trebuchet MS", system-ui, sans-serif';
    ctx.fillText(world.lastDeathReason, ARENA.width * 0.5, cardY + 116);
  }

  ctx.fillStyle = PALETTE.hudMuted;
  ctx.font = '800 16px "Trebuchet MS", system-ui, sans-serif';
  ctx.fillText('FINAL SCORE', ARENA.width * 0.5, cardY + 162);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 72px "Trebuchet MS", system-ui, sans-serif';
  ctx.shadowColor = PALETTE.player;
  ctx.shadowBlur = 20;
  ctx.fillText(world.score.toLocaleString('en-US'), ARENA.width * 0.5, cardY + 216);
  ctx.shadowBlur = 0;

  // Three summary stat pills
  const statsY = cardY + 300;
  const stats = [
    { label: 'WAVE REACHED', value: `WAVE ${world.wave}`, color: PALETTE.player },
    { label: 'BEST CHAIN', value: `x${Math.max(1, world.maxChain)}`, color: PALETTE.drifter },
    { label: 'BEST SCORE', value: world.bestScore.toLocaleString('en-US'), color: PALETTE.overdrive },
  ];
  const pillW = 186;
  const gap = 18;
  const rowStart = ARENA.width * 0.5 - (pillW * 3 + gap * 2) * 0.5;

  stats.forEach((st, i) => {
    const px = rowStart + i * (pillW + gap);
    ctx.fillStyle = 'rgba(15, 24, 48, 0.88)';
    ctx.strokeStyle = st.color;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(px, statsY - 32, pillW, 64, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = PALETTE.hudMuted;
    ctx.font = '800 12px "Trebuchet MS", system-ui, sans-serif';
    ctx.fillText(st.label, px + pillW * 0.5, statsY - 12);

    ctx.fillStyle = st.color;
    ctx.font = '900 24px "Trebuchet MS", system-ui, sans-serif';
    ctx.fillText(st.value, px + pillW * 0.5, statsY + 13);
  });

  // Instant retry CTA
  const btnW = 360;
  const btnH = 52;
  const btnX = ARENA.width * 0.5 - btnW * 0.5;
  const btnY = cardY + 362;
  ctx.fillStyle = 'rgba(60, 242, 255, 0.2)';
  ctx.strokeStyle = PALETTE.player;
  ctx.lineWidth = 2.4;
  ctx.shadowColor = PALETTE.player;
  ctx.shadowBlur = 14;
  ctx.beginPath();
  ctx.roundRect(btnX, btnY, btnW, btnH, 12);
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 22px "Trebuchet MS", system-ui, sans-serif';
  ctx.fillText('PRESS R TO RETRY', ARENA.width * 0.5, btnY + btnH * 0.5 + 1);

  ctx.restore();
}

function drawLegendEnemyIcon(ctx, kind, x, y, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = color;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.4;
  ctx.shadowColor = color;
  ctx.shadowBlur = 10;

  if (kind === 'drifter') {
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const r = i % 2 === 0 ? 11 : 5;
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (kind === 'darter') {
    ctx.beginPath();
    ctx.moveTo(12, 0);
    ctx.lineTo(-9, -9);
    ctx.lineTo(-3, 0);
    ctx.lineTo(-9, 9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (kind === 'splitter') {
    drawPolygon(ctx, 6, 10.5);
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8;
      const r = i % 2 === 0 ? 11 : 6.5;
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function drawPolygon(ctx, sides, radius) {
  ctx.beginPath();
  for (let i = 0; i < sides; i++) {
    const angle = (i * Math.PI * 2) / sides;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}
