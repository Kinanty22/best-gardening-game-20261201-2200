// SUNSPROUT VALLEY — rules and state only, no drawing, no browser.
// The gardener tills beds, plants seeds, waters crops, shoos pests, harvests
// produce and sells it, while four seasons turn. Fixed 1/60 s steps, seeded RNG.

import {
  BEDS, CROP_BY_ID, CROPS, DAY_LENGTH, FESTIVAL_GOAL, FEATS, FIELD, GARDENER, POND,
  QUESTS, SEASON_LENGTH, SEASONS, START_COINS, START_SEEDS, TOOL_BY_ID, WATER_MAX,
} from './config.js';

export const EVENT_TILL = 1;
export const EVENT_PLANT = 2;
export const EVENT_WATER = 4;
export const EVENT_HARVEST = 8;
export const EVENT_SELL = 16;
export const EVENT_QUEST = 32;
export const EVENT_FEAT = 64;
export const EVENT_SEASON = 128;
export const EVENT_WIN = 256;
export const EVENT_PEST = 512;
export const EVENT_BUY = 1024;

/** Growth stage of a crop: 0 seed, 1 sprout, 2 growing, 3 mature, 4 ripe. */
export function stageOf(growth) {
  if (growth >= 1) return 4;
  if (growth >= 0.75) return 3;
  if (growth >= 0.5) return 2;
  if (growth >= 0.25) return 1;
  return 0;
}

/** How fast a crop grows this season: 1.0 in season, 0.6 next door, 0.35 far away, halved in Winter. */
export function seasonFactor(crop, seasonIndex) {
  if (crop.seasons.includes(seasonIndex)) return 1;
  const d = Math.min(
    (seasonIndex - crop.seasons[0] + 4) % 4,
    (crop.seasons[0] - seasonIndex + 4) % 4,
  );
  const base = d === 1 || d === 3 ? 0.6 : 0.35;
  return seasonIndex === 3 ? base * 0.5 : base;
}

export function bedAt(x, y) {
  for (let i = 0; i < BEDS.length; i += 1) {
    const b = BEDS[i];
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return i;
  }
  return -1;
}

function dist(x1, y1, x2, y2) {
  return Math.hypot(x2 - x1, y2 - y1);
}

