// Visual effects: explosion rings, particles, chain arcs, floating scores, shake, and starfield.

import { ARENA, getChainColor } from './config.js';

export function createEffects(rand) {
  const effects = {
    stars: [],
    particles: [],
    rings: [],
    chainLinks: [],
    floatTexts: [],
    shakeTime: 0,
    shakeDuration: 0.2,
    shakeIntensity: 0,
    flashAlpha: 0,
    flashColor: 'rgba(255, 42, 74, 0.4)',
  };
  initStarfield(effects, rand);
  return effects;
}

export function initStarfield(effects, rand) {
  effects.stars = [];
  for (let i = 0; i < 96; i++) {
    const layer = i % 3;
    effects.stars.push({
      x: rand() * ARENA.width,
      y: rand() * ARENA.height,
      size: layer === 2 ? 2.1 : layer === 1 ? 1.4 : 0.9,
      speedX: (layer + 1) * -4.5,
      speedY: (layer + 1) * 2.2,
      alpha: 0.22 + rand() * 0.55,
      twinkle: rand() * Math.PI * 2,
    });
  }
}

export function spawnExplosion(effects, x, y, blastRadius, baseColor, chainLevel, isMine, rand) {
  const ringColor = chainLevel >= 2 ? getChainColor(chainLevel) : baseColor;
  const ringLife = isMine ? 0.52 : 0.38;

  effects.rings.push({
    x,
    y,
    startRadius: 12,
    endRadius: blastRadius,
    life: ringLife,
    maxLife: ringLife,
    color: ringColor,
    lineWidth: isMine ? 5.5 : 3.5 + Math.min(chainLevel, 5) * 0.45,
    fillAlpha: isMine ? 0.24 : 0.16,
  });

  // Crisp inner white flash ring
  effects.rings.push({
    x,
    y,
    startRadius: 6,
    endRadius: blastRadius * 0.62,
    life: ringLife * 0.65,
    maxLife: ringLife * 0.65,
    color: '#ffffff',
    lineWidth: 2.2,
    fillAlpha: 0.12,
  });

  const sparkCount = isMine ? 34 : 18 + Math.min(chainLevel, 6) * 3;
  for (let i = 0; i < sparkCount; i++) {
    const angle = (Math.PI * 2 * i) / sparkCount + (rand() - 0.5) * 0.35;
    const speed = (isMine ? 160 : 110) + rand() * (isMine ? 340 : 250);
    const life = 0.26 + rand() * 0.38;
    effects.particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      size: 2.2 + rand() * (isMine ? 3.8 : 2.8),
      life,
      maxLife: life,
      color: i % 3 === 0 ? '#ffffff' : ringColor,
      drag: 3.6,
    });
  }

  const shake = isMine ? 13 : Math.min(11, 3.5 + chainLevel * 1.4);
  addShake(effects, shake, isMine ? 0.3 : 0.18);
}

export function spawnChainLink(effects, x1, y1, x2, y2, color) {
  effects.chainLinks.push({
    x1,
    y1,
    x2,
    y2,
    color,
    life: 0.36,
    maxLife: 0.36,
  });
}

export function spawnHitSparks(effects, x, y, color, count, rand) {
  for (let i = 0; i < count; i++) {
    const angle = rand() * Math.PI * 2;
    const speed = 80 + rand() * 200;
    const life = 0.16 + rand() * 0.2;
    effects.particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      size: 1.8 + rand() * 2.2,
      life,
      maxLife: life,
      color,
      drag: 5.0,
    });
  }
}

export function spawnFloatText(effects, x, y, text, color, scale = 1) {
  effects.floatTexts.push({
    x,
    y,
    vy: -48 - scale * 10,
    text,
    color,
    scale,
    life: 0.95,
    maxLife: 0.95,
  });
}

export function addShake(effects, intensity, duration = 0.22) {
  if (intensity >= effects.shakeIntensity || effects.shakeTime <= 0) {
    effects.shakeIntensity = intensity;
    effects.shakeDuration = duration;
    effects.shakeTime = duration;
  }
}

export function triggerScreenFlash(effects, color, alpha, shakeIntensity = 0) {
  effects.flashColor = color;
  effects.flashAlpha = Math.max(effects.flashAlpha, alpha);
  if (shakeIntensity > 0) {
    addShake(effects, shakeIntensity, 0.28);
  }
}

export function updateEffects(effects, dt) {
  for (const s of effects.stars) {
    s.x = (s.x + s.speedX * dt + ARENA.width) % ARENA.width;
    s.y = (s.y + s.speedY * dt + ARENA.height) % ARENA.height;
    s.twinkle += dt * 2.4;
  }

  for (let i = effects.particles.length - 1; i >= 0; i--) {
    const p = effects.particles[i];
    p.life -= dt;
    if (p.life <= 0) {
      effects.particles.splice(i, 1);
      continue;
    }
    const damp = Math.exp(-p.drag * dt);
    p.vx *= damp;
    p.vy *= damp;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }

  for (let i = effects.rings.length - 1; i >= 0; i--) {
    const r = effects.rings[i];
    r.life -= dt;
    if (r.life <= 0) {
      effects.rings.splice(i, 1);
    }
  }

  for (let i = effects.chainLinks.length - 1; i >= 0; i--) {
    const link = effects.chainLinks[i];
    link.life -= dt;
    if (link.life <= 0) {
      effects.chainLinks.splice(i, 1);
    }
  }

  for (let i = effects.floatTexts.length - 1; i >= 0; i--) {
    const ft = effects.floatTexts[i];
    ft.life -= dt;
    if (ft.life <= 0) {
      effects.floatTexts.splice(i, 1);
      continue;
    }
    ft.y += ft.vy * dt;
    ft.vy *= Math.exp(-2.2 * dt);
  }

  if (effects.shakeTime > 0) {
    effects.shakeTime = Math.max(0, effects.shakeTime - dt);
    if (effects.shakeTime === 0) effects.shakeIntensity = 0;
  }

  if (effects.flashAlpha > 0) {
    effects.flashAlpha = Math.max(0, effects.flashAlpha - dt * 1.9);
  }
}

export function getShakeOffset(effects, time) {
  if (effects.shakeTime <= 0 || effects.shakeIntensity <= 0) {
    return { x: 0, y: 0 };
  }
  const ratio = effects.shakeTime / Math.max(0.001, effects.shakeDuration);
  const mag = effects.shakeIntensity * ratio;
  return {
    x: Math.sin(time * 95) * mag,
    y: Math.cos(time * 113) * mag,
  };
}
