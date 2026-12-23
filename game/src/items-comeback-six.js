// Six comeback items with readable icons. What you draw depends on your race
// position: leaders get defence, the back of the pack gets the big weapons, so
// no race is decided by the first corner.

import { spinOutOnce } from './kart-physics-and-drift.js';

export const ITEMS = {
  chili:   { id: 'chili',   name: 'CHILI BOOST',  blurb: 'flame speed burst' },
  shield:  { id: 'shield',  name: 'SHELL SHIELD', blurb: 'blocks one hit' },
  coconut: { id: 'coconut', name: 'COCONUT',      blurb: 'drop it, they spin' },
  seeker:  { id: 'seeker',  name: 'SEEKER SHELL', blurb: 'hunts the kart ahead' },
  star:    { id: 'star',    name: 'TIKI STAR',    blurb: 'invincible + fast' },
  magnet:  { id: 'magnet',  name: 'COIN MAGNET',  blurb: 'vacuum coins, gain speed' },
};

export function comebackItemForPosition(position, roll) {
  const r = typeof roll === 'number' ? roll : Math.random();
  if (position <= 2) {
    if (r < 0.42) return 'shield';
    if (r < 0.72) return 'coconut';
    if (r < 0.9) return 'magnet';
    return 'chili';
  }
  if (position <= 5) {
    if (r < 0.26) return 'chili';
    if (r < 0.48) return 'seeker';
    if (r < 0.66) return 'shield';
    if (r < 0.84) return 'coconut';
    return 'magnet';
  }
  if (r < 0.3) return 'star';
  if (r < 0.58) return 'seeker';
  if (r < 0.82) return 'chili';
  return 'magnet';
}

export function useItem(kart, race, events) {
  if (!kart.item || kart.spinTime > 0) return false;
  const item = kart.item;
  kart.item = null;
  kart.itemCooldown = 0.5;
  kart.label = ITEMS[item].name + '!';
  kart.labelTime = 1.2;
  events.push({ type: 'sound', name: 'itemUse', kart });
  if (item === 'chili') {
    kart.boostTime = Math.max(kart.boostTime, 1.5);
    kart.boostPower = Math.max(kart.boostPower, 215);
  } else if (item === 'shield') {
    kart.shieldTime = 9;
  } else if (item === 'star') {
    kart.starTime = 5.5;
    kart.boostTime = Math.max(kart.boostTime, 5.5);
    kart.boostPower = Math.max(kart.boostPower, 105);
  } else if (item === 'coconut') {
    race.hazards.push({
      kind: 'coconut',
      x: kart.x - Math.cos(kart.heading) * 34,
      y: kart.y - Math.sin(kart.heading) * 34,
      owner: kart.index, armTime: 0.7, life: 26,
    });
  } else if (item === 'seeker') {
    race.projectiles.push({
      kind: 'seeker',
      x: kart.x + Math.cos(kart.heading) * 30,
      y: kart.y + Math.sin(kart.heading) * 30,
      heading: kart.heading, speed: 520, owner: kart.index, life: 7,
    });
  } else if (item === 'magnet') {
    kart.magnetTime = 5;
    kart.boostTime = Math.max(kart.boostTime, 0.9);
    kart.boostPower = Math.max(kart.boostPower, 120);
  }
  return true;
}

export function updateHazardsAndProjectiles(race, dt, events) {
  for (const hazard of race.hazards) {
    hazard.life -= dt;
    if (hazard.armTime > 0) hazard.armTime -= dt;
    if (hazard.armTime > 0) continue;
    for (const kart of race.karts) {
      if (kart.index === hazard.owner && hazard.life > 24.5) continue;
      if (Math.hypot(kart.x - hazard.x, kart.y - hazard.y) < 30) {
        if (spinOutOnce(kart, events, 'COCONUT HIT!')) hazard.life = 0;
        else if (kart.shieldTime <= 0 && kart.starTime > 0) hazard.life = 0;
        break;
      }
    }
  }
  race.hazards = race.hazards.filter((h) => h.life > 0);

  for (const shell of race.projectiles) {
    shell.life -= dt;
    let target = null;
    let bestScore = Infinity;
    for (const kart of race.karts) {
      if (kart.index === shell.owner || kart.finished) continue;
      const dx = kart.x - shell.x;
      const dy = kart.y - shell.y;
      const dist = Math.hypot(dx, dy);
      const ahead = Math.cos(shell.heading) * dx + Math.sin(shell.heading) * dy;
      const score = dist - ahead * 0.35;
      if (dist < 900 && score < bestScore) { bestScore = score; target = kart; }
    }
    if (target) {
      const want = Math.atan2(target.y - shell.y, target.x - shell.x);
      let turn = want - shell.heading;
      while (turn > Math.PI) turn -= Math.PI * 2;
      while (turn < -Math.PI) turn += Math.PI * 2;
      shell.heading += Math.max(-2.6 * dt, Math.min(2.6 * dt, turn));
      if (Math.hypot(target.x - shell.x, target.y - shell.y) < 34) {
        spinOutOnce(target, events, 'SEEKER HIT!');
        shell.life = 0;
      }
    }
    shell.x += Math.cos(shell.heading) * shell.speed * dt;
    shell.y += Math.sin(shell.heading) * shell.speed * dt;
  }
  race.projectiles = race.projectiles.filter((p) => p.life > 0);
}