export function createWorld(random) {
  const state = {
    time: 0,
    seasonIndex: 0,
    seasonTime: 0,
    day: 1,
    coins: START_COINS,
    water: WATER_MAX,
    earnedTotal: 0,
    seasonEarned: 0,
    gardener: { x: 640, y: 500, tx: 0, ty: 0, hasTarget: false, face: 1, busyT: 0 },
    beds: BEDS.map((b) => ({ ...b, tilled: false, crop: null })),
    seeds: { ...START_SEEDS },
    harvest: Object.fromEntries(CROPS.map((c) => [c.id, 0])),
    selectedSeed: 'lettuce',
    selectedTool: 'water',
    quests: QUESTS.map((q) => ({ ...q, progress: 0, done: false })),
    feats: FEATS.map((f) => ({ ...f, done: false })),
    stats: {
      tilled: 0, planted: 0, watered: 0, harvested: 0, pestsShooed: 0,
      fertilized: 0, scarecrows: 0, summerHarvests: 0,
      typesPlanted: [], typesHarvested: [], seasonsHarvested: [],
    },
    pestTimer: 16 + random() * 8,
    message: '',
    messageT: 0,
    won: false,
    actionCooldown: 0,
    pendingAction: null, // { type, bed } | { type: 'refill' }
  };

  function say(text) {
    state.message = text;
    state.messageT = 3;
  }

  function questById(id) {
    return state.quests.find((q) => q.id === id);
  }

  function featById(id) {
    return state.feats.find((f) => f.id === id);
  }

  function completeQuest(id, progress) {
    const q = questById(id);
    if (!q) return 0;
    q.progress = Math.min(progress, q.target);
    if (!q.done && q.progress >= q.target) {
      q.done = true;
      return EVENT_QUEST;
    }
    return 0;
  }

  function grantFeat(id) {
    const f = featById(id);
    if (f && !f.done) {
      f.done = true;
      return EVENT_FEAT;
    }
    return 0;
  }

  /** Recompute quest progress from stats; returns quest/feat events newly fired. */
  function syncQuests() {
    let events = 0;
    const s = state.stats;
    events |= completeQuest('till', s.tilled);
    events |= completeQuest('plant', s.planted);
    events |= completeQuest('water', s.watered);
    events |= completeQuest('harvest', s.harvested);
    events |= completeQuest('coins50', state.earnedTotal);
    events |= completeQuest('summer', s.summerHarvests);
    events |= completeQuest('variety', s.typesPlanted.length);
    events |= completeQuest('harvest10', s.harvested);
    events |= completeQuest('fertilizer', s.fertilized);
    events |= completeQuest('scarecrow', s.scarecrows);
    events |= completeQuest('coins150', state.earnedTotal);
    events |= completeQuest('festival', state.coins);
    if (s.harvested >= 1) events |= grantFeat('firstharvest');
    if (s.harvested >= 5) events |= grantFeat('greenthumb');
    if (s.harvested >= 15) events |= grantFeat('bountiful');
    if (s.seasonsHarvested.length >= 4) events |= grantFeat('fourseasons');
    if (s.pestsShooed >= 5) events |= grantFeat('pestpatrol');
    if (state.seasonEarned >= 100) events |= grantFeat('richseason');
    if (s.typesHarvested.length >= CROPS.length) events |= grantFeat('master');
    if (s.watered >= 30) events |= grantFeat('waterwise');
    if (state.won) events |= grantFeat('festival');
    return events;
  }

  function checkWin() {
    if (!state.won && state.coins >= FESTIVAL_GOAL) {
      state.won = true;
      say('Harvest Festival! You reached 300 coins!');
      return EVENT_WIN | syncQuests();
    }
    return 0;
  }

  function doTill(bed) {
    if (bed.tilled) return 0;
    bed.tilled = true;
    state.stats.tilled += 1;
    return EVENT_TILL | syncQuests();
  }

  function doPlant(bed) {
    if (!bed.tilled || bed.crop) return 0;
    const crop = CROP_BY_ID[state.selectedSeed];
    if (state.seeds[crop.id] <= 0) {
      say(`No ${crop.name} seeds — buy some below first.`);
      return 0;
    }
    state.seeds[crop.id] -= 1;
    bed.crop = {
      type: crop.id, growth: 0, moisture: 0.7,
      fertilized: false, pest: null,
    };
    state.stats.planted += 1;
    if (!state.stats.typesPlanted.includes(crop.id)) state.stats.typesPlanted.push(crop.id);
    return EVENT_PLANT | syncQuests();
  }

  function doWater(bed) {
    if (!bed.crop) return 0;
    if (state.water <= 0) {
      say('The can is empty — refill at the pond.');
      return 0;
    }
    bed.crop.moisture = 1;
    state.water -= 1;
    state.stats.watered += 1;
    return EVENT_WATER | syncQuests();
  }

  function doFertilize(bed) {
    if (!bed.crop || bed.crop.fertilized) return 0;
    if (state.coins < TOOL_BY_ID.fertilizer.cost) {
      say('Not enough coins for fertilizer (5).');
      return 0;
    }
    state.coins -= TOOL_BY_ID.fertilizer.cost;
    bed.crop.fertilized = true;
    state.stats.fertilized += 1;
    return syncQuests();
  }

  function doScarecrow(bed) {
    if (bed.protected) return 0;
    if (state.coins < TOOL_BY_ID.scarecrow.cost) {
      say('Not enough coins for a scarecrow (12).');
      return 0;
    }
    state.coins -= TOOL_BY_ID.scarecrow.cost;
    bed.protected = true;
    if (bed.crop) bed.crop.protected = true;
    state.stats.scarecrows += 1;
    return syncQuests();
  }

  function doSprinkler(bed) {
    if (bed.sprinkler) return 0;
    if (state.coins < TOOL_BY_ID.sprinkler.cost) {
      say('Not enough coins for a sprinkler (20).');
      return 0;
    }
    state.coins -= TOOL_BY_ID.sprinkler.cost;
    bed.sprinkler = true;
    if (bed.crop) bed.crop.sprinkler = true;
    return syncQuests();
  }

  function doHarvest(bed) {
    const crop = bed.crop;
    if (!crop || crop.growth < 1) return 0;
    state.harvest[crop.type] += 1;
    state.stats.harvested += 1;
    if (!state.stats.typesHarvested.includes(crop.type)) state.stats.typesHarvested.push(crop.type);
    if (!state.stats.seasonsHarvested.includes(state.seasonIndex)) state.stats.seasonsHarvested.push(state.seasonIndex);
    if (state.seasonIndex === 1) state.stats.summerHarvests += 1;
    bed.crop = null;
    return EVENT_HARVEST | syncQuests();
  }

  function doShooPest(bed) {
    const crop = bed.crop;
    if (!crop || !crop.pest) return 0;
    crop.pest = null;
    state.stats.pestsShooed += 1;
    return EVENT_PEST | syncQuests();
  }

  /** Apply the selected tool to a bed in range. Returns events. */
  function applyTool(bedIndex) {
    const bed = state.beds[bedIndex];
    if (!bed) return 0;
    // A ripe crop is always harvested first, whatever the tool.
    if (bed.crop && bed.crop.growth >= 1) return doHarvest(bed);
    switch (state.selectedTool) {
      case 'hoe': return doTill(bed);
      case 'seed': return doPlant(bed);
      case 'water': return doWater(bed);
      case 'fertilizer': return doFertilize(bed);
      case 'scarecrow': return doScarecrow(bed);
      case 'sprinkler': return doSprinkler(bed);
      default: return 0;
    }
  }

  function growCrops(dt, attract) {
    for (const bed of state.beds) {
      const crop = bed.crop;
      if (!crop) continue;
      if (attract) {
        crop.moisture = 0.8;
      } else if (bed.sprinkler) {
        crop.moisture = Math.max(crop.moisture, 0.6);
      } else {
        crop.moisture = Math.max(0, crop.moisture - dt / 25);
      }
      if (crop.moisture <= 0 || crop.growth >= 1) continue;
      const def = CROP_BY_ID[crop.type];
      let rate = seasonFactor(def, state.seasonIndex);
      if (crop.pest) rate *= 0.5;
      if (crop.fertilized) rate *= 2;
      const before = stageOf(crop.growth);
      crop.growth = Math.min(1, crop.growth + (dt / def.grow) * rate);
      if (before < 1 && stageOf(crop.growth) >= 1) grantFeat('sprout');
    }
  }

  function spawnPests(dt) {
    state.pestTimer -= dt;
    if (state.pestTimer > 0) return;
    state.pestTimer = 18 + random() * 10;
    const candidates = [];
    state.beds.forEach((bed, i) => {
      if (bed.crop && bed.crop.growth > 0 && bed.crop.growth < 1 && !bed.crop.pest && !bed.protected) candidates.push(i);
    });
    const pestCount = state.beds.reduce((n, b) => n + (b.crop && b.crop.pest ? 1 : 0), 0);
    if (candidates.length === 0 || pestCount >= 3) return;
    const bed = state.beds[candidates[Math.floor(random() * candidates.length)]];
    bed.crop.pest = { dx: (random() - 0.5) * 70, dy: (random() - 0.5) * 40, t: 0 };
  }

  function agePests(dt) {
    for (const bed of state.beds) {
      const crop = bed.crop;
      if (!crop || !crop.pest) continue;
      crop.pest.t += dt;
      // Left alone, a pest eats a quarter of the crop's growth, then leaves.
      if (crop.pest.t > 25) {
        crop.growth = Math.max(0, crop.growth - 0.25);
        crop.pest = null;
      }
    }
  }

  function reset() {
    state.time = 0;
    state.seasonIndex = 0;
    state.seasonTime = 0;
    state.day = 1;
    state.coins = START_COINS;
    state.water = WATER_MAX;
    state.earnedTotal = 0;
    state.seasonEarned = 0;
    state.gardener = { x: 640, y: 500, tx: 0, ty: 0, hasTarget: false, face: 1, busyT: 0 };
    state.beds = BEDS.map((b) => ({ ...b, tilled: false, crop: null }));
    state.seeds = { ...START_SEEDS };
    state.harvest = Object.fromEntries(CROPS.map((c) => [c.id, 0]));
    state.selectedSeed = 'lettuce';
    state.selectedTool = 'water';
    state.quests = QUESTS.map((q) => ({ ...q, progress: 0, done: false }));
    state.feats = FEATS.map((f) => ({ ...f, done: false }));
    state.stats = {
      tilled: 0, planted: 0, watered: 0, harvested: 0, pestsShooed: 0,
      fertilized: 0, scarecrows: 0, summerHarvests: 0,
      typesPlanted: [], typesHarvested: [], seasonsHarvested: [],
    };
    state.pestTimer = 16 + random() * 8;
    state.message = '';
    state.messageT = 0;
    state.won = false;
    state.actionCooldown = 0;
    state.pendingAction = null;
  }

  function step(dt, input, attract) {
    let events = 0;
    state.time += dt;
    if (state.messageT > 0) state.messageT -= dt;
    if (state.actionCooldown > 0) state.actionCooldown -= dt;
    if (state.gardener.busyT > 0) state.gardener.busyT -= dt;

    // Season clock.
    state.seasonTime += dt;
    if (state.seasonTime >= SEASON_LENGTH) {
      state.seasonTime -= SEASON_LENGTH;
      state.seasonIndex = (state.seasonIndex + 1) % 4;
      state.seasonEarned = 0;
      events |= EVENT_SEASON;
    }
    state.day = Math.min(5, Math.floor(state.seasonTime / DAY_LENGTH) + 1);

    growCrops(dt, attract);
    if (!attract) {
      spawnPests(dt);
      agePests(dt);
    }

    if (attract) return events;

    const g = state.gardener;

    // Queued UI actions (tool/seed select, buy, sell) apply at once.
    if (input.tool) state.selectedTool = input.tool;
    if (input.seed) state.selectedSeed = input.seed;
    if (input.buySeed) {
      const def = CROP_BY_ID[input.buySeed];
      if (def && state.coins >= def.seed) {
        state.coins -= def.seed;
        state.seeds[def.id] += 1;
        events |= EVENT_BUY;
      } else if (def) {
        say(`Not enough coins for ${def.name} seeds (${def.seed}).`);
      }
    }
    if (input.sellOne) {
      const def = CROP_BY_ID[input.sellOne];
      if (def && state.harvest[def.id] > 0) {
        state.harvest[def.id] -= 1;
        state.coins += def.sell;
        state.earnedTotal += def.sell;
        state.seasonEarned += def.sell;
        events |= EVENT_SELL;
        events |= checkWin();
      }
    }
    if (input.sellAll) {
      let sold = false;
      for (const def of CROPS) {
        const n = state.harvest[def.id];
        if (n > 0) {
          state.harvest[def.id] = 0;
          state.coins += n * def.sell;
          state.earnedTotal += n * def.sell;
          state.seasonEarned += n * def.sell;
          sold = true;
        }
      }
      if (sold) {
        events |= EVENT_SELL;
        events |= checkWin();
      }
    }

    // R: refill the can at the pond (walk there first when far away).
    if (input.refill) {
      if (dist(g.x, g.y, POND.x, POND.y) <= 170) {
        state.water = WATER_MAX;
        say('Can refilled.');
      } else {
        g.tx = POND.x; g.ty = POND.y; g.hasTarget = true;
        state.pendingAction = { type: 'refill' };
      }
    }

    // A click sets a walk target; the action runs on arrival (or at once, in range).
    if (input.click) {
      const { x, y } = input.click;
      const pestBed = (() => {
        for (let i = 0; i < state.beds.length; i += 1) {
          const bed = state.beds[i];
          if (bed.crop && bed.crop.pest) {
            const px = bed.x + bed.w / 2 + bed.crop.pest.dx;
            const py = bed.y + bed.h / 2 + bed.crop.pest.dy;
            if (dist(x, y, px, py) < 28) return i;
          }
        }
        return -1;
      })();
      if (pestBed >= 0) {
        const bed = state.beds[pestBed];
        const cx = bed.x + bed.w / 2;
        const cy = bed.y + bed.h / 2;
        if (dist(g.x, g.y, cx, cy) <= GARDENER.interactRange) {
          events |= doShooPest(bed);
        } else {
          g.tx = cx; g.ty = cy; g.hasTarget = true;
          state.pendingAction = { type: 'shoo', bed: pestBed };
        }
      } else if (dist(x, y, POND.x, POND.y) < 150) {
        if (dist(g.x, g.y, POND.x, POND.y) <= 170) {
          state.water = WATER_MAX;
          say('Can refilled.');
        } else {
          g.tx = POND.x; g.ty = POND.y; g.hasTarget = true;
          state.pendingAction = { type: 'refill' };
        }
      } else {
        const bedIndex = bedAt(x, y);
        if (bedIndex >= 0) {
          const bed = state.beds[bedIndex];
          const cx = bed.x + bed.w / 2;
          const cy = bed.y + bed.h / 2;
          if (dist(g.x, g.y, cx, cy) <= GARDENER.interactRange && state.actionCooldown <= 0) {
            events |= applyTool(bedIndex);
            state.actionCooldown = 0.3;
            g.busyT = 0.3;
          } else {
            g.tx = cx; g.ty = cy; g.hasTarget = true;
            state.pendingAction = { type: 'tool', bed: bedIndex };
          }
        }
      }
    }

    // Space: use the selected tool on the nearest bed in range.
    if (input.useNearest && state.actionCooldown <= 0) {
      let best = -1;
      let bestD = Infinity;
      state.beds.forEach((bed, i) => {
        const d = dist(g.x, g.y, bed.x + bed.w / 2, bed.y + bed.h / 2);
        if (d <= GARDENER.interactRange && d < bestD) { best = i; bestD = d; }
      });
      if (best >= 0) {
        events |= applyTool(best);
        state.actionCooldown = 0.3;
        g.busyT = 0.3;
      }
    }

    // Movement: walk to the click target, else steer with keys.
    if (g.hasTarget) {
      const d = dist(g.x, g.y, g.tx, g.ty);
      const stepLen = GARDENER.speed * dt;
      if (d <= Math.max(stepLen, 8)) {
        g.x = g.tx; g.y = g.ty;
        if (state.pendingAction) {
          const act = state.pendingAction;
          // A tool action waits out the cooldown instead of being dropped:
          // the gardener stays at the bed and the action runs when ready.
          if (act.type === 'tool' && state.actionCooldown > 0) {
            // Keep hasTarget and pendingAction; retry next step.
          } else {
            state.pendingAction = null;
            g.hasTarget = false;
            if (act.type === 'refill') {
              state.water = WATER_MAX;
              say('Can refilled.');
            } else if (act.type === 'shoo') {
              events |= doShooPest(state.beds[act.bed]);
            } else if (act.type === 'tool') {
              events |= applyTool(act.bed);
              state.actionCooldown = 0.3;
              g.busyT = 0.3;
            }
          }
        } else {
          g.hasTarget = false;
        }
      } else {
        g.face = g.tx > g.x ? 1 : -1;
        g.x += ((g.tx - g.x) / d) * stepLen;
        g.y += ((g.ty - g.y) / d) * stepLen;
      }
    } else if (input.moveX !== 0 || input.moveY !== 0) {
      const len = Math.hypot(input.moveX, input.moveY) || 1;
      g.x += (input.moveX / len) * GARDENER.speed * dt;
      g.y += (input.moveY / len) * GARDENER.speed * dt;
      g.face = input.moveX > 0 ? 1 : input.moveX < 0 ? -1 : g.face;
      state.pendingAction = null;
    }
    g.x = Math.max(30, Math.min(FIELD.width - 30, g.x));
    g.y = Math.max(70, Math.min(636, g.y));

    return events;
  }

  return { state, step, reset, bedAt, seasonFactor, stageOf };
}

export { SEASONS };
