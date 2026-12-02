// SUNSPROUT VALLEY — drawing only: the valley, the beds, the gardener with
// his watering can, the season calendar, the seed and harvest inventories.
// 1280x720 field scaled to fit the window. Animations read state.time only,
// so the same state always paints the same frame.

import {
  CROPS, CROP_BY_ID, FIELD, FONT, PALETTE, POND, SEASON_LENGTH, SEASONS, TOOLS,
} from './config.js';
import { stageOf } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_VICTORY = 'victory';

// Bottom bar geometry (shared with main.js hit-testing).
export const BAR = { y: 648, h: 72 };
export const TOOL_SLOTS = TOOLS.map((t, i) => ({ id: t.id, x: 12 + i * 46, y: 662, w: 42, h: 42 }));
export const SEED_SLOTS = CROPS.map((c, i) => ({ id: c.id, x: 300 + i * 52, y: 662, w: 48, h: 42 }));
export const HARVEST_SLOTS = CROPS.map((c, i) => ({ id: c.id, x: 728 + i * 52, y: 662, w: 48, h: 42 }));
export const SELL_ALL = { x: 1152, y: 662, w: 116, h: 42 };

/** What a click at field coordinates hits: a UI slot, or null (garden). */
export function hitTest(x, y) {
  for (const s of TOOL_SLOTS) {
    if (x >= s.x && x <= s.x + s.w && y >= s.y && y <= s.y + s.h) return { kind: 'tool', id: s.id };
  }
  for (const s of SEED_SLOTS) {
    if (x >= s.x && x <= s.x + s.w && y >= s.y && y <= s.y + s.h) return { kind: 'seed', id: s.id };
  }
  for (const s of HARVEST_SLOTS) {
    if (x >= s.x && x <= s.x + s.w && y >= s.y && y <= s.y + s.h) return { kind: 'harvest', id: s.id };
  }
  if (x >= SELL_ALL.x && x <= SELL_ALL.x + SELL_ALL.w && y >= SELL_ALL.y && y <= SELL_ALL.y + SELL_ALL.h) return { kind: 'sellall' };
  return null;
}

