// World rendering: themed ground (beach lagoon, volcano lava lake, frozen
// snow lake), grandstands with a crowd at the start line, per-track weather
// particles (petals, embers, snowfall), kerbed asphalt, the dirt shortcut
// branch with its arrow signs, start gantry with checkered line, boost
// pads, item crates, coins, hazards, projectiles and big top-down karts
// with skid marks, drift sparks, boost flames, shield bubbles and stars.

import { TRACK_WIDTH, SHORTCUT_WIDTH, pointAtFraction, branchPointAt } from './cup-three-tracks.js';
import { driftSparkTier } from './kart-physics-and-drift.js';
import { drawItemIcon } from './items-comeback-six.js';

export function drawWorld(ctx, race, camera, time) {
  const { geo } = race;
  const def = geo.def;
  ctx.fillStyle = def.grass;
  ctx.fillRect(0, 0, 1280, 720);
  ctx.save();
  ctx.translate(640 - camera.x * camera.zoom, 360 - camera.y * camera.zoom);
  ctx.scale(camera.zoom, camera.zoom);
  drawGroundPattern(ctx, race, camera);
  drawGrandstands(ctx, race);
  drawDecorations(ctx, race, camera, false);
  drawShortcutBranch(ctx, race);
  drawMainRoad(ctx, race);
  drawStartLineAndGantry(ctx, race);
  drawBoostPads(ctx, race, time);
  drawCoins(ctx, race, time);
  drawItemCrates(ctx, race, time);
  drawShortcutSigns(ctx, race);
  drawHazardsAndProjectiles(ctx, race, time);
  const sorted = [...race.karts].sort((a, b) => a.y - b.y);
  for (const kart of sorted) drawKartInWorld(ctx, kart, time, race);
  drawDecorations(ctx, race, camera, true);
  drawWeather(ctx, race, camera, time);
  ctx.restore();
}

