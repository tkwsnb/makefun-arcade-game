// Keyboard and mouse input manager mapped to 1280x720 arena coordinates.

import { ARENA } from './config.js';

const PREVENT_KEYS = new Set([
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'Space',
]);

export function createInput(canvas) {
  const keys = new Set();
  const queued = {
    start: false,
    pause: false,
    mute: false,
    restart: false,
  };

  const state = {
    aimX: ARENA.width * 0.65,
    aimY: ARENA.height * 0.5,
    mouseDown: false,
    pointerMoved: false,
  };

  function mapClientToArena(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const nx = (clientX - rect.left) / rect.width;
    const ny = (clientY - rect.top) / rect.height;
    state.aimX = Math.max(0, Math.min(ARENA.width, nx * ARENA.width));
    state.aimY = Math.max(0, Math.min(ARENA.height, ny * ARENA.height));
    state.pointerMoved = true;
  }

  function onKeyDown(e) {
    if (PREVENT_KEYS.has(e.code)) {
      e.preventDefault();
    }
    const fresh = !keys.has(e.code);
    keys.add(e.code);
    if (!fresh) return;

    if (e.code === 'KeyP' || e.code === 'Escape') {
      queued.pause = true;
    } else if (e.code === 'KeyM') {
      queued.mute = true;
    } else if (e.code === 'KeyR') {
      queued.restart = true;
    } else if (e.code === 'Enter') {
      queued.start = true;
      queued.restart = true;
    } else if (e.code === 'Space') {
      queued.start = true;
    }
  }

  function onKeyUp(e) {
    keys.delete(e.code);
  }

  function onMouseMove(e) {
    mapClientToArena(e.clientX, e.clientY);
  }

  function onMouseDown(e) {
    if (e.button !== 0) return;
    mapClientToArena(e.clientX, e.clientY);
    state.mouseDown = true;
    queued.start = true;
  }

  function onMouseUp(e) {
    if (e.button !== 0) return;
    state.mouseDown = false;
  }

  function onBlur() {
    keys.clear();
    state.mouseDown = false;
  }

  function onContextMenu(e) {
    e.preventDefault();
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('contextmenu', onContextMenu);

  function getMoveVector() {
    let x = 0;
    let y = 0;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
    if (keys.has('KeyW') || keys.has('ArrowUp')) y -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) y += 1;
    if (x !== 0 && y !== 0) {
      const inv = Math.SQRT1_2;
      x *= inv;
      y *= inv;
    }
    return { x, y };
  }

  function isFiring() {
    return state.mouseDown || keys.has('Space');
  }

  function consume(action) {
    const fired = Boolean(queued[action]);
    queued[action] = false;
    return fired;
  }

  function clearActions() {
    queued.start = false;
    queued.pause = false;
    queued.mute = false;
    queued.restart = false;
  }

  function destroy() {
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('mousemove', onMouseMove);
    canvas.removeEventListener('mousedown', onMouseDown);
    window.removeEventListener('mouseup', onMouseUp);
    window.removeEventListener('blur', onBlur);
    canvas.removeEventListener('contextmenu', onContextMenu);
  }

  return {
    state,
    getMoveVector,
    isFiring,
    consume,
    clearActions,
    destroy,
  };
}