// One icon painter shared by the HUD slot, floating labels and the menu, so an
// item reads the same everywhere it appears.
export function drawItemIcon(ctx, itemId, x, y, size) {
  ctx.save();
  ctx.translate(x, y);
  const s = size / 34;
  ctx.scale(s, s);
  ctx.lineWidth = 2.4;
  if (itemId === 'chili') {
    ctx.fillStyle = '#e63b2e';
    ctx.strokeStyle = '#7c1408';
    ctx.beginPath();
    ctx.moveTo(-4, -12);
    ctx.quadraticCurveTo(14, -4, 10, 10);
    ctx.quadraticCurveTo(6, 18, -8, 14);
    ctx.quadraticCurveTo(4, 6, -2, -4);
    ctx.quadraticCurveTo(-6, -8, -4, -12);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#21b573';
    ctx.beginPath();
    ctx.moveTo(-6, -12);
    ctx.quadraticCurveTo(0, -20, 8, -16);
    ctx.quadraticCurveTo(2, -12, -2, -9);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.arc(-9, 12, 5, 0, Math.PI * 2);
    ctx.fill();
  } else if (itemId === 'shield') {
    ctx.fillStyle = 'rgba(90,200,255,0.45)';
    ctx.strokeStyle = '#bdeaff';
    ctx.beginPath();
    ctx.arc(0, 0, 15, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#2e7de6';
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.lineTo(9, -5);
    ctx.lineTo(7, 7);
    ctx.lineTo(0, 12);
    ctx.lineTo(-7, 7);
    ctx.lineTo(-9, -5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-2, -7, 4, 13);
  } else if (itemId === 'coconut') {
    ctx.fillStyle = '#7a4a21';
    ctx.strokeStyle = '#4a2a0e';
    ctx.beginPath();
    ctx.arc(0, 2, 14, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#4a2a0e';
    for (const spot of [[-5, -3], [4, -5], [0, 4]]) {
      ctx.beginPath();
      ctx.arc(spot[0], spot[1], 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = '#21b573';
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(0, -11);
    ctx.quadraticCurveTo(8, -18, 14, -14);
    ctx.stroke();
  } else if (itemId === 'seeker') {
    ctx.fillStyle = '#21b573';
    ctx.strokeStyle = '#0d5c38';
    ctx.beginPath();
    ctx.arc(0, 0, 14, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#eafff3';
    ctx.beginPath();
    ctx.arc(0, 0, 8.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e63b2e';
    ctx.beginPath();
    ctx.arc(0, 0, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    for (const a of [0.5, 2.6, 4.7]) {
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 11, Math.sin(a) * 11, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (itemId === 'star') {
    ctx.fillStyle = '#ffd23f';
    ctx.strokeStyle = '#b8860b';
    ctx.beginPath();
    for (let i = 0; i < 10; i += 1) {
      const r = i % 2 === 0 ? 16 : 7.5;
      const a = -Math.PI / 2 + i * Math.PI / 5;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#7c5a00';
    ctx.beginPath();
    ctx.arc(-4, -1, 1.9, 0, Math.PI * 2);
    ctx.arc(4, -1, 1.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#7c5a00';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 2, 4.5, 0.25, Math.PI - 0.25);
    ctx.stroke();
  } else if (itemId === 'magnet') {
    ctx.strokeStyle = '#e63b2e';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.arc(0, -2, 10, Math.PI, 0);
    ctx.stroke();
    ctx.strokeStyle = '#f4f1e6';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(-10, -2); ctx.lineTo(-10, 8);
    ctx.moveTo(10, -2); ctx.lineTo(10, 8);
    ctx.stroke();
    ctx.fillStyle = '#ffd23f';
    ctx.strokeStyle = '#b8860b';
    ctx.lineWidth = 1.8;
    for (const coin of [[-11, 15], [0, 17], [11, 15]]) {
      ctx.beginPath();
      ctx.arc(coin[0], coin[1], 4.6, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
    }
  }
  ctx.restore();
}