// Deterministic decoration: flowers and pebbles placed by a fixed-seed RNG.
function mulberry32(seed) {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const decorRng = mulberry32(20261202);
const FLOWERS = Array.from({ length: 26 }, () => ({
  x: 40 + decorRng() * 1200, y: 70 + decorRng() * 560,
  c: ['#e86a92', '#f2c230', '#ffffff', '#c98ae8'][Math.floor(decorRng() * 4)],
  r: 2 + decorRng() * 2,
}));
const PEBBLES = Array.from({ length: 18 }, () => ({
  x: 40 + decorRng() * 1200, y: 70 + decorRng() * 560, r: 2 + decorRng() * 3,
}));

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawCrop(ctx, def, stage, cx, cy, t, ripe) {
  const s = stage;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(1.35, 1.35);
  if (s === 0) {
    // Seeds: three dots on the soil.
    ctx.fillStyle = '#3a2a18';
    for (const [dx, dy] of [[-14, 4], [0, -4], [14, 4]]) {
      ctx.beginPath(); ctx.arc(dx, dy, 3, 0, Math.PI * 2); ctx.fill();
    }
  } else if (s === 1) {
    // Sprout: two small leaves.
    ctx.strokeStyle = def.leaf; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, 6); ctx.quadraticCurveTo(-8, -4, -12, -10); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, 6); ctx.quadraticCurveTo(8, -4, 12, -10); ctx.stroke();
  } else {
    const h = s === 2 ? 16 : s === 3 ? 26 : 32;
    // Stem.
    ctx.strokeStyle = def.leaf; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, 8); ctx.lineTo(0, 8 - h); ctx.stroke();
    // Leaves.
    ctx.fillStyle = def.leaf;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(side * 10, 8 - h * 0.55, 11, 5, side * 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
    if (s >= 3) {
      // Fruit / flower / head, by shape.
      ctx.fillStyle = def.fruit;
      if (def.shape === 'flower') {
        for (let i = 0; i < 8; i += 1) {
          const a = (i / 8) * Math.PI * 2;
          ctx.beginPath();
          ctx.ellipse(Math.cos(a) * 11, 8 - h + Math.sin(a) * 11, 7, 4, a, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#7a4a12';
        ctx.beginPath(); ctx.arc(0, 8 - h, 8, 0, Math.PI * 2); ctx.fill();
      } else if (def.shape === 'round') {
        ctx.beginPath(); ctx.arc(0, 8 - h, 13, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#b45f10'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(0, 8 - h - 13); ctx.quadraticCurveTo(4, 8 - h - 18, 8, 8 - h - 16); ctx.stroke();
      } else if (def.shape === 'stalk') {
        ctx.fillStyle = def.fruit;
        ctx.beginPath(); ctx.ellipse(0, 8 - h - 4, 7, 14, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = def.leaf; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(-7, 8 - h - 10); ctx.lineTo(-7, 8 - h + 6); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(7, 8 - h - 10); ctx.lineTo(7, 8 - h + 6); ctx.stroke();
      } else if (def.shape === 'root') {
        ctx.beginPath(); ctx.moveTo(-6, 8 - h + 2); ctx.lineTo(6, 8 - h + 2); ctx.lineTo(0, 8 + 8); ctx.closePath(); ctx.fill();
      } else {
        // berry: a cluster of small fruits.
        for (const [dx, dy] of [[-8, -h - 2], [6, -h - 6], [0, -h + 4], [-2, -h - 10]]) {
          ctx.beginPath(); ctx.arc(dx, 8 + dy, 5, 0, Math.PI * 2); ctx.fill();
        }
      }
    }
    if (ripe) {
      // Ripe glow: a gold ring pulsing gently with world time.
      ctx.strokeStyle = `rgba(242,194,48,${0.55 + 0.35 * Math.sin(t * 3)})`;
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, 30, 0, Math.PI * 2); ctx.stroke();
    }
  }
  ctx.restore();
}

function drawGardener(ctx, g, tool, t) {
  ctx.save();
  ctx.translate(g.x, g.y);
  ctx.scale(1.3, 1.3);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath(); ctx.ellipse(0, 14, 16, 5, 0, 0, Math.PI * 2); ctx.fill();
  // Body (overalls).
  ctx.fillStyle = '#4a7ec2';
  roundRect(ctx, -9, -2, 18, 16, 6); ctx.fill();
  // Head.
  ctx.fillStyle = '#f2c9a0';
  ctx.beginPath(); ctx.arc(0, -10, 9, 0, Math.PI * 2); ctx.fill();
  // Straw hat.
  ctx.fillStyle = '#e8c96a';
  ctx.beginPath(); ctx.ellipse(0, -15, 14, 4, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(0, -16, 7, Math.PI, 0); ctx.fill();
  // Watering can in hand (always carried — the gardener's main tool).
  const canX = g.face * 14;
  const tilt = g.busyT > 0 ? -0.5 : -0.15;
  ctx.save();
  ctx.translate(canX, 4);
  ctx.rotate(tilt);
  ctx.fillStyle = '#3f8fbf';
  roundRect(ctx, -8, -6, 16, 12, 3); ctx.fill();
  ctx.strokeStyle = '#2f6f9f'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(8, -2); ctx.lineTo(16, -8); ctx.stroke();
  ctx.fillStyle = '#2f6f9f';
  ctx.beginPath(); ctx.arc(17, -9, 3, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // Water drops while busy watering.
  if (g.busyT > 0 && tool === 'water') {
    ctx.fillStyle = 'rgba(120,190,255,0.9)';
    for (let i = 0; i < 4; i += 1) {
      const dy = ((t * 60 + i * 9) % 26);
      ctx.beginPath(); ctx.arc(canX + g.face * (16 + i * 2), 2 + dy, 2, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const W = FIELD.width;
  const H = FIELD.height;

  function fit() {
    const scale = Math.min(canvas.width / W, canvas.height / H);
    ctx.setTransform(scale, 0, 0, scale, (canvas.width - W * scale) / 2, (canvas.height - H * scale) / 2);
  }

  function drawTopBar(state, best) {
    const season = SEASONS[state.seasonIndex];
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(0, 0, W, 56);
    ctx.fillStyle = PALETTE.panelEdge;
    ctx.fillRect(0, 56, W, 2);
    // Season calendar: 4 chips + day + progress.
    ctx.font = 'bold 13px ' + FONT;
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    SEASONS.forEach((s, i) => {
      const x = 12 + i * 70;
      const current = i === state.seasonIndex;
      ctx.fillStyle = current ? '#f2c230' : '#33452c';
      roundRect(ctx, x, 11, 64, 34, 7); ctx.fill();
      ctx.fillStyle = current ? '#24361f' : PALETTE.text;
      ctx.fillText(`${s.icon} ${s.short}`, x + 8, 29);
    });
    const dayX = 12 + 4 * 70 + 12;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(`Day ${state.day}/5`, dayX, 22);
    ctx.fillStyle = '#33452c';
    roundRect(ctx, dayX, 32, 130, 8, 4); ctx.fill();
    ctx.fillStyle = '#f2c230';
    roundRect(ctx, dayX, 32, 130 * (state.seasonTime / SEASON_LENGTH), 8, 4); ctx.fill();
    // Title + coins, centre.
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 20px ' + FONT;
    ctx.fillText('SUNSPROUT VALLEY', W / 2, 20);
    ctx.font = 'bold 15px ' + FONT;
    ctx.fillStyle = PALETTE.gold;
    ctx.fillText(`● ${state.coins} coins   ·   best ${best}`, W / 2, 44);
    // Water + quests/feats, right.
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 13px ' + FONT;
    ctx.fillText('WATER', 1010, 20);
    ctx.fillStyle = '#33452c';
    roundRect(ctx, 1020, 12, 120, 14, 7); ctx.fill();
    ctx.fillStyle = '#5fb4e8';
    roundRect(ctx, 1020, 12, 120 * (state.water / 10), 14, 7); ctx.fill();
    ctx.fillStyle = '#eef1f5';
    ctx.textAlign = 'center';
    ctx.fillText(`${state.water}/10`, 1080, 20);
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.muted;
    const doneQ = state.quests.filter((q) => q.done).length;
    const doneF = state.feats.filter((f) => f.done).length;
    ctx.fillText(`Quests ${doneQ}/${state.quests.length}   Feats ${doneF}/${state.feats.length}`, 1268, 44);
  }

  function drawGarden(state) {
    const season = SEASONS[state.seasonIndex];
    ctx.fillStyle = season.grass;
    ctx.fillRect(0, 58, W, 590);
    // Pebbles and flowers.
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    for (const p of PEBBLES) { ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill(); }
    if (state.seasonIndex === 0) {
      for (const f of FLOWERS) {
        ctx.fillStyle = f.c;
        ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2); ctx.fill();
      }
    }
    if (state.seasonIndex === 2) {
      ctx.fillStyle = 'rgba(214,120,40,0.5)';
      for (const f of FLOWERS.slice(0, 12)) { ctx.beginPath(); ctx.arc(f.x, f.y, f.r + 1, 0, Math.PI * 2); ctx.fill(); }
    }
    if (state.seasonIndex === 3) {
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      for (const f of FLOWERS.slice(0, 16)) { ctx.beginPath(); ctx.arc(f.x, f.y, f.r + 1, 0, Math.PI * 2); ctx.fill(); }
    }
    // Dirt path from the bottom to the beds.
    ctx.fillStyle = PALETTE.path;
    ctx.fillRect(620, 450, 40, 198);
    ctx.fillRect(180, 450, 900, 40);
    // Pond.
    ctx.fillStyle = '#3f8fbf';
    ctx.beginPath(); ctx.ellipse(POND.x, POND.y, POND.rx, POND.ry, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 2;
    const ripple = (state.time % 2) / 2;
    ctx.beginPath(); ctx.ellipse(POND.x, POND.y, POND.rx * (0.5 + ripple * 0.4), POND.ry * (0.5 + ripple * 0.4), 0, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#eaf6ff'; ctx.font = 'bold 12px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('POND — click to refill', POND.x, POND.y);
    // Beds.
    state.beds.forEach((bed, i) => {
      const cx = bed.x + bed.w / 2;
      const cy = bed.y + bed.h / 2;
      ctx.fillStyle = bed.tilled ? (bed.crop && bed.crop.moisture > 0.4 ? PALETTE.soilWet : PALETTE.soilTilled) : PALETTE.soil;
      roundRect(ctx, bed.x, bed.y, bed.w, bed.h, 10); ctx.fill();
      ctx.strokeStyle = PALETTE.bedEdge; ctx.lineWidth = 3;
      roundRect(ctx, bed.x, bed.y, bed.w, bed.h, 10); ctx.stroke();
      // Furrows on tilled beds.
      if (bed.tilled) {
        ctx.strokeStyle = 'rgba(0,0,0,0.18)'; ctx.lineWidth = 2;
        for (let r = 1; r <= 3; r += 1) {
          ctx.beginPath(); ctx.moveTo(bed.x + 14, bed.y + (r * bed.h) / 4); ctx.lineTo(bed.x + bed.w - 14, bed.y + (r * bed.h) / 4); ctx.stroke();
        }
      }
      // Moisture bar.
      if (bed.crop) {
        ctx.fillStyle = '#33452c';
        roundRect(ctx, bed.x + 10, bed.y + bed.h - 12, bed.w - 20, 6, 3); ctx.fill();
        ctx.fillStyle = '#5fb4e8';
        roundRect(ctx, bed.x + 10, bed.y + bed.h - 12, (bed.w - 20) * bed.crop.moisture, 6, 3); ctx.fill();
      }
      // Crop.
      if (bed.crop) {
        const def = CROP_BY_ID[bed.crop.type];
        drawCrop(ctx, def, stageOf(bed.crop.growth), cx, cy + 6, state.time, bed.crop.growth >= 1);
        if (bed.crop.fertilized) {
          ctx.fillStyle = '#f2c230'; ctx.font = 'bold 14px ' + FONT; ctx.textAlign = 'left';
          ctx.fillText('✦', bed.x + 6, bed.y + 18);
        }
        if (bed.crop.pest) {
          const px = cx + bed.crop.pest.dx;
          const py = cy + bed.crop.pest.dy;
          ctx.fillStyle = '#2b2b2b';
          ctx.beginPath(); ctx.arc(px, py, 7, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = '#2b2b2b'; ctx.lineWidth = 2;
          for (const a of [-0.6, 0, 0.6]) {
            ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + Math.cos(a + 1.2) * 11, py + Math.sin(a + 1.2) * 8); ctx.stroke();
          }
          ctx.fillStyle = '#e0492f'; ctx.font = 'bold 16px ' + FONT; ctx.textAlign = 'center';
          ctx.fillText('!', px, py - 14);
        }
      } else if (!bed.tilled) {
        ctx.fillStyle = 'rgba(244,241,222,0.55)'; ctx.font = '13px ' + FONT; ctx.textAlign = 'center';
        ctx.fillText('untilled — hoe it (1)', cx, cy + 4);
      } else {
        ctx.fillStyle = 'rgba(244,241,222,0.55)'; ctx.font = '13px ' + FONT; ctx.textAlign = 'center';
        ctx.fillText('empty — plant seeds (2)', cx, cy + 4);
      }
      // Scarecrow on a protected bed.
      if (bed.protected) {
        ctx.strokeStyle = '#7a5a30'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(bed.x + bed.w - 22, bed.y + 8); ctx.lineTo(bed.x + bed.w - 22, bed.y + 44); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(bed.x + bed.w - 34, bed.y + 20); ctx.lineTo(bed.x + bed.w - 10, bed.y + 20); ctx.stroke();
        ctx.fillStyle = '#e8c96a';
        ctx.beginPath(); ctx.arc(bed.x + bed.w - 22, bed.y + 8, 7, 0, Math.PI * 2); ctx.fill();
      }
      // Sprinkler on a bed.
      if (bed.sprinkler) {
        ctx.fillStyle = '#c9c9c9';
        ctx.beginPath(); ctx.arc(bed.x + 18, bed.y + 14, 5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(120,190,255,0.7)';
        for (let a = 0; a < 3; a += 1) {
          const ang = -0.4 - a * 0.5 + Math.sin(state.time * 2 + i) * 0.1;
          ctx.beginPath(); ctx.arc(bed.x + 18 + Math.cos(ang) * 16, bed.y + 14 + Math.sin(ang) * 16, 2, 0, Math.PI * 2); ctx.fill();
        }
      }
    });
    // Current quest line.
    const current = state.quests.find((q) => !q.done);
    if (current) {
      ctx.fillStyle = 'rgba(36,54,31,0.85)';
      roundRect(ctx, 12, 64, 460, 26, 7); ctx.fill();
      ctx.fillStyle = PALETTE.text; ctx.font = '13px ' + FONT; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillText(`Quest: ${current.text}  (${current.progress}/${current.target})`, 24, 78);
    }
    // Message toast.
    if (state.messageT > 0 && state.message) {
      ctx.fillStyle = 'rgba(20,30,18,0.9)';
      const w = ctx.measureText(state.message).width + 32;
      roundRect(ctx, (W - w) / 2, 96, w, 30, 8); ctx.fill();
      ctx.fillStyle = '#ffe9a8'; ctx.font = 'bold 14px ' + FONT; ctx.textAlign = 'center';
      ctx.fillText(state.message, W / 2, 112);
    }
  }

  function drawBottomBar(state) {
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(0, BAR.y, W, BAR.h);
    ctx.fillStyle = PALETTE.panelEdge;
    ctx.fillRect(0, BAR.y, W, 2);
    ctx.font = 'bold 10px ' + FONT; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('TOOLS', 12, 660);
    ctx.fillText('SEEDS — click to buy', 300, 660);
    ctx.fillText('HARVEST — click to sell', 728, 660);
    // Tools.
    TOOL_SLOTS.forEach((s, i) => {
      const tool = TOOLS[i];
      const selected = state.selectedTool === tool.id;
      ctx.fillStyle = selected ? '#f2c230' : '#33452c';
      roundRect(ctx, s.x, s.y, s.w, s.h, 7); ctx.fill();
      ctx.fillStyle = selected ? '#24361f' : PALETTE.text;
      ctx.font = 'bold 15px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(tool.key, s.x + s.w / 2, s.y + 14);
      ctx.font = '9px ' + FONT;
      ctx.fillText(tool.name.split(' ')[0], s.x + s.w / 2, s.y + 30);
    });
    // Seeds.
    SEED_SLOTS.forEach((s, i) => {
      const crop = CROPS[i];
      const selected = state.selectedSeed === crop.id;
      const afford = state.coins >= crop.seed;
      ctx.fillStyle = selected ? '#f2c230' : '#33452c';
      roundRect(ctx, s.x, s.y, s.w, s.h, 7); ctx.fill();
      ctx.fillStyle = selected ? '#24361f' : (afford ? PALETTE.text : '#7a8468');
      ctx.font = 'bold 12px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(crop.name.slice(0, 4), s.x + s.w / 2, s.y + 12);
      ctx.font = '11px ' + FONT;
      ctx.fillText(`×${state.seeds[crop.id]}  ${crop.seed}c`, s.x + s.w / 2, s.y + 29);
    });
    // Harvest.
    HARVEST_SLOTS.forEach((s, i) => {
      const crop = CROPS[i];
      ctx.fillStyle = state.harvest[crop.id] > 0 ? '#4a7d3a' : '#2c3a26';
      roundRect(ctx, s.x, s.y, s.w, s.h, 7); ctx.fill();
      ctx.fillStyle = PALETTE.text;
      ctx.font = 'bold 12px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(crop.name.slice(0, 4), s.x + s.w / 2, s.y + 12);
      ctx.font = '11px ' + FONT;
      ctx.fillText(`×${state.harvest[crop.id]}  ${crop.sell}c`, s.x + s.w / 2, s.y + 29);
    });
    // Sell all.
    ctx.fillStyle = state.harvest && Object.values(state.harvest).some((n) => n > 0) ? '#e8a020' : '#4a4436';
    roundRect(ctx, SELL_ALL.x, SELL_ALL.y, SELL_ALL.w, SELL_ALL.h, 7); ctx.fill();
    ctx.fillStyle = '#1c2416'; ctx.font = 'bold 14px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('SELL ALL', SELL_ALL.x + SELL_ALL.w / 2, SELL_ALL.y + SELL_ALL.h / 2);
  }

  function drawPanel(title, lines, accent) {
    ctx.fillStyle = 'rgba(12,20,12,0.72)';
    ctx.fillRect(0, 58, W, 590);
    const w = 640;
    const h = 130 + lines.length * 26;
    const x = (W - w) / 2;
    const y = 200;
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, x, y, w, h, 14); ctx.fill();
    ctx.strokeStyle = accent; ctx.lineWidth = 3;
    roundRect(ctx, x, y, w, h, 14); ctx.stroke();
    ctx.fillStyle = accent; ctx.font = 'bold 34px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(title, W / 2, y + 44);
    ctx.fillStyle = PALETTE.text; ctx.font = '16px ' + FONT;
    lines.forEach((line, i) => ctx.fillText(line, W / 2, y + 92 + i * 26));
  }

  function draw(state, screen, best) {
    fit();
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, W, H);
    drawGarden(state);
    drawTopBar(state, best);
    drawBottomBar(state);
    drawGardener(ctx, state.gardener, state.selectedTool, state.time);
    if (screen === SCREEN_TITLE) {
      drawPanel('SUNSPROUT VALLEY', [
        'Grow a valley garden through 4 seasons: 8 crops, 6 beds, 6 tools, 12 quests, 10 feats',
        'WASD / arrows move · mouse aims · click a bed to use the selected tool',
        '1–6 tools · click seeds to buy · click harvest to sell · R near the pond refills the can',
        'Reach 300 coins for the Harvest Festival!',
        'PRESS SPACE OR CLICK TO START',
      ], '#f2c230');
    } else if (screen === SCREEN_PAUSED) {
      drawPanel('PAUSED', ['Press P or Esc to keep gardening.'], '#8b93a3');
    } else if (screen === SCREEN_VICTORY) {
      const s = state.stats;
      drawPanel('HARVEST FESTIVAL!', [
        `You reached ${state.coins} coins — the valley celebrates your garden!`,
        `Crops harvested: ${s.harvested} · coins earned: ${state.earnedTotal} · pests shooed: ${s.pestsShooed}`,
        `Quests done: ${state.quests.filter((q) => q.done).length}/${state.quests.length} · Feats: ${state.feats.filter((f) => f.done).length}/${state.feats.length}`,
        'Press Space or click to plant a new year.',
      ], '#f2c230');
    }
  }

  return { draw, hitTest, BAR, TOOL_SLOTS, SEED_SLOTS, HARVEST_SLOTS, SELL_ALL };
}
