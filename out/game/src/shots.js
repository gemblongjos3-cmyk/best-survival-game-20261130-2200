// Deterministic screenshot scenes (?shot=start|play|night|end&seed=N).
// Each stages a complete, readable game state, then the page sets
// window.__shotReady once it has rendered a couple of frames.
import { COSTS } from './config.js';
import { newGame, startGame, tryCraft } from './world.js';

function placeStructures(g, kinds) {
  const p = g.player;
  kinds.forEach((kind, i) => {
    const a = -0.6 + i * 0.7;
    g.structures.push({ kind, x: p.x + Math.cos(a) * 130, y: p.y + Math.sin(a) * 130, lit: true });
  });
}

export function stageShot(shot, seed) {
  const g = newGame(seed);
  g.phase = 'playing';
  const p = g.player;
  if (shot === 'start') {
    g.phase = 'title';
    g.time = 2.4;
    return g;
  }
  if (shot === 'play') {
    // Midday, day 2: stocked inventory, campfire lit, gathering a tree.
    g.day = 2; g.time = 1 * 90 + 22; // day 2, midday
    g.inv = { wood: 12, stone: 8, berry: 4, water: 3 };
    g.hasSpear = true;
    g.stats.gathered = 27; g.stats.crafted = 2;
    // Player beside a tree, mid-gather; campfire placed AFTER the move so it
    // stays in frame next to the player.
    const tree = g.resources.find((r) => r.kind === 'tree');
    if (tree) {
      p.x = tree.x + 52; p.y = tree.y + 30; p.face = Math.atan2(tree.y - p.y, tree.x - p.x);
      g.gather = { res: tree, t: 0.3 };
    }
    placeStructures(g, ['campfire']);
    return g;
  }
  if (shot === 'night') {
    // Night, day 3: campfire + lean-to, three wolves circling the firelight.
    g.day = 3; g.time = 2 * 90 + 66; // day 3, night
    g.inv = { wood: 6, stone: 4, berry: 2, water: 2 };
    g.hasSpear = true;
    g.stats.gathered = 41; g.stats.crafted = 3; g.stats.wolvesSlain = 2;
    p.health = 88; p.hunger = 62; p.thirst = 71; p.warmth = 54;
    placeStructures(g, ['campfire', 'shelter']);
    const fire = g.structures[0];
    p.x = fire.x + 70; p.y = fire.y + 46; p.face = Math.atan2(-40, 120);
    for (let i = 0; i < 3; i++) {
      const a = 0.5 + i * 1.1;
      g.wolves.push({ x: fire.x + Math.cos(a) * 195, y: fire.y + Math.sin(a) * 195, hp: 3, biteT: 0, state: 'hunt' });
    }
    g.toasts.push({ text: '3 Ash Wolves stalk the dark — stay near fire!', life: 3 });
    return g;
  }
  if (shot === 'end') {
    // Win screen: signal fire built, rescue coming.
    g.day = 4; g.time = 3 * 90 + 30;
    g.inv = { wood: 2, stone: 1, berry: 3, water: 2 };
    g.hasSpear = true;
    g.stats.gathered = 58; g.stats.crafted = 4; g.stats.wolvesSlain = 4;
    placeStructures(g, ['campfire', 'signal']);
    g.phase = 'win';
    g.winT = 0;
    return g;
  }
  // Fallback: plain play scene.
  startGame(g);
  return g;
}

export function shotList() {
  return [
    { name: '1-play.jpg', query: '?shot=play&seed=7' },
    { name: '2-night.jpg', query: '?shot=night&seed=7' },
    { name: '3-start.jpg', query: '?shot=start&seed=7' },
    { name: '4-end.jpg', query: '?shot=end&seed=7' },
  ];
}
