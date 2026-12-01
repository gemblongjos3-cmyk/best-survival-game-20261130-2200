// Canvas 2D renderer: world, entities, day/night light, HUD, screens.
// Pure drawing from the sim state; no game logic here.
import { COSTS, CRAFT, FIELD, GAME, PALETTE, PLAYER, STATS, THREAT, WORLD } from './config.js';
import { clamp, dayFrac, dayLight, isNight, nearestFire } from './world.js';

export function makeRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const W = FIELD.width, H = FIELD.height;

  function cam(g) {
    const p = g.player;
    return {
      x: clamp(p.x - W / 2, 0, WORLD.width - W),
      y: clamp(p.y - H / 2, 0, WORLD.height - H),
    };
  }

  function drawWorld(g, c) {
    const light = dayLight(g);
    // Ground.
    ctx.fillStyle = PALETTE.ground;
    ctx.fillRect(0, 0, W, H);
    // Ground patches (deterministic from world coords).
    for (let i = 0; i < 420; i++) {
      const x = ((i * 7919) % WORLD.width) - c.x;
      const y = ((i * 104729) % WORLD.height) - c.y;
      if (x < -40 || x > W + 40 || y < -40 || y > H + 40) continue;
      ctx.fillStyle = i % 3 === 0 ? PALETTE.groundLight : PALETTE.groundDark;
      ctx.globalAlpha = 0.65;
      ctx.beginPath(); ctx.ellipse(x, y, 30 + (i % 5) * 9, 17 + (i % 3) * 7, 0, 0, Math.PI * 2); ctx.fill();
      // Pebbles and sprouts.
      if (i % 4 === 0) {
        ctx.globalAlpha = 0.8;
        ctx.fillStyle = '#7d7d84';
        ctx.beginPath(); ctx.arc(x + 18, y + 8, 3, 0, Math.PI * 2); ctx.fill();
      }
      if (i % 5 === 0) {
        ctx.globalAlpha = 0.8;
        ctx.strokeStyle = PALETTE.grassTuft; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(x - 20, y - 6); ctx.lineTo(x - 22, y - 16); ctx.moveTo(x - 14, y - 4); ctx.lineTo(x - 13, y - 15); ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
    // World border: scorched shore.
    ctx.strokeStyle = PALETTE.sand; ctx.lineWidth = 10;
    ctx.strokeRect(-c.x + 8, -c.y + 8, WORLD.width - 16, WORLD.height - 16);

    for (const r of g.resources) {
      const x = r.x - c.x, y = r.y - c.y;
      if (x < -80 || x > W + 80 || y < -80 || y > H + 80) continue;
      if (r.kind === 'tuft') {
        ctx.strokeStyle = PALETTE.grassTuft; ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x - 5, y); ctx.lineTo(x - 7, y - 10);
        ctx.moveTo(x, y); ctx.lineTo(x, y - 12);
        ctx.moveTo(x + 5, y); ctx.lineTo(x + 7, y - 10);
        ctx.stroke();
        continue;
      }
      if (r.left <= 0) {
        if (r.kind === 'tree') { ctx.fillStyle = PALETTE.treeDead; ctx.fillRect(x - 4, y - 8, 8, 12); }
        continue;
      }
      if (r.kind === 'tree') {
        ctx.fillStyle = PALETTE.treeTrunk; ctx.fillRect(x - 4, y - 4, 8, 18);
        ctx.fillStyle = PALETTE.treeCanopy;
        ctx.beginPath(); ctx.arc(x, y - 14, 20, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = PALETTE.treeCanopy2;
        ctx.beginPath(); ctx.arc(x - 8, y - 20, 12, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(x + 9, y - 22, 10, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = PALETTE.treeDead;
        ctx.beginPath(); ctx.arc(x + 4, y - 26, 4, 0, Math.PI * 2); ctx.fill();
      } else if (r.kind === 'rock') {
        ctx.fillStyle = PALETTE.rockDark;
        ctx.beginPath(); ctx.ellipse(x, y + 3, 24, 15, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = PALETTE.rock;
        ctx.beginPath(); ctx.ellipse(x - 3, y, 19, 12, -0.2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#a9a9b0';
        ctx.beginPath(); ctx.arc(x - 7, y - 4, 4, 0, Math.PI * 2); ctx.fill();
      } else if (r.kind === 'bush') {
        ctx.fillStyle = PALETTE.bush;
        ctx.beginPath(); ctx.arc(x, y, 17, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(x - 12, y + 4, 11, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(x + 12, y + 4, 11, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = PALETTE.berry;
        for (let i = 0; i < Math.min(r.left, 3); i++) {
          ctx.beginPath(); ctx.arc(x - 10 + i * 10, y - 6 + (i % 2) * 8, 3.2, 0, Math.PI * 2); ctx.fill();
        }
      } else if (r.kind === 'spring') {
        ctx.fillStyle = PALETTE.waterDark;
        ctx.beginPath(); ctx.ellipse(x, y, 52, 32, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = PALETTE.water;
        ctx.beginPath(); ctx.ellipse(x - 4, y - 3, 44, 25, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(x, y, 30, 16, 0, 0.4, 2.2); ctx.stroke();
      }
    }

    // Structures.
    for (const s of g.structures) {
      const x = s.x - c.x, y = s.y - c.y;
      if (s.kind === 'campfire' || s.kind === 'signal') {
        const big = s.kind === 'signal';
        ctx.fillStyle = '#6e6e75';
        ctx.beginPath(); ctx.ellipse(x, y + 8, big ? 34 : 24, 10, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#4a4038'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(x - 14, y + 6); ctx.lineTo(x + 14, y - 2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x + 14, y + 6); ctx.lineTo(x - 14, y - 2); ctx.stroke();
        const flick = Math.sin(g.time * 9 + s.x) * 3;
        ctx.fillStyle = PALETTE.fire;
        ctx.beginPath(); ctx.moveTo(x - 10, y + 2); ctx.quadraticCurveTo(x - 12, y - (big ? 34 : 22) - flick, x, y - (big ? 40 : 28) - flick); ctx.quadraticCurveTo(x + 12, y - (big ? 34 : 22) - flick, x + 10, y + 2); ctx.fill();
        ctx.fillStyle = PALETTE.fireHot;
        ctx.beginPath(); ctx.moveTo(x - 5, y + 2); ctx.quadraticCurveTo(x - 6, y - (big ? 22 : 13), x, y - (big ? 26 : 16)); ctx.quadraticCurveTo(x + 6, y - (big ? 22 : 13), x + 5, y + 2); ctx.fill();
      } else if (s.kind === 'shelter') {
        ctx.fillStyle = '#8a6b45';
        ctx.beginPath(); ctx.moveTo(x - 30, y + 12); ctx.lineTo(x, y - 26); ctx.lineTo(x + 30, y + 12); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#6b4f33';
        ctx.beginPath(); ctx.moveTo(x - 10, y + 12); ctx.lineTo(x, y - 10); ctx.lineTo(x + 10, y + 12); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#4a4038'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(x - 30, y + 12); ctx.lineTo(x, y - 26); ctx.lineTo(x + 30, y + 12); ctx.stroke();
      }
    }

    // Gathering progress ring.
    if (g.gather) {
      const r = g.gather.res;
      const x = r.x - c.x, y = r.y - c.y - 34;
      ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(x, y, 12, -Math.PI / 2, -Math.PI / 2 + (g.gather.t / PLAYER.gatherTime) * Math.PI * 2); ctx.stroke();
    }

    // Wolves.
    for (const w of g.wolves) {
      const x = w.x - c.x, y = w.y - c.y;
      const dir = Math.atan2(g.player.y - w.y, g.player.x - w.x);
      ctx.fillStyle = '#7d818c';
      ctx.beginPath(); ctx.ellipse(x, y, 23, 14, dir, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(x + Math.cos(dir) * 20, y + Math.sin(dir) * 20, 10, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(x + Math.cos(dir) * 18 - 5, y + Math.sin(dir) * 18 - 6); ctx.lineTo(x + Math.cos(dir) * 27, y + Math.sin(dir) * 27 - 8); ctx.lineTo(x + Math.cos(dir) * 22, y + Math.sin(dir) * 22 + 2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(x + Math.cos(dir) * 18 + 5, y + Math.sin(dir) * 18 + 6); ctx.lineTo(x + Math.cos(dir) * 27, y + Math.sin(dir) * 27 + 8); ctx.lineTo(x + Math.cos(dir) * 22, y + Math.sin(dir) * 22 - 2); ctx.fill();
      ctx.fillStyle = THREAT.eye;
      ctx.beginPath(); ctx.arc(x + Math.cos(dir) * 22 - 3, y + Math.sin(dir) * 22 - 3, 2.6, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(x + Math.cos(dir) * 22 + 3, y + Math.sin(dir) * 22 + 3, 2.6, 0, Math.PI * 2); ctx.fill();
      if (w.hp < THREAT.hp) {
        ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(x - 14, y - 26, 28, 4);
        ctx.fillStyle = '#d94f4f'; ctx.fillRect(x - 14, y - 26, 28 * (w.hp / THREAT.hp), 4);
      }
    }

    // Player.
    const p = g.player;
    const px = p.x - c.x, py = p.y - c.y;
    ctx.save();
    if (p.hurtT > 0 && Math.floor(g.time * 12) % 2 === 0) ctx.globalAlpha = 0.45;
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath(); ctx.ellipse(px, py + 14, 14, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = PALETTE.playerCloth;
    ctx.beginPath(); ctx.arc(px, py, PLAYER.radius, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = PALETTE.player;
    ctx.beginPath(); ctx.arc(px, py - 2, 11, 0, Math.PI * 2); ctx.fill();
    // Face direction + spear.
    const fx = Math.cos(p.face), fy = Math.sin(p.face);
    ctx.fillStyle = '#2b2118';
    ctx.beginPath(); ctx.arc(px + fx * 7 - fy * 4, py + fy * 7 + fx * 4 - 2, 2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(px + fx * 7 + fy * 4, py + fy * 7 - fx * 4 - 2, 2, 0, Math.PI * 2); ctx.fill();
    if (g.hasSpear) {
      const reach = p.swingT > 0 ? 34 + Math.sin((0.22 - p.swingT) / 0.22 * Math.PI) * 14 : 30;
      ctx.strokeStyle = '#8a6b45'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(px + fx * 10, py + fy * 10 - 2); ctx.lineTo(px + fx * reach, py + fy * reach - 2); ctx.stroke();
      ctx.fillStyle = '#cfd3d8';
      ctx.beginPath(); ctx.moveTo(px + fx * (reach + 10), py + fy * (reach + 10) - 2); ctx.lineTo(px + fx * reach - fy * 4, py + fy * reach + fx * 4 - 2); ctx.lineTo(px + fx * reach + fy * 4, py + fy * reach - fx * 4 - 2); ctx.closePath(); ctx.fill();
    }
    ctx.restore();

    // Particles.
    for (const pt of g.particles) {
      const a = clamp(pt.life / pt.maxLife, 0, 1);
      ctx.globalAlpha = a * (pt.kind === 'ash' ? 0.55 : 0.9);
      ctx.fillStyle = pt.kind === 'ember' ? PALETTE.ember : pt.kind === 'leaf' ? '#7fae5a' : PALETTE.ash;
      ctx.beginPath(); ctx.arc(pt.x - c.x, pt.y - c.y, pt.size, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Floating texts.
    ctx.font = 'bold 15px ' + 'system-ui, sans-serif';
    ctx.textAlign = 'center';
    for (const f of g.floats) {
      ctx.globalAlpha = clamp(f.life, 0, 1);
      ctx.fillStyle = '#fff3c4';
      ctx.fillText(f.text, f.x - c.x, f.y - c.y);
    }
    ctx.globalAlpha = 1;

    // Night darkness + fire glow.
    if (light < 1) {
      ctx.fillStyle = PALETTE.nightTint.replace('0.62', String((1 - light) * 0.62));
      ctx.fillRect(0, 0, W, H);
      for (const s of g.structures) {
        if (s.kind !== 'campfire' && s.kind !== 'signal') continue;
        const x = s.x - c.x, y = s.y - c.y;
        const r = s.kind === 'signal' ? 320 : 210;
        const grad = ctx.createRadialGradient(x, y, 10, x, y, r);
        grad.addColorStop(0, 'rgba(255, 170, 60, 0.34)');
        grad.addColorStop(1, 'rgba(255, 170, 60, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      }
      // Player lantern glow so the hero never vanishes.
      const grad = ctx.createRadialGradient(px, py, 8, px, py, 120);
      grad.addColorStop(0, 'rgba(255, 210, 110, 0.20)');
      grad.addColorStop(1, 'rgba(255, 210, 110, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(px, py, 120, 0, Math.PI * 2); ctx.fill();
    }
  }

  function bar(x, y, w, h, frac, color, label) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = color;
    ctx.fillRect(x + 1, y + 1, (w - 2) * clamp(frac, 0, 1), h - 2);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(label, x + 6, y + h - 4);
  }

  function drawHUD(g) {
    const p = g.player;
    ctx.fillStyle = PALETTE.hudPanel;
    ctx.fillRect(12, 12, 268, 96);
    bar(22, 22, 248, 16, p.health / 100, PALETTE.barHealth, `HEALTH ${Math.ceil(p.health)}`);
    bar(22, 42, 248, 16, p.hunger / 100, PALETTE.barHunger, `HUNGER ${Math.ceil(p.hunger)}`);
    bar(22, 62, 248, 16, p.thirst / 100, PALETTE.barThirst, `THIRST ${Math.ceil(p.thirst)}`);
    bar(22, 82, 248, 16, p.warmth / 100, PALETTE.barWarmth, `WARMTH ${Math.ceil(p.warmth)}`);

    // Day dial, top centre.
    const f = dayFrac(g);
    ctx.fillStyle = PALETTE.hudPanel;
    ctx.fillRect(W / 2 - 130, 12, 260, 34);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`DAY ${g.day}  •  ${isNight(g) ? 'NIGHT — wolves hunt' : 'DAYLIGHT'}`, W / 2, 35);
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fillRect(W / 2 - 120, 40, 240, 4);
    ctx.fillStyle = isNight(g) ? '#9db8e8' : '#ffd23e';
    ctx.fillRect(W / 2 - 120, 40, 240 * f, 4);

    // Inventory, top right.
    ctx.fillStyle = PALETTE.hudPanel;
    ctx.fillRect(W - 330, 12, 318, 96);
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.hudText;
    const inv = g.inv;
    ctx.fillText(`Wood ${inv.wood}`, W - 318, 34);
    ctx.fillText(`Stone ${inv.stone}`, W - 318, 56);
    ctx.fillText(`Berries ${inv.berry}  [Q eat]`, W - 318, 78);
    ctx.fillText(`Water ${inv.water}  [R drink]`, W - 168, 34);
    ctx.fillText(g.hasSpear ? 'Spear ready' : 'No spear yet', W - 168, 56);
    ctx.fillStyle = PALETTE.hudMuted;
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText(`Wolves driven off: ${g.stats.wolvesSlain}`, W - 168, 78);

    // Craft bar, bottom.
    ctx.fillStyle = PALETTE.hudPanel;
    ctx.fillRect(12, H - 56, W - 24, 44);
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'left';
    let cx = 26;
    for (const c of CRAFT) {
      const cost = COSTS[c.id];
      const afford = Object.keys(cost).every((k) => g.inv[k] >= cost[k]);
      const owned = c.id === 'spear' && g.hasSpear;
      ctx.fillStyle = owned ? '#7fae5a' : afford ? PALETTE.hudText : '#6f6a58';
      ctx.fillText(`[${c.key}] ${c.name} ${cost.wood} wood ${cost.stone} stone${owned ? ' ✓' : ''}`, cx, H - 28);
      cx += 300;
    }
    ctx.fillStyle = PALETTE.hudMuted;
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText('WASD move • E gather • SPACE / click attack • P pause • M mute', 26, H - 14);

    // Objective line.
    const obj = g.phase === 'playing'
      ? (g.day === 1 && g.structures.length === 0 ? 'Objective: gather wood + stone, build a campfire before dark'
        : !g.hasSpear ? 'Objective: craft a spear — the wolves come at night'
        : 'Objective: build the SIGNAL FIRE (10 wood, 5 stone) to call rescue')
      : '';
    if (obj) {
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      const wdt = ctx.measureText(obj).width + 24;
      ctx.fillRect(W / 2 - wdt / 2, 84, wdt, 24);
      ctx.fillStyle = '#ffe9a8';
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(obj, W / 2, 101);
    }

    // Toasts.
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    g.toasts.forEach((t, i) => {
      ctx.globalAlpha = clamp(t.life, 0, 1);
      ctx.fillStyle = '#fff3c4';
      ctx.fillText(t.text, W / 2, 138 + i * 22);
    });
    ctx.globalAlpha = 1;
  }

  function drawTitle(g) {
    ctx.fillStyle = '#1c130c';
    ctx.fillRect(0, 0, W, H);
    // Ember sky gradient.
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, '#2b1a12'); grad.addColorStop(0.55, '#59331d'); grad.addColorStop(1, '#1c130c');
    ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
    // Rising embers.
    for (let i = 0; i < 40; i++) {
      const x = (i * 331) % W, y = (H - ((g.time * 24 + i * 97) % H));
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = i % 3 ? PALETTE.ember : PALETTE.fireHot;
      ctx.beginPath(); ctx.arc(x, y, 2 + (i % 3), 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.title;
    ctx.font = 'bold 84px system-ui, sans-serif';
    ctx.fillText(GAME.title, W / 2, 210);
    ctx.fillStyle = '#ffb347';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillText('SURVIVE THE ASHEN ISLE', W / 2, 258);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillText(GAME.subtitle, W / 2, 300);
    ctx.fillText(GAME.hero, W / 2, 330);
    ctx.fillStyle = '#e8d9b0';
    ctx.font = '17px system-ui, sans-serif';
    ctx.fillText('Gather wood, stone, berries and water. Craft a campfire, a lean-to and a spear.', W / 2, 392);
    ctx.fillText('At night the ash wolves hunt — fire keeps them back. Build the signal fire to be rescued.', W / 2, 420);
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText('WASD move  •  E gather  •  SPACE attack  •  1-4 craft  •  Q eat  •  R drink', W / 2, 486);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 26px system-ui, sans-serif';
    const blink = Math.floor(g.time * 2) % 2 === 0;
    if (blink) ctx.fillText('— PRESS ENTER TO BEGIN —', W / 2, 560);
    ctx.fillStyle = PALETTE.hudMuted;
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillText('A complete survival game — day & night, hunger, thirst, warmth, crafting, wolves, rescue.', W / 2, 640);
  }

  function drawEnd(g, win) {
    ctx.fillStyle = win ? 'rgba(20, 40, 16, 0.88)' : 'rgba(24, 10, 10, 0.88)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = win ? '#8fe388' : '#ff8a7a';
    ctx.font = 'bold 72px system-ui, sans-serif';
    ctx.fillText(win ? 'RESCUED!' : 'THE ISLE CLAIMS YOU', W / 2, 250);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = '22px system-ui, sans-serif';
    if (win) {
      ctx.fillText('The signal fire blazed through the ash — a rescue boat answers at dawn.', W / 2, 310);
      ctx.fillText(`${GAME.heroName} survived ${g.day} day${g.day === 1 ? '' : 's'} on ${GAME.title.charAt(0) + GAME.title.slice(1).toLowerCase()}.`, W / 2, 344);
    } else {
      ctx.fillText(g.overReason, W / 2, 310);
    }
    ctx.fillStyle = '#e8d9b0';
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillText(`Gathered ${g.stats.gathered} resources • Crafted ${g.stats.crafted} things • ${g.stats.wolvesSlain} ${THREAT.plural.toLowerCase()} driven off`, W / 2, 400);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 24px system-ui, sans-serif';
    const blink = Math.floor(g.time * 2) % 2 === 0;
    if (blink) ctx.fillText('— PRESS ENTER TO PLAY AGAIN —', W / 2, 500);
  }

  function drawPaused(g) {
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 56px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', W / 2, H / 2);
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText('Press P to resume', W / 2, H / 2 + 44);
  }

  return {
    render(g) {
      ctx.clearRect(0, 0, W, H);
      if (g.phase === 'title') { drawTitle(g); return; }
      const c = cam(g);
      drawWorld(g, c);
      drawHUD(g);
      if (g.phase === 'over') drawEnd(g, false);
      else if (g.phase === 'win') drawEnd(g, true);
      else if (g.phase === 'paused') drawPaused(g);
    },
  };
}
