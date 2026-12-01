// Scenario config for EMBERFALL ISLE — an ashen volcanic isle.
// Every tuning number, name and colour in one place. The other candidates
// share the engine and differ here (biome, threat, weather, win line).
export const GAME = {
  id: 'emberfall-isle',
  title: 'EMBERFALL ISLE',
  subtitle: 'Survive the ashen isle — gather, craft, endure the night.',
  hero: 'MARA, THE STRANDED SCOUT',
  heroName: 'Mara',
  winDays: 5,
};

export const FIELD = { width: 1280, height: 720 };
export const WORLD = { width: 2560, height: 1440 };
export const STEP = 1 / 60;
export const DAY_LEN = 90; // seconds per full day (55 day + 35 night)
export const DAY_PART = 55 / 90; // fraction of the day that is daylight

export const PLAYER = {
  radius: 16,
  speed: 225,
  gatherRange: 78,
  attackRangeFist: 46,
  attackRangeSpear: 78,
  attackCooldown: 0.38,
  gatherTime: 0.55,
};

export const STATS = {
  maxHealth: 100,
  maxHunger: 100,
  maxThirst: 100,
  maxWarmth: 100,
  hungerDrain: 100 / 240, // per second
  thirstDrain: 100 / 175,
  starveDps: 2.2,
  dehydrateDps: 3.0,
  freezeDps: 2.0,
  nightWarmthDrain: 9, // per second away from fire at night
  fireWarmthRegen: 26,
  shelterHeal: 2.5,
  berryHunger: 26,
  waterThirst: 32,
};

export const COSTS = {
  campfire: { wood: 5, stone: 3 },
  shelter: { wood: 8, stone: 2 },
  spear: { wood: 3, stone: 2 },
  signal: { wood: 10, stone: 5 },
};

export const CRAFT = [
  { key: '1', id: 'campfire', name: 'Campfire', verb: 'Build a campfire — light & warmth' },
  { key: '2', id: 'shelter', name: 'Lean-to', verb: 'Build a lean-to — heal & rest' },
  { key: '3', id: 'spear', name: 'Spear', verb: 'Craft a spear — fight the wolves' },
  { key: '4', id: 'signal', name: 'Signal Fire', verb: 'Build the signal fire — call rescue' },
];

export const THREAT = {
  name: 'Ash Wolf',
  plural: 'Ash Wolves',
  color: '#6b6f78',
  eye: '#ffb347',
  hp: 3,
  speed: 148,
  damage: 12,
  biteCooldown: 1.0,
  radius: 15,
  fistDamage: 1,
  spearDamage: 2,
  fireRepelRadius: 175,
};

export const WORLDGEN = {
  trees: 26, rocks: 16, bushes: 12, springs: 6, tufts: 90,
  treeYield: 3, rockYield: 3, bushYield: 3,
};

export const PALETTE = {
  ground: '#3d4a2f', groundDark: '#33402a', groundLight: '#46563a',
  grassTuft: '#5a7046',
  treeTrunk: '#5a4632', treeCanopy: '#2f6b34', treeCanopy2: '#3a7d3a',
  treeDead: '#4a4038',
  rock: '#8d8d94', rockDark: '#6e6e75',
  bush: '#4d8a3f', berry: '#d94f6a',
  water: '#3f7fa8', waterDark: '#2f6488', sand: '#a08b5f',
  player: '#e8b34b', playerDark: '#b07f2a', playerCloth: '#c94f38',
  fire: '#ff9a2e', fireHot: '#ffd23e', ember: '#ff6b1a',
  skyDay: '#8fc3e8', skyDusk: '#e8915a', skyNight: '#0d1526',
  nightTint: 'rgba(8, 14, 34, 0.62)',
  wolf: '#6b6f78', wolfDark: '#4c4f57',
  hudPanel: 'rgba(12, 18, 12, 0.72)', hudText: '#f2ead8', hudMuted: '#b9b39a',
  barHealth: '#d94f4f', barHunger: '#e8a33d', barThirst: '#4fa8d8', barWarmth: '#ff8a3d',
  ash: 'rgba(200, 190, 175, 0.5)',
  title: '#ffd23e', titleShadow: '#7a2d12',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const BEST_KEY = 'emberfall-isle.best';
