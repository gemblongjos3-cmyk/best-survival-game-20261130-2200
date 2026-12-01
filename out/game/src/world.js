// Pure survival simulation: no DOM, no canvas, no audio. Node can import it
// for logic tests; the browser drives it from main.js.
import { COSTS, DAY_LEN, DAY_PART, FIELD, GAME, PLAYER, STATS, THREAT, WORLD, WORLDGEN } from './config.js';
import { makeRng } from './random.js';

export function clamp(v, min, max) { return v < min ? min : v > max ? max : v; }
export function dist(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }

export function newGame(seed = 1) {
  const rng = makeRng(seed);
  const g = {
    seed, rng,
    time: 0, // seconds since dawn of day 1
    day: 1,
    phase: 'title', // title | playing | paused | over | win
    player: {
      x: WORLD.width / 2, y: WORLD.height / 2, vx: 0, vy: 0,
      face: 0, health: 100, hunger: 100, thirst: 100, warmth: 100,
      moving: false, attackT: 0, swingT: 0, hurtT: 0,
    },
    inv: { wood: 0, stone: 0, berry: 0, water: 0 },
    hasSpear: false,
    structures: [], // {kind:'campfire'|'shelter'|'signal', x, y, lit}
    resources: [], // {kind:'tree'|'rock'|'bush'|'spring', x, y, left}
    wolves: [], // {x, y, hp, biteT, state}
    particles: [], // {x,y,vx,vy,life,maxLife,kind,size}
    floats: [], // {x,y,text,life}
    gather: null, // {res, t}
    toasts: [], // {text, life}
    stats: { gathered: 0, crafted: 0, wolvesSlain: 0, daysLived: 0 },
    nightSpawned: false,
    winT: 0,
    message: '',
    overReason: '',
  };
  scatter(g);
  return g;
}

function scatter(g) {
  const rng = g.rng;
  const placed = [];
  const far = (x, y, min) => placed.every((p) => dist(x, y, p.x, p.y) > min);
  const place = (kind, n, minGap, yieldN) => {
    let tries = 0;
    while (n > 0 && tries++ < 400) {
      const x = rng.range(120, WORLD.width - 120);
      const y = rng.range(120, WORLD.height - 120);
      if (dist(x, y, WORLD.width / 2, WORLD.height / 2) < 220) continue;
      if (!far(x, y, minGap)) continue;
      placed.push({ x, y });
      g.resources.push({ kind, x, y, left: yieldN });
      n--;
    }
  };
  place('spring', WORLDGEN.springs, 200, 99);
  place('tree', WORLDGEN.trees, 110, WORLDGEN.treeYield);
  place('rock', WORLDGEN.rocks, 120, WORLDGEN.rockYield);
  place('bush', WORLDGEN.bushes, 110, WORLDGEN.bushYield);
  for (let i = 0; i < WORLDGEN.tufts; i++) {
    g.resources.push({ kind: 'tuft', x: rng.range(60, WORLD.width - 60), y: rng.range(60, WORLD.height - 60), left: 1 });
  }
}

export function isNight(g) { return (g.time % DAY_LEN) / DAY_LEN >= DAY_PART; }
export function dayFrac(g) { return (g.time % DAY_LEN) / DAY_LEN; }
export function dayLight(g) {
  // 1 = full day, 0 = deep night; smooth dusk/dawn ramps.
  const f = dayFrac(g);
  if (f < DAY_PART - 0.08) return 1;
  if (f < DAY_PART) return 1 - (f - (DAY_PART - 0.08)) / 0.08;
  if (f < DAY_PART + 0.08) return 0;
  if (f < 0.94) return 0;
  return (f - 0.94) / 0.06;
}

export function nearestFire(g, x, y, radius = 200) {
  let best = null, bd = Infinity;
  for (const s of g.structures) {
    if (s.kind !== 'campfire' && s.kind !== 'signal') continue;
    const d = dist(x, y, s.x, s.y);
    if (d < bd) { bd = d; best = s; }
  }
  return best && bd <= radius ? { s: best, d: bd } : null;
}

export function nearShelter(g, x, y) {
  return g.structures.some((s) => s.kind === 'shelter' && dist(x, y, s.x, s.y) <= 130);
}

