// SUNSPROUT VALLEY — keyboard and mouse: WASD/arrows move, 1–6 pick a tool,
// Space uses the tool on the nearest bed (and confirms on the title screen),
// R refills at the pond, P/Esc pauses. Clicks queue one field coordinate.

import { FIELD } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;

export function createInput(canvas) {
  const keys = new Set();
  let click = null;
  let mouseX = FIELD.width / 2;
  let mouseY = FIELD.height / 2;
  let confirmQueued = false;
  let pauseQueued = false;
  let toolQueued = null;
  let refillQueued = false;
  let useNearestQueued = false;

  function toField(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / FIELD.width, rect.height / FIELD.height);
    const ox = (rect.width - FIELD.width * scale) / 2;
    const oy = (rect.height - FIELD.height * scale) / 2;
    return {
      x: (clientX - rect.left - ox) / scale,
      y: (clientY - rect.top - oy) / scale,
    };
  }

  function keyDown(e) {
    if (e.repeat) return;
    keys.add(e.key.toLowerCase());
    if (e.key === ' ' || e.key === 'Enter') {
      confirmQueued = true;
      useNearestQueued = true;
      e.preventDefault();
    }
    if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') pauseQueued = true;
    if (e.key >= '1' && e.key <= '6') toolQueued = ['hoe', 'seed', 'water', 'fertilizer', 'scarecrow', 'sprinkler'][Number(e.key) - 1];
    if (e.key === 'r' || e.key === 'R') refillQueued = true;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
  }

  function keyUp(e) {
    keys.delete(e.key.toLowerCase());
  }

  function mouseMove(e) {
    const p = toField(e.clientX, e.clientY);
    mouseX = p.x;
    mouseY = p.y;
  }

  function mouseDown(e) {
    const p = toField(e.clientX, e.clientY);
    click = p;
    mouseX = p.x;
    mouseY = p.y;
  }

  window.addEventListener('keydown', keyDown);
  window.addEventListener('keyup', keyUp);
  canvas.addEventListener('mousemove', mouseMove);
  canvas.addEventListener('mousedown', mouseDown);

  function direction() {
    let x = 0;
    let y = 0;
    if (keys.has('a') || keys.has('arrowleft')) x -= 1;
    if (keys.has('d') || keys.has('arrowright')) x += 1;
    if (keys.has('w') || keys.has('arrowup')) y -= 1;
    if (keys.has('s') || keys.has('arrowdown')) y += 1;
    return { x, y };
  }

  /** The frame's input; one-shot actions are consumed by this call. */
  function takeInput() {
    const d = direction();
    const out = {
      moveX: d.x,
      moveY: d.y,
      click,
      tool: toolQueued,
      seed: null,
      buySeed: null,
      sellOne: null,
      sellAll: false,
      refill: refillQueued,
      useNearest: useNearestQueued,
      confirm: confirmQueued,
      pause: pauseQueued,
      mouseX,
      mouseY,
    };
    click = null;
    toolQueued = null;
    refillQueued = false;
    useNearestQueued = false;
    confirmQueued = false;
    pauseQueued = false;
    return out;
  }

  return { takeInput, toField };
}
