// Main loop: fixed-step sim, input edges, screens, status line, shot mode.
import { FIELD, STEP } from './config.js';
import { createInput } from './input.js';
import { newGame, startGame, step } from './world.js';
import { makeRenderer } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
canvas.width = FIELD.width;
canvas.height = FIELD.height;

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') ?? '1') || 1;

let game = shot ? stageShot(shot, seed) : newGame(seed);
const input = createInput(canvas);
const renderer = makeRenderer(canvas);
const audio = createAudio();
let muted = false;
let acc = 0, last = performance.now();
let frames = 0;

function setStatus() {
  const p = game.player;
  statusEl.textContent = game.phase === 'title'
    ? 'Emberfall Isle — press Enter to begin'
    : `Day ${game.day}, health ${Math.ceil(p.health)}, hunger ${Math.ceil(p.hunger)}, thirst ${Math.ceil(p.thirst)}, wood ${game.inv.wood}, stone ${game.inv.stone}`;
}

function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (game.phase === 'playing' || game.phase === 'title' || game.phase === 'win' || game.phase === 'over') game.time += dt;
  if (shot) {
    // Shot scenes are staged; advance ambience only (no input, no drains).
    game.time += dt * 0.2;
    if (game.phase === 'playing') {
      for (const pt of game.particles) { pt.life -= dt; }
    }
    renderer.render(game);
    frames++;
    if (frames >= 3) window.__shotReady = true;
    requestAnimationFrame(frame);
    return;
  }

  // --- input edges ---
  const m = input.mouse();
  let aimAngle = null;
  if (m.clicked) {
    const rect = canvas.getBoundingClientRect();
    const sx = FIELD.width / rect.width, sy = FIELD.height / rect.height;
    const wx = (m.x * sx - FIELD.width / 2) + game.player.x;
    const wy = (m.y * sy - FIELD.height / 2) + game.player.y;
    aimAngle = Math.atan2(wy - game.player.y, wx - game.player.x);
  }
  const craftId = input.wasPressed('Digit1') ? 'campfire'
    : input.wasPressed('Digit2') ? 'shelter'
    : input.wasPressed('Digit3') ? 'spear'
    : input.wasPressed('Digit4') ? 'signal' : null;

  if (input.wasPressed('Enter')) {
    audio.unlock();
    if (game.phase === 'title') { startGame(game); audio.click(); }
    else if (game.phase === 'over' || game.phase === 'win') { game = newGame(seed); startGame(game); }
  }
  if (input.wasPressed('KeyP') && (game.phase === 'playing' || game.phase === 'paused')) {
    game.phase = game.phase === 'playing' ? 'paused' : 'playing';
  }
  if (input.wasPressed('KeyM')) muted = audio.toggleMute();

  if (game.phase === 'playing') {
    const a = input.axis();
    acc += dt;
    let n = 0;
    while (acc >= STEP && n < 5) {
      step(game, STEP, {
        ax: a.x, ay: a.y,
        gatherPressed: input.wasPressed('KeyE'),
        attackPressed: input.wasPressed('Space') || m.clicked,
        craftId: n === 0 ? craftId : null,
        eatPressed: input.wasPressed('KeyQ'),
        drinkPressed: input.wasPressed('KeyR'),
        aimAngle,
      });
      acc -= STEP; n++;
    }
    if (n === 5) acc = 0;
    // Sounds on state changes (cheap heuristics).
    if (game.gather && game.gather.t > 0 && Math.floor(game.time * 10) !== Math.floor((game.time - dt) * 10)) audio.chop();
  }

  renderer.render(game);
  setStatus();
  input.endFrame();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