export function toast(g, text) {
  g.toasts.push({ text, life: 3.2 });
  if (g.toasts.length > 3) g.toasts.shift();
}

export function addFloat(g, x, y, text) {
  g.floats.push({ x, y, text, life: 1.1 });
}

export function tryGather(g) {
  if (g.gather) return;
  const p = g.player;
  let best = null, bd = Infinity;
  for (const r of g.resources) {
    if (r.left <= 0 || r.kind === 'tuft') continue;
    const d = dist(p.x, p.y, r.x, r.y);
    if (d < bd && d <= PLAYER.gatherRange + 26) { bd = d; best = r; }
  }
  if (best) g.gather = { res: best, t: 0 };
}

export function tryAttack(g) {
  const p = g.player;
  if (p.attackT > 0) return;
  p.attackT = PLAYER.attackCooldown;
  p.swingT = 0.22;
  const range = g.hasSpear ? PLAYER.attackRangeSpear : PLAYER.attackRangeFist;
  const dmg = g.hasSpear ? THREAT.spearDamage : THREAT.fistDamage;
  for (const w of g.wolves) {
    if (w.hp <= 0) continue;
    const d = dist(p.x, p.y, w.x, w.y);
    if (d > range + THREAT.radius) continue;
    const ang = Math.atan2(w.y - p.y, w.x - p.x);
    let diff = Math.abs(ang - p.face);
    if (diff > Math.PI) diff = 2 * Math.PI - diff;
    if (diff > 1.15) continue;
    w.hp -= dmg;
    w.x += Math.cos(ang) * 26; w.y += Math.sin(ang) * 26;
    addFloat(g, w.x, w.y - 20, `-${dmg}`);
    if (w.hp <= 0) {
      g.stats.wolvesSlain++;
      addFloat(g, w.x, w.y - 34, 'Wolf driven off!');
      burst(g, w.x, w.y, 'ash', 10);
    }
  }
}

export function tryCraft(g, id) {
  const cost = COSTS[id];
  if (!cost) return false;
  for (const k of Object.keys(cost)) if (g.inv[k] < cost[k]) {
    toast(g, `Need ${cost.wood ?? ''} ${k === 'wood' ? 'wood' : ''}${k === 'stone' ? 'stone' : ''} — not enough ${k}`);
    return false;
  }
  if (id === 'spear' && g.hasSpear) { toast(g, 'You already carry a spear'); return false; }
  for (const k of Object.keys(cost)) g.inv[k] -= cost[k];
  const p = g.player;
  if (id === 'spear') {
    g.hasSpear = true;
    toast(g, 'Spear crafted — press SPACE to strike');
  } else {
    const kind = id === 'signal' ? 'signal' : id;
    g.structures.push({ kind, x: p.x + Math.cos(p.face) * 44, y: p.y + Math.sin(p.face) * 44, lit: true });
    if (id === 'campfire') toast(g, 'Campfire lit — warmth and safety');
    if (id === 'shelter') toast(g, 'Lean-to raised — rest here to heal');
    if (id === 'signal') {
      toast(g, 'SIGNAL FIRE LIT — rescue is coming!');
      g.phase = 'win';
      g.winT = 0;
    }
  }
  g.stats.crafted++;
  burst(g, p.x, p.y, 'ember', 14);
  return true;
}

export function eatBerry(g) {
  if (g.inv.berry <= 0) { toast(g, 'No berries — gather from bushes'); return false; }
  g.inv.berry--;
  g.player.hunger = clamp(g.player.hunger + STATS.berryHunger, 0, 100);
  addFloat(g, g.player.x, g.player.y - 26, '+food');
  return true;
}

export function drinkWater(g) {
  if (g.inv.water <= 0) { toast(g, 'No water — gather at a spring'); return false; }
  g.inv.water--;
  g.player.thirst = clamp(g.player.thirst + STATS.waterThirst, 0, 100);
  addFloat(g, g.player.x, g.player.y - 26, '+water');
  return true;
}

export function burst(g, x, y, kind, n) {
  for (let i = 0; i < n; i++) {
    const a = g.rng.next() * Math.PI * 2;
    const sp = g.rng.range(20, 90);
    g.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 30, life: g.rng.range(0.4, 0.9), maxLife: 0.9, kind, size: g.rng.range(2, 4) });
  }
}

