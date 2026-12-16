// NOVA CHAIN tuning constants, arena geometry, and neon color palette.

export const ARENA = {
  width: 1280,
  height: 720,
  wallMargin: 28,
  gridStep: 64,
};

export const PALETTE = {
  bgDeep: '#050918',
  bgCenter: '#0b1430',
  gridLine: 'rgba(66, 152, 255, 0.09)',
  gridAccent: 'rgba(92, 210, 255, 0.16)',
  borderGlow: '#29b6f6',
  borderInner: 'rgba(66, 224, 255, 0.35)',

  player: '#3cf2ff',
  playerCore: '#e6ffff',
  playerTrail: '#1aa6ff',
  bullet: '#7df9ff',
  bulletOverdrive: '#ffe45e',

  drifter: '#ff3ea5',
  drifterCore: '#ffd1ec',
  darter: '#ff8c24',
  darterCore: '#ffe2ba',
  darterTelegraph: 'rgba(255, 140, 36, 0.55)',
  splitter: '#2ef28a',
  splitterCore: '#d8ffea',
  shard: '#9bff4d',
  shardCore: '#f0ffd6',
  mine: '#ff334b',
  mineCore: '#ffd6dc',
  mineDanger: 'rgba(255, 51, 75, 0.38)',

  prism: '#c86bff',
  prismAccent: '#6df7ff',
  shield: '#38e8ff',
  overdrive: '#ffd84a',

  hudText: '#f4f8ff',
  hudMuted: '#8ca6cc',
  hudPanel: 'rgba(7, 13, 32, 0.72)',
  dangerFlash: 'rgba(255, 42, 74, 0.42)',
};

export const CHAIN_COLORS = [
  '#4ef4ff', // x1
  '#ffe14d', // x2
  '#ff9f2e', // x3
  '#ff449f', // x4
  '#c766ff', // x5
  '#ffffff', // x6+
];

export function getChainColor(chainLevel) {
  if (chainLevel <= 1) return CHAIN_COLORS[0];
  const idx = Math.min(chainLevel - 1, CHAIN_COLORS.length - 1);
  return CHAIN_COLORS[idx];
}

export const PLAYER_CONFIG = {
  radius: 15,
  accel: 1850,
  drag: 5.2,
  maxSpeed: 390,
  fireCooldown: 0.145,
  overdriveFireCooldown: 0.072,
  bulletSpeed: 880,
  bulletRadius: 4.5,
  bulletLife: 1.15,
  maxLives: 3,
  invulnDuration: 2.0,
  knockbackSpeed: 420,
  muzzleOffset: 22,
};

export const ENEMY_CONFIG = {
  drifter: {
    label: 'DRIFTER',
    hp: 1,
    radius: 16,
    speed: 118,
    blastRadius: 96,
    blastDamage: 2,
    cost: 1,
    color: PALETTE.drifter,
    core: PALETTE.drifterCore,
  },
  darter: {
    label: 'DARTER',
    hp: 1,
    radius: 15,
    stalkSpeed: 96,
    dashSpeed: 450,
    chargeTime: 0.72,
    dashTime: 0.52,
    cooldownTime: 1.05,
    blastRadius: 106,
    blastDamage: 2,
    cost: 2,
    color: PALETTE.darter,
    core: PALETTE.darterCore,
  },
  splitter: {
    label: 'SPLITTER',
    hp: 2,
    radius: 21,
    speed: 88,
    blastRadius: 112,
    blastDamage: 2,
    shardCount: 2,
    cost: 2,
    color: PALETTE.splitter,
    core: PALETTE.splitterCore,
  },
  shard: {
    label: 'SHARD',
    hp: 1,
    radius: 10,
    speed: 202,
    blastRadius: 78,
    blastDamage: 2,
    cost: 0,
    color: PALETTE.shard,
    core: PALETTE.shardCore,
  },
  mine: {
    label: 'MINE',
    hp: 1,
    radius: 19,
    speed: 18,
    blastRadius: 172,
    blastDamage: 3,
    harmsPlayer: true,
    cost: 2,
    color: PALETTE.mine,
    core: PALETTE.mineCore,
  },
};

export const CHAIN_CONFIG = {
  graceDuration: 2.35,
  prismGraceBonus: 1.5,
  maxGraceDuration: 3.8,
  cascadeDelay: 0.08,
};

export const PICKUP_CONFIG = {
  dropChance: 0.14,
  chainDropBonus: 0.02,
  maxDropChance: 0.28,
  lifetime: 11.5,
  magnetRadius: 120,
  magnetSpeed: 320,
  prism: {
    radius: 13,
    score: 250,
    color: PALETTE.prism,
    label: 'PRISM',
  },
  shield: {
    radius: 14,
    duration: 20.0,
    color: PALETTE.shield,
    label: 'SHIELD',
  },
  overdrive: {
    radius: 14,
    duration: 8.0,
    color: PALETTE.overdrive,
    label: 'OVERDRIVE',
  },
};

export const WAVE_CONFIG = {
  bannerDuration: 3.0,
  baseBudget: 8,
  budgetPerWave: 5,
  baseSpawnInterval: 0.92,
  minSpawnInterval: 0.28,
  speedScalePerWave: 0.07,
  maxSpeedScale: 1.95,
};

export const SCORE_CONFIG = {
  killBase: 100,
  prismBonus: 250,
  waveClearBase: 500,
  waveClearPerWave: 100,
  storageKey: 'nova_chain_best_score_v1',
};
