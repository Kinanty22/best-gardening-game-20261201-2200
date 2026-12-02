// The screenshot scenes behind ?shot=start|plant|grow|harvest. Each one plays
// the real rules forward from a fresh world for a fixed number of seconds,
// steered by a simple autopilot (harvest ripe crops, water dry ones, plant in
// tilled beds, till the rest, refill at the pond, sell in batches), so the
// frame is what a real game looks like and the same seed always gives the
// same frame.

import { CROP_BY_ID, CROPS, STEP } from './config.js';
import { SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 40;
const PLANT_SECONDS = 14;
const GROW_SECONDS = 100;
const HARVEST_SECONDS = 170;

/** The seed the autopilot prefers: in season, affordable, and owned (or
 * buyable) — and, among those, the crop with the fewest beds already growing
 * it, so the garden shows variety instead of one crop. */
function pickSeed(state) {
  const inSeason = CROPS.filter((c) => c.seasons.includes(state.seasonIndex));
  const ranked = [...inSeason, ...CROPS.filter((c) => !inSeason.includes(c))];
  const growing = {};
  for (const bed of state.beds) {
    if (bed.crop) growing[bed.crop.type] = (growing[bed.crop.type] || 0) + 1;
  }
  const byVariety = [...ranked].sort((a, b) => (growing[a.id] || 0) - (growing[b.id] || 0));
  for (const c of byVariety) {
    if (state.seeds[c.id] > 0) return c.id;
  }
  for (const c of byVariety) {
    if (state.coins >= c.seed) return c.id;
  }
  return null;
}

function bedCenter(state, i) {
  const b = state.beds[i];
  return { x: b.x + b.w / 2, y: b.y + b.h / 2 };
}

/**
 * One step of autopilot input. It only acts when the gardener is free (no walk
 * target, no pending action, no cooldown); while walking it returns an empty
 * input and lets the world carry out the queued action on arrival.
 */
function pilotInput(state, sell) {
  const s = state;
  const g = s.gardener;
  const input = {
    moveX: 0, moveY: 0, click: null, tool: null, seed: null,
    buySeed: null, sellOne: null, sellAll: false, refill: false,
    useNearest: false, confirm: false, pause: false,
    mouseX: g.x, mouseY: g.y,
  };
  if (g.hasTarget || s.pendingAction || s.actionCooldown > 0) return input;

  // 1. Shoo a pest.
  for (let i = 0; i < s.beds.length; i += 1) {
    const bed = s.beds[i];
    if (bed.crop && bed.crop.pest) {
      const c = bedCenter(s, i);
      input.click = { x: c.x + bed.crop.pest.dx, y: c.y + bed.crop.pest.dy };
      return input;
    }
  }
  // 2. Harvest a ripe crop.
  for (let i = 0; i < s.beds.length; i += 1) {
    const bed = s.beds[i];
    if (bed.crop && bed.crop.growth >= 1) {
      input.click = bedCenter(s, i);
      return input;
    }
  }
  // 3. Water a dry growing crop.
  if (s.water > 0) {
    for (let i = 0; i < s.beds.length; i += 1) {
      const bed = s.beds[i];
      if (bed.crop && bed.crop.growth < 1 && bed.crop.moisture < 0.35) {
        input.tool = 'water';
        input.click = bedCenter(s, i);
        return input;
      }
    }
  }
  // 4. Sell produce: 'batch' sells a batch of 6 for coins; 'need' sells one
  // item at a time only when coins run too low to buy seeds, so the harvest
  // inventory stays full for the harvest scene.
  const held = CROPS.reduce((n, c) => n + s.harvest[c.id], 0);
  if (sell === 'batch' && held >= 6) {
    input.sellAll = true;
    return input;
  }
  if (sell === 'need' && held > 0 && s.coins < 10) {
    const first = CROPS.find((c) => s.harvest[c.id] > 0);
    if (first) {
      input.sellOne = first.id;
      return input;
    }
  }
  // 5. Refill the empty can.
  if (s.water <= 0) {
    input.refill = true;
    return input;
  }
  // 6. Plant in a tilled empty bed.
  for (let i = 0; i < s.beds.length; i += 1) {
    const bed = s.beds[i];
    if (bed.tilled && !bed.crop) {
      const want = pickSeed(s);
      if (!want) return input;
      if (s.seeds[want] <= 0) {
        if (s.coins >= CROP_BY_ID[want].seed) {
          input.buySeed = want;
          return input;
        }
        return input;
      }
      input.tool = 'seed';
      input.seed = want;
      input.click = bedCenter(s, i);
      return input;
    }
  }
  // 7. Till an untilled bed.
  for (let i = 0; i < s.beds.length; i += 1) {
    if (!s.beds[i].tilled) {
      input.tool = 'hoe';
      input.click = bedCenter(s, i);
      return input;
    }
  }
  return input;
}

function playFor(world, seconds, sell) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    world.step(STEP, pilotInput(world.state, sell), false);
  }
}

/**
 * Set `world` to the named scene and return the screen to draw over it and
 * the best score to show. The harvest scene sells only when it must, so the
 * harvest inventory reads full and the beds stay planted.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'plant') {
    playFor(world, PLANT_SECONDS, 'batch');
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'grow') {
    playFor(world, GROW_SECONDS, 'batch');
    return { screen: SCREEN_PLAY, best: world.state.coins };
  }
  if (name === 'harvest') {
    playFor(world, HARVEST_SECONDS, 'need');
    return { screen: SCREEN_PLAY, best: world.state.coins };
  }
  playFor(world, START_SECONDS, 'batch');
  return { screen: SCREEN_TITLE, best: 0 };
}