function spawnWolves(g) {
  const n = Math.min(1 + Math.floor(g.day / 2), 5);
  for (let i = 0; i < n; i++) {
    const a = g.rng.next() * Math.PI * 2;
    const r = g.rng.range(420, 560);
    g.wolves.push({
      x: clamp(g.player.x + Math.cos(a) * r, 60, WORLD.width - 60),
      y: clamp(g.player.y + Math.sin(a) * r, 60, WORLD.height - 60),
      hp: THREAT.hp, biteT: 0, state: 'hunt',
    });
  }
  toast(g, `${n} ${n > 1 ? THREAT.plural : THREAT.name} stalk the dark — stay near fire!`);
}

export function step(g, dt, input) {
  // input: {ax, ay, gatherPressed, attackPressed, craftId|null, eatPressed, drinkPressed, aimAngle|null}
  if (g.phase !== 'playing') return;
  const p = g.player;
  g.time += dt;
  const prevDay = g.day;
  g.day = Math.floor(g.time / DAY_LEN) + 1;
  if (g.day !== prevDay) {
    g.stats.daysLived = g.day - 1;
    g.nightSpawned = false;
    toast(g, `Day ${g.day} — the isle wakes`);
  }
  const night = isNight(g);
  if (night && !g.nightSpawned) { g.nightSpawned = true; spawnWolves(g); }
  if (!night) {
    // Wolves flee at dawn.
    for (const w of g.wolves) w.state = 'flee';
  }

  // --- movement ---
  const ax = input.ax || 0, ay = input.ay || 0;
  p.moving = ax !== 0 || ay !== 0;
  if (p.moving) {
    p.x = clamp(p.x + ax * PLAYER.speed * dt, 24, WORLD.width - 24);
    p.y = clamp(p.y + ay * PLAYER.speed * dt, 24, WORLD.height - 24);
    p.face = Math.atan2(ay, ax);
    if (input.aimAngle !== null && input.aimAngle !== undefined) p.face = input.aimAngle;
  }
  if (input.aimAngle !== null && input.aimAngle !== undefined) p.face = input.aimAngle;
  p.attackT = Math.max(0, p.attackT - dt);
  p.swingT = Math.max(0, p.swingT - dt);
  p.hurtT = Math.max(0, p.hurtT - dt);

  // --- gathering ---
  if (input.gatherPressed) tryGather(g);
  if (g.gather) {
    const r = g.gather.res;
    const d = dist(p.x, p.y, r.x, r.y);
    if (r.left <= 0 || d > PLAYER.gatherRange + 40) { g.gather = null; }
    else {
      g.gather.t += dt;
      if (g.rng.next() < dt * 6) burst(g, r.x, r.y - 10, 'leaf', 1);
      if (g.gather.t >= PLAYER.gatherTime) {
        g.gather = null;
        r.left--;
        const gain = { tree: 'wood', rock: 'stone', bush: 'berry', spring: 'water' }[r.kind];
        g.inv[gain]++;
        g.stats.gathered++;
        addFloat(g, r.x, r.y - 24, `+1 ${gain}`);
        burst(g, r.x, r.y, 'leaf', 6);
      }
    }
  }

  // --- combat / craft / consume ---
  if (input.attackPressed) tryAttack(g);
  if (input.craftId) tryCraft(g, input.craftId);
  if (input.eatPressed) eatBerry(g);
  if (input.drinkPressed) drinkWater(g);

  // --- survival drains ---
  const sheltered = nearShelter(g, p.x, p.y);
  const fire = nearestFire(g, p.x, p.y);
  p.hunger = clamp(p.hunger - STATS.hungerDrain * dt * (sheltered ? 0.5 : 1), 0, 100);
  p.thirst = clamp(p.thirst - STATS.thirstDrain * dt, 0, 100);
  if (night) {
    p.warmth = clamp(p.warmth - (fire ? 0 : STATS.nightWarmthDrain) * dt + (fire ? STATS.fireWarmthRegen * dt : 0), 0, 100);
  } else {
    p.warmth = clamp(p.warmth + 14 * dt, 0, 100);
  }
  if (p.hunger <= 0) p.health -= STATS.starveDps * dt;
  if (p.thirst <= 0) p.health -= STATS.dehydrateDps * dt;
  if (p.warmth <= 0) p.health -= STATS.freezeDps * dt;
  if (sheltered && p.health > 0) p.health = clamp(p.health + STATS.shelterHeal * dt, 0, 100);
  p.health = clamp(p.health, 0, 100);

  // --- wolves ---
  for (const w of g.wolves) {
    if (w.hp <= 0) continue;
    w.biteT = Math.max(0, w.biteT - dt);
    const d = dist(p.x, p.y, w.x, w.y);
    if (w.state === 'flee') {
      const a = Math.atan2(w.y - p.y, w.x - p.x);
      w.x = clamp(w.x + Math.cos(a) * THREAT.speed * 1.25 * dt, 24, WORLD.width - 24);
      w.y = clamp(w.y + Math.sin(a) * THREAT.speed * 1.25 * dt, 24, WORLD.height - 24);
      continue;
    }
    const fireNear = fire && d < THREAT.fireRepelRadius + 60;
    if (fire && dist(w.x, w.y, fire.s.x, fire.s.y) < THREAT.fireRepelRadius) {
      // Circle the fire's edge, unwilling to come closer.
      const a = Math.atan2(w.y - fire.s.y, w.x - fire.s.x);
      const tx = fire.s.x + Math.cos(a + 0.9 * dt) * (THREAT.fireRepelRadius + 6);
      const ty = fire.s.y + Math.sin(a + 0.9 * dt) * (THREAT.fireRepelRadius + 6);
      w.x += (tx - w.x) * Math.min(1, 3 * dt);
      w.y += (ty - w.y) * Math.min(1, 3 * dt);
      continue;
    }
    if (d > 26) {
      const a = Math.atan2(p.y - w.y, p.x - w.x);
      w.x += Math.cos(a) * THREAT.speed * dt;
      w.y += Math.sin(a) * THREAT.speed * dt;
    } else if (w.biteT <= 0 && p.hurtT <= 0) {
      w.biteT = THREAT.biteCooldown;
      p.health = clamp(p.health - THREAT.damage, 0, 100);
      p.hurtT = 0.7;
      addFloat(g, p.x, p.y - 30, `-${THREAT.damage}`);
      burst(g, p.x, p.y, 'ash', 8);
    }
    void fireNear;
  }
  g.wolves = g.wolves.filter((w) => w.hp > 0 && !(w.state === 'flee' && dist(p.x, p.y, w.x, w.y) > 700));

  // --- ambience particles (ash drift) ---
  if (g.rng.next() < dt * 14) {
    g.particles.push({
      x: p.x + g.rng.range(-640, 640), y: p.y + g.rng.range(-360, 360),
      vx: g.rng.range(-14, -4), vy: g.rng.range(6, 20),
      life: g.rng.range(2, 4), maxLife: 4, kind: 'ash', size: g.rng.range(1.5, 3),
    });
  }
  // fire embers
  for (const s of g.structures) {
    if ((s.kind === 'campfire' || s.kind === 'signal') && g.rng.next() < dt * 22) {
      g.particles.push({ x: s.x + g.rng.range(-8, 8), y: s.y - 6, vx: g.rng.range(-6, 6), vy: g.rng.range(-46, -22), life: g.rng.range(0.5, 1.1), maxLife: 1.1, kind: 'ember', size: g.rng.range(1.5, 3) });
    }
  }
  for (const pt of g.particles) { pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.life -= dt; }
  g.particles = g.particles.filter((pt) => pt.life > 0);
  for (const f of g.floats) { f.y -= 26 * dt; f.life -= dt; }
  g.floats = g.floats.filter((f) => f.life > 0);
  for (const t of g.toasts) t.life -= dt;
  g.toasts = g.toasts.filter((t) => t.life > 0);

  // --- lose ---
  if (p.health <= 0) {
    g.phase = 'over';
    g.overReason = `${GAME.heroName} fell on day ${g.day} — ${g.stats.daysLived} day${g.stats.daysLived === 1 ? '' : 's'} survived, ${g.stats.wolvesSlain} ${THREAT.plural.toLowerCase()} driven off.`;
  }
}

export function startGame(g) {
  g.phase = 'playing';
  toast(g, 'Day 1 — gather wood and stone, build a campfire before dark');
}
