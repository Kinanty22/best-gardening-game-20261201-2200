// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps, and the renderer paints what is there. The game moves
// between four screens: title, play, paused and victory (Harvest Festival).
//
// ?seed=N fixes the garden. ?shot=start|plant|grow|harvest (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.

import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import {
  createWorld, EVENT_BUY, EVENT_FEAT, EVENT_HARVEST, EVENT_PEST,
  EVENT_PLANT, EVENT_QUEST, EVENT_SEASON, EVENT_SELL, EVENT_TILL,
  EVENT_WATER, EVENT_WIN,
} from './world.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import {
  createRenderer, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_VICTORY, hitTest,
} from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function fitCanvas() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
fitCanvas();
window.addEventListener('resize', fitCanvas);
window.addEventListener('pointerdown', () => audio.unlock());
window.addEventListener('keydown', () => audio.unlock());

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Till a bed, plant seeds, water them, harvest and sell.');
  }

  function endGame() {
    screen = SCREEN_VICTORY;
    if (world.state.coins > best) {
      best = world.state.coins;
      saveBest(best);
    }
    announce(`Harvest Festival! ${world.state.coins} coins. Best ${best}.`);
  }

  function playSounds(events) {
    if (events & EVENT_TILL) audio.till();
    if (events & EVENT_PLANT) audio.plant();
    if (events & EVENT_WATER) audio.water();
    if (events & EVENT_HARVEST) audio.harvest();
    if (events & EVENT_SELL) audio.sell();
    if (events & EVENT_BUY) audio.buy();
    if (events & EVENT_PEST) audio.shoo();
    if (events & EVENT_SEASON) audio.season();
    if (events & EVENT_QUEST) audio.quest();
    if (events & EVENT_WIN) audio.win();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const raw = input.takeInput();

    // Route a click: a UI bar slot becomes a tool/seed/buy/sell action;
    // anything else is a garden click for the world.
    let click = raw.click;
    let tool = raw.tool;
    let seed = raw.seed;
    let buySeed = raw.buySeed;
    let sellOne = raw.sellOne;
    let sellAll = raw.sellAll;
    if (click) {
      const hit = hitTest(click.x, click.y);
      if (hit) {
        click = null;
        if (hit.kind === 'tool') tool = hit.id;
        else if (hit.kind === 'seed') { buySeed = hit.id; seed = hit.id; }
        else if (hit.kind === 'harvest') sellOne = hit.id;
        else if (hit.kind === 'sellall') sellAll = true;
      }
    }

    // Screen transitions consume the confirm/click for that frame.
    if (screen === SCREEN_TITLE && (raw.confirm || click)) {
      startGame();
      return;
    }
    if (screen === SCREEN_VICTORY && (raw.confirm || click)) {
      startGame();
      return;
    }
    if (screen === SCREEN_PAUSED && (raw.pause || raw.confirm)) {
      screen = SCREEN_PLAY;
      announce('Playing.');
      return;
    }
    if (screen === SCREEN_PLAY && raw.pause) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
      return;
    }

    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        const events = world.step(STEP, {
          moveX: raw.moveX, moveY: raw.moveY, click, tool, seed, buySeed,
          sellOne, sellAll, refill: raw.refill, useNearest: raw.useNearest,
          confirm: false, pause: false, mouseX: raw.mouseX, mouseY: raw.mouseY,
        }, screen === SCREEN_TITLE);
        click = null; tool = null; seed = null; buySeed = null; sellOne = null; sellAll = false;
        playSounds(events);
        if (events & EVENT_WIN) endGame();
        if (events & EVENT_FEAT) announce('Feat unlocked!');
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Sunsprout Valley. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();

window.__sunsprout = { state: world.state };