// Grandstands flanking the start line: tiered benches, a bouncing crowd of
// coloured dots, roof banner with the circuit name.
function drawGrandstands(ctx, race) {
  const geo = race.geo;
  for (const side of [-1, 1]) {
    const anchor = pointAtFraction(geo, 0.995, side * 215);
    ctx.save();
    ctx.translate(anchor.x, anchor.y);
    ctx.rotate(anchor.heading);
    // Keep the banner text readable whichever way the road runs here.
    if (Math.cos(anchor.heading) < 0) ctx.scale(-1, -1);
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    roundRect(ctx, -176, -52, 352, 112, 12);
    ctx.fill();
    ctx.fillStyle = '#8a5a33';
    roundRect(ctx, -170, -58, 340, 108, 10);
    ctx.fill();
    const crowdColors = ['#ffd23f', '#e63b2e', '#2e7de6', '#21b573', '#ff6fa5', '#ffffff', '#8b46c7'];
    for (let row = 0; row < 4; row += 1) {
      ctx.fillStyle = row % 2 === 0 ? '#a06a3b' : '#96622f';
      ctx.fillRect(-162, -34 + row * 22, 324, 18);
      for (let seat = 0; seat < 26; seat += 1) {
        const seed = Math.sin((row * 31 + seat * 17 + side * 7) * 12.9898) * 43758.5453;
        const pick = Math.floor((seed - Math.floor(seed)) * crowdColors.length);
        ctx.fillStyle = crowdColors[pick];
        ctx.beginPath();
        ctx.arc(-152 + seat * 12.2, -25 + row * 22, 3.7, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.fillStyle = '#12263a';
    roundRect(ctx, -170, -86, 340, 30, 8);
    ctx.fill();
    ctx.strokeStyle = '#ffd23f';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 19px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(geo.def.name.toUpperCase(), 0, -70);
    ctx.restore();
  }
}

// Weather that matches the circuit: snowfall, rising embers, drifting petals.
function drawWeather(ctx, race, camera, time) {
  const theme = race.geo.def.theme;
  const halfW = 680 / camera.zoom;
  const halfH = 400 / camera.zoom;
  for (let i = 0; i < 90; i += 1) {
    const seedA = Math.sin(i * 127.1) * 43758.5453;
    const seedB = Math.sin(i * 311.7) * 12543.1234;
    const fx = seedA - Math.floor(seedA);
    const fy = seedB - Math.floor(seedB);
    let x;
    let y;
    if (theme === 'volcano') {
      x = camera.x - halfW + ((fx + time * 0.008) % 1) * halfW * 2;
      y = camera.y + halfH - ((fy + time * 0.045) % 1) * halfH * 2;
      ctx.fillStyle = i % 3 === 0 ? '#ffd23f' : '#ff7a2e';
      ctx.beginPath();
      ctx.arc(x, y, 2.6 + (i % 3), 0, Math.PI * 2);
      ctx.fill();
    } else if (theme === 'snow') {
      x = camera.x - halfW + ((fx + Math.sin(time + i) * 0.01 + 1) % 1) * halfW * 2;
      y = camera.y - halfH + ((fy + time * 0.035) % 1) * halfH * 2;
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.beginPath();
      ctx.arc(x, y, 2.4 + (i % 4) * 0.9, 0, Math.PI * 2);
      ctx.fill();
    } else {
      x = camera.x - halfW + ((fx + time * 0.02) % 1) * halfW * 2;
      y = camera.y - halfH + ((fy + time * 0.016) % 1) * halfH * 2;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(time * 2 + i);
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,183,213,0.85)' : 'rgba(190,242,160,0.85)';
      ctx.beginPath();
      ctx.ellipse(0, 0, 5, 2.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
}

function visible(camera, x, y, pad) {
  const halfW = 640 / camera.zoom + (pad || 140);
  const halfH = 360 / camera.zoom + (pad || 140);
  return x > camera.x - halfW && x < camera.x + halfW && y > camera.y - halfH && y < camera.y + halfH;
}

function drawGroundPattern(ctx, race, camera) {
  const def = race.geo.def;
  const step = 150;
  const halfW = 700 / camera.zoom;
  const halfH = 420 / camera.zoom;
  const startX = Math.floor((camera.x - halfW) / step) * step;
  const startY = Math.floor((camera.y - halfH) / step) * step;
  ctx.fillStyle = def.grassDark;
  for (let x = startX; x < camera.x + halfW; x += step) {
    for (let y = startY; y < camera.y + halfH; y += step) {
      if (((x / step + y / step) % 2 + 2) % 2 === 0) ctx.fillRect(x, y, step, step);
    }
  }
  if (def.theme === 'beach') {
    ctx.fillStyle = def.water;
    ctx.beginPath();
    ctx.ellipse(1420, 950, 400, 235, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = def.sand;
    ctx.lineWidth = 34;
    ctx.stroke();
  } else if (def.theme === 'volcano') {
    ctx.fillStyle = def.water;
    ctx.beginPath();
    ctx.ellipse(1240, 880, 430, 260, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.ellipse(1180, 840, 200, 110, 0.4, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = def.water;
    ctx.beginPath();
    ctx.ellipse(1240, 860, 520, 300, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 16;
    ctx.stroke();
  }
}

function strokePath(ctx, points, width, style, close) {
  ctx.strokeStyle = style;
  ctx.lineWidth = width;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i += 1) ctx.lineTo(points[i].x, points[i].y);
  if (close) ctx.closePath();
  ctx.stroke();
}

function drawMainRoad(ctx, race) {
  const { geo } = race;
  const def = geo.def;
  strokePath(ctx, geo.samples, TRACK_WIDTH + 30, def.sand, true);
  // Red and white kerbs: short dashes along both edges.
  for (let i = 0; i < geo.samples.length; i += 4) {
    const p = geo.samples[i];
    ctx.fillStyle = (i / 4) % 2 === 0 ? '#e63b2e' : '#f4f1e6';
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(p.x + p.nx * side * (TRACK_WIDTH / 2 + 7), p.y + p.ny * side * (TRACK_WIDTH / 2 + 7));
      ctx.rotate(Math.atan2(p.ty, p.tx));
      ctx.fillRect(-13, -7, 26, 14);
      ctx.restore();
    }
  }
  strokePath(ctx, geo.samples, TRACK_WIDTH, def.road, true);
  strokePath(ctx, geo.samples, TRACK_WIDTH - 14, 'rgba(255,255,255,0.05)', true);
  // Dashed centre line.
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 5;
  ctx.setLineDash([26, 30]);
  ctx.beginPath();
  ctx.moveTo(geo.samples[0].x, geo.samples[0].y);
  for (const p of geo.samples) ctx.lineTo(p.x, p.y);
  ctx.closePath();
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawShortcutBranch(ctx, race) {
  const { geo } = race;
  strokePath(ctx, geo.branch, SHORTCUT_WIDTH + 22, '#8a6a42', false);
  strokePath(ctx, geo.branch, SHORTCUT_WIDTH, '#b08954', false);
  strokePath(ctx, geo.branch, SHORTCUT_WIDTH - 26, '#c09a63', false);
  ctx.fillStyle = 'rgba(90,64,32,0.5)';
  for (let i = 4; i < geo.branch.length - 4; i += 5) {
    const p = geo.branch[i];
    ctx.beginPath();
    ctx.arc(p.x + p.nx * 18, p.y + p.ny * 18, 5, 0, Math.PI * 2);
    ctx.arc(p.x - p.nx * 18, p.y - p.ny * 18, 5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawShortcutSigns(ctx, race) {
  const { geo } = race;
  const entry = branchPointAt(geo, 0.045, 0);
  const exit = branchPointAt(geo, 0.96, 0);
  // Sign hugs the branch verge so it never sits on top of the crate row.
  drawArrowSign(ctx, entry.x + entry.nx * 62, entry.y + entry.ny * 62, entry.heading, 'SHORTCUT');
  drawArrowSign(ctx, exit.x - exit.nx * 78, exit.y - exit.ny * 78, exit.heading, 'MERGE');
  // Painted chevrons on the branch mouth so the fork reads at speed.
  for (let i = 0; i < 3; i += 1) {
    const p = branchPointAt(geo, 0.03 + i * 0.035, 0);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.heading);
    ctx.fillStyle = 'rgba(255,210,63,0.9)';
    ctx.beginPath();
    ctx.moveTo(16, 0);
    ctx.lineTo(-8, -20);
    ctx.lineTo(-2, 0);
    ctx.lineTo(-8, 20);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

function drawArrowSign(ctx, x, y, heading, text) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(heading);
  ctx.fillStyle = '#5b3a1a';
  ctx.fillRect(-4, 8, 8, 30);
  ctx.fillStyle = '#ffd23f';
  ctx.strokeStyle = '#7c5a00';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-52, -20);
  ctx.lineTo(30, -20);
  ctx.lineTo(54, 0);
  ctx.lineTo(30, 20);
  ctx.lineTo(-52, 20);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#3b2d16';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, -4, 1);
  ctx.restore();
}

function drawStartLineAndGantry(ctx, race) {
  const { geo } = race;
  const line = pointAtFraction(geo, 0, 0);
  ctx.save();
  ctx.translate(line.x, line.y);
  ctx.rotate(line.heading);
  const rows = 3;
  const cols = 8;
  const cellW = 15;
  const cellH = TRACK_WIDTH / cols;
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#111111' : '#ffffff';
      ctx.fillRect(-rows * cellW / 2 + r * cellW, -TRACK_WIDTH / 2 + c * cellH, cellW, cellH);
    }
  }
  ctx.restore();
  // Gantry: two posts and a banner beam over the line.
  const left = pointAtFraction(geo, 0, -TRACK_WIDTH / 2 - 34);
  const right = pointAtFraction(geo, 0, TRACK_WIDTH / 2 + 34);
  ctx.strokeStyle = '#26303c';
  ctx.lineWidth = 15;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(left.x, left.y);
  ctx.lineTo(right.x, right.y);
  ctx.stroke();
  for (const post of [left, right]) {
    ctx.fillStyle = '#26303c';
    ctx.beginPath();
    ctx.arc(post.x, post.y, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath();
    ctx.arc(post.x, post.y, 8, 0, Math.PI * 2);
    ctx.fill();
  }
  const midX = (left.x + right.x) / 2;
  const midY = (left.y + right.y) / 2;
  ctx.save();
  ctx.translate(midX, midY);
  ctx.rotate(line.heading + Math.PI / 2);
  ctx.fillStyle = '#12263a';
  roundRect(ctx, -96, -17, 192, 34, 8);
  ctx.fill();
  ctx.strokeStyle = '#ffd23f';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('START / FINISH', 0, 1);
  ctx.restore();
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawBoostPads(ctx, race, time) {
  const { geo } = race;
  for (const frac of geo.def.boostPads) {
    const p = pointAtFraction(geo, frac, 0);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.heading);
    ctx.fillStyle = '#173a5e';
    roundRect(ctx, -34, -52, 68, 104, 10);
    ctx.fill();
    const pulse = 0.72 + Math.sin(time * 6 + frac * 40) * 0.28;
    for (let i = 0; i < 3; i += 1) {
      ctx.fillStyle = 'rgba(80,220,255,' + String(pulse - i * 0.18) + ')';
      ctx.beginPath();
      const ox = -20 + i * 20;
      ctx.moveTo(ox + 16, 0);
      ctx.lineTo(ox - 8, -34);
      ctx.lineTo(ox - 2, 0);
      ctx.lineTo(ox - 8, 34);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawItemCrates(ctx, race, time) {
  for (const crate of race.crates) {
    if (!crate.active) continue;
    const bob = Math.sin(time * 3.2 + crate.x * 0.05) * 3;
    ctx.save();
    ctx.translate(crate.x, crate.y + bob);
    ctx.rotate(Math.sin(time * 1.7 + crate.y * 0.04) * 0.14);
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(0, 20 - bob, 20, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    const grad = ctx.createLinearGradient(-19, -19, 19, 19);
    grad.addColorStop(0, '#ffe066');
    grad.addColorStop(0.55, '#f2a007');
    grad.addColorStop(1, '#d97b06');
    ctx.fillStyle = grad;
    ctx.strokeStyle = '#7c4a00';
    ctx.lineWidth = 3;
    roundRect(ctx, -19, -19, 38, 38, 8);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 2.4;
    roundRect(ctx, -13, -13, 26, 26, 6);
    ctx.stroke();
    ctx.fillStyle = '#5b3400';
    ctx.font = 'bold 27px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('?', 0, 2);
    ctx.restore();
  }
}

function drawCoins(ctx, race, time) {
  for (const coin of race.coins) {
    if (coin.taken) continue;
    const squish = Math.abs(Math.cos(time * 3.4 + coin.x * 0.03));
    ctx.save();
    ctx.translate(coin.x, coin.y);
    ctx.scale(0.35 + squish * 0.65, 1);
    ctx.fillStyle = '#ffd23f';
    ctx.strokeStyle = '#b8860b';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#b8860b';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('C', 0, 1);
    ctx.restore();
  }
}

function drawHazardsAndProjectiles(ctx, race, time) {
  for (const hazard of race.hazards) {
    ctx.save();
    ctx.translate(hazard.x, hazard.y);
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(2, 9, 15, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    drawItemIcon(ctx, 'coconut', 0, 0, 34);
    if (hazard.armTime > 0) {
      ctx.strokeStyle = 'rgba(255,80,80,0.8)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, 21 + Math.sin(time * 14) * 3, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }
  for (const shell of race.projectiles) {
    ctx.save();
    ctx.translate(shell.x, shell.y);
    ctx.rotate(time * 9);
    drawItemIcon(ctx, 'seeker', 0, 0, 40);
    ctx.restore();
    ctx.strokeStyle = 'rgba(33,181,115,0.45)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(shell.x - Math.cos(shell.heading) * 44, shell.y - Math.sin(shell.heading) * 44);
    ctx.lineTo(shell.x, shell.y);
    ctx.stroke();
  }
}

export function drawKartSprite(ctx, kart, time, scale) {
  ctx.save();
  ctx.scale(scale || 1, scale || 1);
  const star = kart.starTime > 0;
  const body = star && Math.floor(time * 9) % 2 === 0 ? '#ffd23f' : kart.color;
  // Wheels
  ctx.fillStyle = '#17191d';
  const wheelAt = (x, y, steer) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(steer || 0);
    roundRect(ctx, -8, -5.5, 16, 11, 4);
    ctx.fill();
    ctx.fillStyle = '#454b54';
    ctx.beginPath();
    ctx.arc(0, 0, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#17191d';
    ctx.restore();
  };
  wheelAt(15, -17, kart.steerVisual * 0.45);
  wheelAt(15, 17, kart.steerVisual * 0.45);
  wheelAt(-15, -18, 0);
  wheelAt(-15, 18, 0);
  // Body: nose, side pods, seat, rear wing.
  ctx.fillStyle = body;
  ctx.strokeStyle = kart.dark;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(27, 0);
  ctx.quadraticCurveTo(24, -11, 10, -13);
  ctx.lineTo(-8, -15);
  ctx.quadraticCurveTo(-20, -14, -20, -6);
  ctx.lineTo(-20, 6);
  ctx.quadraticCurveTo(-20, 14, -8, 15);
  ctx.lineTo(10, 13);
  ctx.quadraticCurveTo(24, 11, 27, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = kart.dark;
  roundRect(ctx, -24, -19, 9, 38, 4);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(-22.5, -19, 3, 38);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.ellipse(13, 0, 10, 6.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = kart.dark;
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(kart.index + 1), 13, 1);
  // Driver: suit shoulders + helmet with visor.
  ctx.fillStyle = kart.dark;
  ctx.beginPath();
  ctx.ellipse(-5, 0, 10, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = kart.helmet;
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(-3, 0, 9.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#12263a';
  ctx.beginPath();
  ctx.ellipse(2.5, 0, 5.5, 7, 0, -Math.PI / 2, Math.PI / 2);
  ctx.fill();
  ctx.fillStyle = body;
  ctx.fillRect(-11, -2.4, 15, 4.8);
  ctx.restore();
}

function drawKartInWorld(ctx, kart, time, race) {
  void race;
  ctx.save();
  ctx.translate(kart.x, kart.y);
  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath();
  ctx.ellipse(3, 7, 27, 17, kart.heading, 0, Math.PI * 2);
  ctx.fill();
  // Boost flames behind the kart.
  if ((kart.boostTime > 0 || kart.starTime > 0) && kart.speed > 60) {
    ctx.save();
    ctx.rotate(kart.heading);
    const flicker = 0.8 + Math.sin(time * 42 + kart.index * 3) * 0.3;
    for (const side of [-8, 8]) {
      const grad = ctx.createLinearGradient(-20, side, -76 * flicker, side);
      grad.addColorStop(0, '#fff3b0');
      grad.addColorStop(0.4, '#ffb347');
      grad.addColorStop(1, 'rgba(230,59,46,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(-19, side - 6);
      ctx.lineTo(-76 * flicker, side);
      ctx.lineTo(-19, side + 6);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
  // Drift sparks at the rear wheels, colour = charge tier.
  if (kart.drifting) {
    const tier = driftSparkTier(kart);
    const colors = ['#ffffff', '#cfe8ff', '#3fa9ff', '#ff8c1a'];
    ctx.save();
    ctx.rotate(kart.heading);
    for (let i = 0; i < 22; i += 1) {
      const seed = Math.sin(time * 37 + i * 12.9898 + kart.index * 78.233) * 43758.5453;
      const frac = seed - Math.floor(seed);
      const side = i % 2 === 0 ? -18 : 18;
      const px = -16 - frac * 44;
      const py = side + (frac - 0.5) * 16;
      ctx.fillStyle = colors[tier];
      ctx.beginPath();
      ctx.arc(px, py, tier >= 2 ? 4.6 : 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  // Skid marks trailing a drifting kart.
  if (kart.drifting && kart.speed > 120) {
    ctx.save();
    ctx.rotate(kart.heading);
    ctx.strokeStyle = 'rgba(20,20,24,0.55)';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    for (const side of [-18, 18]) {
      ctx.beginPath();
      ctx.moveTo(-14, side);
      ctx.quadraticCurveTo(-52, side + kart.driftDir * 14, -92, side + kart.driftDir * 34);
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.save();
  const spin = kart.spinTime > 0 ? kart.spinAngle : 0;
  ctx.rotate(kart.heading + spin);
  drawKartSprite(ctx, kart, time, 1.3);
  ctx.restore();
  // Shield bubble.
  if (kart.shieldTime > 0) {
    ctx.fillStyle = 'rgba(90,200,255,0.22)';
    ctx.strokeStyle = 'rgba(189,234,255,0.95)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 36 + Math.sin(time * 5) * 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.arc(0, 0, 30, -2.4, -1.5);
    ctx.stroke();
  }
  if (kart.starTime > 0) {
    ctx.strokeStyle = 'rgba(255,210,63,0.85)';
    ctx.lineWidth = 3;
    ctx.setLineDash([9, 7]);
    ctx.beginPath();
    ctx.arc(0, 0, 38, time * 3, time * 3 + Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  // Spin-out stars circling the helmet.
  if (kart.spinTime > 0) {
    for (let i = 0; i < 4; i += 1) {
      const a = time * 7 + i * Math.PI / 2;
      drawItemIcon(ctx, 'star', Math.cos(a) * 24, -16 + Math.sin(a) * 8, 19);
    }
  }
  // Name plate.
  ctx.font = 'bold 14px system-ui, sans-serif';
  const label = kart.isPlayer ? 'YOU' : kart.name;
  const w = ctx.measureText(label).width + 16;
  ctx.fillStyle = kart.isPlayer ? 'rgba(230,59,46,0.92)' : 'rgba(18,38,58,0.78)';
  roundRect(ctx, -w / 2, -60, w, 21, 10);
  ctx.fill();
  if (kart.isPlayer) {
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath();
    ctx.moveTo(-7, -39);
    ctx.lineTo(7, -39);
    ctx.lineTo(0, -30);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 0, -49);
  // Floating event label (item used, spin out, shield block).
  if (kart.labelTime > 0 && kart.label) {
    ctx.font = 'bold 17px system-ui, sans-serif';
    const lw = ctx.measureText(kart.label).width + 20;
    ctx.fillStyle = 'rgba(255,210,63,0.95)';
    roundRect(ctx, -lw / 2, -94, lw, 27, 13);
    ctx.fill();
    ctx.fillStyle = '#3b2d16';
    ctx.fillText(kart.label, 0, -80);
  }
  ctx.restore();
}

function drawDecorations(ctx, race, camera, foreground) {
  const kind = race.geo.def.decor;
  for (const d of race.decor) {
    if (!visible(camera, d.x, d.y, 190)) continue;
    const isTall = d.kind > 0.42;
    if (foreground !== isTall) continue;
    ctx.save();
    ctx.translate(d.x, d.y);
    ctx.scale(d.size, d.size);
    if (kind === 'palm') drawPalm(ctx, d);
    else if (kind === 'pine') drawPine(ctx, d);
    else drawRock(ctx, d);
    ctx.restore();
  }
}

function drawPalm(ctx, d) {
  if (d.kind <= 0.42) {
    // Small soft sand patch with pebbles, not a big pale oval.
    ctx.fillStyle = 'rgba(242,221,155,0.82)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 16, 8.5, d.rot, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,243,205,0.75)';
    ctx.beginPath();
    ctx.ellipse(-3, -2, 9, 4.5, d.rot, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d9bd72';
    ctx.beginPath();
    ctx.arc(7, 3, 2.2, 0, Math.PI * 2);
    ctx.arc(-8, 4, 1.8, 0, Math.PI * 2);
    ctx.arc(1, -5, 1.6, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  ctx.strokeStyle = '#8a6a42';
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 16);
  ctx.quadraticCurveTo(6, -8, 14, -24);
  ctx.stroke();
  ctx.strokeStyle = '#1e8a4c';
  ctx.lineWidth = 6;
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2 + d.rot;
    ctx.beginPath();
    ctx.moveTo(14, -24);
    ctx.quadraticCurveTo(14 + Math.cos(a) * 26, -24 + Math.sin(a) * 20 - 8,
      14 + Math.cos(a) * 44, -24 + Math.sin(a) * 30 + 8);
    ctx.stroke();
  }
  ctx.fillStyle = '#7a4a21';
  ctx.beginPath();
  ctx.arc(10, -20, 6, 0, Math.PI * 2);
  ctx.arc(19, -18, 5.4, 0, Math.PI * 2);
  ctx.fill();
}

function drawPine(ctx, d) {
  if (d.kind <= 0.42) {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 16, 8, d.rot, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  ctx.fillStyle = '#6e4a2a';
  ctx.fillRect(-4, 12, 8, 16);
  for (let i = 0; i < 3; i += 1) {
    const w = 34 - i * 8;
    const y = 16 - i * 20;
    ctx.fillStyle = i % 2 === 0 ? '#1e6b4c' : '#27855f';
    ctx.beginPath();
    ctx.moveTo(0, y - 30);
    ctx.lineTo(w, y + 8);
    ctx.lineTo(-w, y + 8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.moveTo(0, y - 30);
    ctx.lineTo(11, y - 14);
    ctx.lineTo(-11, y - 14);
    ctx.closePath();
    ctx.fill();
  }
}

function drawRock(ctx, d) {
  if (d.kind <= 0.42) {
    ctx.fillStyle = 'rgba(230,83,30,0.85)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 15, 7.5, d.rot, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.ellipse(-3, -1, 7.5, 3.5, d.rot, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  ctx.fillStyle = '#5c4a3d';
  ctx.strokeStyle = '#3e312b';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-30, 18);
  ctx.lineTo(-16, -14);
  ctx.lineTo(6, -26);
  ctx.lineTo(28, -6);
  ctx.lineTo(32, 18);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath();
  ctx.moveTo(-16, -14);
  ctx.lineTo(6, -26);
  ctx.lineTo(12, 2);
  ctx.lineTo(-6, 8);
  ctx.closePath();
  ctx.fill();
}
