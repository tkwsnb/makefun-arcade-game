// Procedural WebAudio synthesizer for NOVA CHAIN sound effects and arpeggio BGM.

const CHAIN_SCALE_HZ = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0];
const ARP_NOTES_HZ = [
  130.81, 196.0, 246.94, 261.63,
  146.83, 220.0, 261.63, 293.66,
  164.81, 246.94, 293.66, 329.63,
  146.83, 196.0, 246.94, 220.0,
];

export function createAudio() {
  let ctx = null;
  let master = null;
  let noiseBuffer = null;
  let muted = false;
  let bgmTimer = null;
  let bgmStep = 0;

  function ensureContext() {
    if (muted) return null;
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
      master = ctx.createGain();
      master.gain.value = 0.34;
      master.connect(ctx.destination);
      noiseBuffer = buildNoiseBuffer(ctx);
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function buildNoiseBuffer(audioCtx) {
    const length = Math.floor(audioCtx.sampleRate * 0.45);
    const buffer = audioCtx.createBuffer(1, length, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  function playTone({ type = 'triangle', startFreq, endFreq, duration, volume = 0.2, delay = 0 }) {
    const audioCtx = ensureContext();
    if (!audioCtx || !master) return;
    const now = audioCtx.currentTime + delay;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, now);
    if (endFreq && endFreq !== startFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + Math.min(0.012, duration * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(master);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function playNoise({ duration, volume = 0.2, cutoff = 1200, delay = 0 }) {
    const audioCtx = ensureContext();
    if (!audioCtx || !master || !noiseBuffer) return;
    const now = audioCtx.currentTime + delay;
    const src = audioCtx.createBufferSource();
    src.buffer = noiseBuffer;
    const filter = audioCtx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoff, now);
    filter.frequency.exponentialRampToValueAtTime(140, now + duration);
    const gain = audioCtx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start(now);
    src.stop(now + duration + 0.02);
  }

  function unlock() {
    ensureContext();
  }

  function playShoot(overdrive = false) {
    playTone({
      type: overdrive ? 'sawtooth' : 'triangle',
      startFreq: overdrive ? 980 : 760,
      endFreq: overdrive ? 290 : 210,
      duration: 0.075,
      volume: overdrive ? 0.13 : 0.11,
    });
  }

  function playExplosion(chainLevel = 1, isMine = false) {
    const idx = Math.min(Math.max(0, chainLevel - 1), CHAIN_SCALE_HZ.length - 1);
    const chimeHz = CHAIN_SCALE_HZ[idx];
    playNoise({
      duration: isMine ? 0.34 : 0.2,
      volume: isMine ? 0.34 : 0.2,
      cutoff: isMine ? 900 : 1650,
    });
    playTone({
      type: 'sine',
      startFreq: isMine ? 130 : 175,
      endFreq: 38,
      duration: isMine ? 0.3 : 0.18,
      volume: isMine ? 0.3 : 0.22,
    });
    playTone({
      type: 'triangle',
      startFreq: chimeHz,
      endFreq: chimeHz * 1.25,
      duration: 0.16,
      volume: Math.min(0.24, 0.11 + chainLevel * 0.018),
    });
  }

  function playPlayerHit(shieldBlocked = false) {
    if (shieldBlocked) {
      playTone({ type: 'sine', startFreq: 520, endFreq: 1040, duration: 0.18, volume: 0.24 });
      playTone({ type: 'triangle', startFreq: 780, endFreq: 390, duration: 0.22, volume: 0.18, delay: 0.04 });
      return;
    }
    playNoise({ duration: 0.36, volume: 0.38, cutoff: 1400 });
    playTone({ type: 'sawtooth', startFreq: 210, endFreq: 52, duration: 0.34, volume: 0.28 });
    playTone({ type: 'square', startFreq: 140, endFreq: 45, duration: 0.28, volume: 0.18, delay: 0.04 });
  }

  function playPickup(kind) {
    if (kind === 'shield') {
      playTone({ type: 'sine', startFreq: 440, endFreq: 660, duration: 0.12, volume: 0.2 });
      playTone({ type: 'sine', startFreq: 660, endFreq: 880, duration: 0.16, volume: 0.2, delay: 0.07 });
    } else if (kind === 'overdrive') {
      playTone({ type: 'sawtooth', startFreq: 330, endFreq: 660, duration: 0.1, volume: 0.16 });
      playTone({ type: 'sawtooth', startFreq: 495, endFreq: 990, duration: 0.16, volume: 0.18, delay: 0.06 });
    } else {
      playTone({ type: 'triangle', startFreq: 587.33, endFreq: 880, duration: 0.11, volume: 0.19 });
      playTone({ type: 'triangle', startFreq: 880, endFreq: 1174.66, duration: 0.14, volume: 0.16, delay: 0.05 });
    }
  }

  function playWaveStart(wave) {
    const base = 196 + Math.min(wave, 8) * 14;
    playTone({ type: 'sawtooth', startFreq: base, endFreq: base * 1.02, duration: 0.28, volume: 0.14 });
    playTone({ type: 'triangle', startFreq: base * 1.5, endFreq: base * 1.52, duration: 0.32, volume: 0.16, delay: 0.08 });
    playTone({ type: 'triangle', startFreq: base * 2, endFreq: base * 2.02, duration: 0.42, volume: 0.18, delay: 0.16 });
  }

  function playGameOver() {
    const notes = [329.63, 293.66, 261.63, 196.0];
    notes.forEach((hz, i) => {
      playTone({
        type: 'sawtooth',
        startFreq: hz,
        endFreq: hz * 0.94,
        duration: i === notes.length - 1 ? 0.55 : 0.2,
        volume: 0.18,
        delay: i * 0.16,
      });
    });
  }

  function startBgm() {
    if (bgmTimer !== null) return;
    bgmTimer = window.setInterval(() => {
      if (muted || !ctx || ctx.state !== 'running') return;
      const note = ARP_NOTES_HZ[bgmStep % ARP_NOTES_HZ.length];
      playTone({
        type: 'triangle',
        startFreq: note,
        endFreq: note,
        duration: 0.15,
        volume: 0.042,
      });
      if (bgmStep % 4 === 0) {
        playTone({
          type: 'sine',
          startFreq: note * 0.5,
          endFreq: note * 0.48,
          duration: 0.26,
          volume: 0.055,
        });
      }
      bgmStep = (bgmStep + 1) % ARP_NOTES_HZ.length;
    }, 175);
  }

  function stopBgm() {
    if (bgmTimer !== null) {
      window.clearInterval(bgmTimer);
      bgmTimer = null;
    }
  }

  function toggleMute() {
    muted = !muted;
    if (master && ctx) {
      master.gain.setTargetAtTime(muted ? 0 : 0.34, ctx.currentTime, 0.015);
    }
    return muted;
  }

  function isMuted() {
    return muted;
  }

  return {
    unlock,
    playShoot,
    playExplosion,
    playPlayerHit,
    playPickup,
    playWaveStart,
    playGameOver,
    startBgm,
    stopBgm,
    toggleMute,
    isMuted,
  };
}
