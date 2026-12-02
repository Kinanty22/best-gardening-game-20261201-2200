// SUNSPROUT VALLEY — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to
// the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };
export const STEP = 1 / 60;

export const SEASONS = [
  { name: 'Spring', short: 'SPR', icon: '❀', sky: '#a8d8ea', grass: '#7ec850', ground: '#8a6b46' },
  { name: 'Summer', short: 'SUM', icon: '☀', sky: '#8fd0ff', grass: '#5cb83f', ground: '#7d5f3c' },
  { name: 'Autumn', short: 'AUT', icon: '🍂', sky: '#f2c184', grass: '#a8a04a', ground: '#6e5233' },
  { name: 'Winter', short: 'WIN', icon: '❄', sky: '#cfdce8', grass: '#cfe0d8', ground: '#5d4c38' },
];
export const SEASON_LENGTH = 75; // seconds per season (5 days of 15 s)
export const DAY_LENGTH = 15;

export const GARDENER = { speed: 230, radius: 16, interactRange: 170 };

export const WATER_MAX = 10;

// Beds: 3 columns x 2 rows, each 200x120.
export const BEDS = [
  { x: 180, y: 150, w: 200, h: 120 },
  { x: 540, y: 150, w: 200, h: 120 },
  { x: 900, y: 150, w: 200, h: 120 },
  { x: 180, y: 330, w: 200, h: 120 },
  { x: 540, y: 330, w: 200, h: 120 },
  { x: 900, y: 330, w: 200, h: 120 },
];
export const POND = { x: 150, y: 560, rx: 115, ry: 46 };

export const CROPS = [
  { id: 'lettuce', name: 'Lettuce', seasons: [0], grow: 20, seed: 2, sell: 6, leaf: '#58b368', fruit: '#7ed07e', shape: 'leaf' },
  { id: 'carrot', name: 'Carrot', seasons: [0, 2], grow: 25, seed: 3, sell: 8, leaf: '#4da34d', fruit: '#e8821e', shape: 'root' },
  { id: 'strawberry', name: 'Strawberry', seasons: [0, 1], grow: 45, seed: 7, sell: 20, leaf: '#3f9142', fruit: '#e83a4e', shape: 'berry' },
  { id: 'sunflower', name: 'Sunflower', seasons: [1], grow: 30, seed: 4, sell: 12, leaf: '#4da34d', fruit: '#f2c230', shape: 'flower' },
  { id: 'tomato', name: 'Tomato', seasons: [1], grow: 35, seed: 5, sell: 15, leaf: '#3f9142', fruit: '#e0492f', shape: 'berry' },
  { id: 'corn', name: 'Corn', seasons: [1], grow: 40, seed: 6, sell: 18, leaf: '#5aa843', fruit: '#f2d230', shape: 'stalk' },
  { id: 'eggplant', name: 'Eggplant', seasons: [1, 2], grow: 40, seed: 6, sell: 16, leaf: '#4a7d3a', fruit: '#7b4ba8', shape: 'berry' },
  { id: 'pumpkin', name: 'Pumpkin', seasons: [2], grow: 50, seed: 8, sell: 25, leaf: '#4a7d3a', fruit: '#e8821e', shape: 'round' },
];
export const CROP_BY_ID = Object.fromEntries(CROPS.map((c) => [c.id, c]));

export const TOOLS = [
  { id: 'hoe', name: 'Hoe', key: '1', cost: 0, hint: 'Till a bed' },
  { id: 'seed', name: 'Seeds', key: '2', cost: 0, hint: 'Plant the selected seed' },
  { id: 'water', name: 'Watering can', key: '3', cost: 0, hint: 'Water a bed' },
  { id: 'fertilizer', name: 'Fertilizer', key: '4', cost: 5, hint: '2x growth until harvest' },
  { id: 'scarecrow', name: 'Scarecrow', key: '5', cost: 12, hint: 'Keep pests off a bed' },
  { id: 'sprinkler', name: 'Sprinkler', key: '6', cost: 20, hint: 'Auto-waters a bed' },
];
export const TOOL_BY_ID = Object.fromEntries(TOOLS.map((t) => [t.id, t]));

export const START_COINS = 30;
export const START_SEEDS = { lettuce: 2, carrot: 1, sunflower: 1, tomato: 0, corn: 0, strawberry: 0, eggplant: 0, pumpkin: 0 };
export const FESTIVAL_GOAL = 300;

export const QUESTS = [
  { id: 'till', text: 'Till your first bed', target: 1 },
  { id: 'plant', text: 'Plant your first seed', target: 1 },
  { id: 'water', text: 'Water a crop', target: 1 },
  { id: 'harvest', text: 'Harvest your first crop', target: 1 },
  { id: 'coins50', text: 'Earn 50 coins in total', target: 50 },
  { id: 'summer', text: 'Harvest a crop in Summer', target: 1 },
  { id: 'variety', text: 'Plant 3 different crops', target: 3 },
  { id: 'harvest10', text: 'Harvest 10 crops', target: 10 },
  { id: 'fertilizer', text: 'Use fertilizer once', target: 1 },
  { id: 'scarecrow', text: 'Place a scarecrow', target: 1 },
  { id: 'coins150', text: 'Earn 150 coins in total', target: 150 },
  { id: 'festival', text: 'Reach the Harvest Festival (300 coins)', target: 300 },
];

export const FEATS = [
  { id: 'sprout', text: 'First Sprout' },
  { id: 'firstharvest', text: 'First Harvest' },
  { id: 'greenthumb', text: 'Green Thumb (5 harvests)' },
  { id: 'bountiful', text: 'Bountiful (15 harvests)' },
  { id: 'fourseasons', text: 'Four Seasons (harvest in all 4)' },
  { id: 'pestpatrol', text: 'Pest Patrol (shoo 5 pests)' },
  { id: 'richseason', text: 'Rich Season (100 coins in one season)' },
  { id: 'master', text: 'Master Gardener (all 8 crops)' },
  { id: 'waterwise', text: 'Water Wise (water 30 times)' },
  { id: 'festival', text: 'Festival Winner' },
];

export const PALETTE = {
  backdrop: '#1c2b1a',
  panel: '#24361f',
  panelEdge: '#3d5a33',
  text: '#f4f1de',
  muted: '#b9c4a5',
  gold: '#f2c230',
  soil: '#6b4a2f',
  soilWet: '#4e331f',
  soilTilled: '#7d5a38',
  bedEdge: '#a08050',
  path: '#c9b18a',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const BEST_KEY = 'sunsprout-valley.best';
