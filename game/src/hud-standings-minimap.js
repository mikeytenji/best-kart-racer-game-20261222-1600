// Screen-space layer kept to the edges so the road stays clear: position,
// lap, best lap and split delta top-left, compact standings top-right, item
// roulette slot and speed gauge bottom-left, minimap (with the shortcut
// branch) bottom-right, wrong-way warning centre. Also the menu with
// track/cup/difficulty select, countdown lights, banners and the podium.

import { TRACKS, CUP_POINTS } from './cup-three-tracks.js';
import { DIFFICULTIES } from './ai-rival-racers.js';
import { drawItemIcon, ITEMS } from './items-comeback-six.js';
import { roundRect, drawKartSprite } from './render-track-and-karts.js';

export function ordinal(n) {
  if (n === 1) return '1st';
  if (n === 2) return '2nd';
  if (n === 3) return '3rd';
  return String(n) + 'th';
}

export function formatRaceTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  const whole = Math.floor(s);
  const tenth = Math.floor((s - whole) * 10);
  return String(m) + ':' + String(whole).padStart(2, '0') + '.' + String(tenth);
}

function panel(ctx, x, y, w, h, alpha) {
  ctx.fillStyle = 'rgba(10,26,40,' + String(alpha === undefined ? 0.78 : alpha) + ')';
  roundRect(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

export function drawHud(ctx, race, time) {
  const player = race.karts[0];
  // Position + lap + best lap/split, top-left.
  panel(ctx, 16, 14, 224, 112);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 52px system-ui, sans-serif';
  ctx.fillText(ordinal(player.position), 30, 68);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 21px system-ui, sans-serif';
  ctx.fillText('LAP ' + String(Math.min(player.lap, race.totalLaps)) + '/' + String(race.totalLaps), 128, 46);
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillStyle = '#bdeaff';
  ctx.fillText(formatRaceTime(race.raceTime), 128, 72);
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillStyle = '#ffd23f';
  ctx.fillText('COINS ' + String(player.coins), 30, 96);
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillStyle = '#bdeaff';
  const bestText = race.bestLap === null ? 'BEST --:--.-' : 'BEST ' + formatRaceTime(race.bestLap);
  ctx.fillText(bestText, 128, 96);
  if (race.splitDelta !== null && race.splitDelta !== undefined) {
    ctx.fillStyle = race.splitDelta <= 0 ? '#5ee08a' : '#ff8a7a';
    const sign = race.splitDelta <= 0 ? '-' : '+';
    ctx.fillText('SPLIT ' + sign + Math.abs(race.splitDelta).toFixed(1), 128, 116);
  }

  // Track + cup context, top-centre small.
  ctx.textAlign = 'center';
  ctx.font = 'bold 17px system-ui, sans-serif';
  const difficultyName = DIFFICULTIES[race.difficultyIndex === undefined ? 1 : race.difficultyIndex].name;
  const context = (race.mode === 'cup'
    ? 'TIKI CUP - RACE ' + String(race.cupRace + 1) + '/3 - ' + race.geo.def.name
    : race.geo.def.name) + ' - ' + difficultyName.toUpperCase() + ' AI';
  const cw = ctx.measureText(context).width + 34;
  panel(ctx, 640 - cw / 2, 14, cw, 34, 0.62);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(context, 640, 38);

  drawStandings(ctx, race);
  drawItemSlotAndSpeed(ctx, race, time);
  drawMinimap(ctx, race);

  if (race.banner && race.bannerTime > 0) {
    const scale = 1 + Math.max(0, race.bannerTime - 1.55) * 0.9;
    ctx.save();
    ctx.translate(640, 122);
    ctx.scale(scale, scale);
    ctx.font = 'bold 42px system-ui, sans-serif';
    const bw = ctx.measureText(race.banner).width + 56;
    ctx.fillStyle = 'rgba(230,59,46,0.94)';
    roundRect(ctx, -bw / 2, -34, bw, 62, 16);
    ctx.fill();
    ctx.strokeStyle = '#ffd23f';
    ctx.lineWidth = 3.4;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.fillText(race.banner, 0, 15);
    ctx.restore();
  }
  if (player.wrongWay && race.phase === 'racing') {
    const blink = Math.floor(time * 3) % 2 === 0;
    ctx.fillStyle = blink ? 'rgba(230,59,46,0.95)' : 'rgba(140,20,12,0.95)';
    roundRect(ctx, 640 - 150, 196, 300, 54, 14);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 32px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('WRONG WAY!', 640, 233);
  }
  if (race.paused) {
    ctx.fillStyle = 'rgba(8,20,32,0.55)';
    ctx.fillRect(0, 0, 1280, 720);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 54px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', 640, 350);
    ctx.font = 'bold 21px system-ui, sans-serif';
    ctx.fillText('P resume - R restart - M mute', 640, 392);
  }
}

function drawStandings(ctx, race) {
  const x = 1280 - 196;
  panel(ctx, x, 14, 180, 34 + race.standings.length * 25);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('STANDINGS', x + 14, 38);
  race.standings.forEach((kart, i) => {
    const y = 62 + i * 25;
    if (kart.isPlayer) {
      ctx.fillStyle = 'rgba(230,59,46,0.85)';
      roundRect(ctx, x + 7, y - 16, 166, 23, 7);
      ctx.fill();
    }
    ctx.fillStyle = kart.color;
    ctx.beginPath();
    ctx.arc(x + 24, y - 5, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillText(String(i + 1) + '. ' + kart.name, x + 40, y);
    if (race.mode === 'cup') {
      ctx.textAlign = 'right';
      ctx.fillStyle = '#ffd23f';
      ctx.fillText(String(race.cupPoints[kart.index]) + ' pts', x + 166, y);
      ctx.textAlign = 'left';
    }
  });
}

function drawItemSlotAndSpeed(ctx, race, time) {
  const player = race.karts[0];
  panel(ctx, 16, 720 - 142, 236, 126);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillText('ITEM  [E]', 32, 720 - 102);
  ctx.strokeStyle = player.item ? '#ffd23f' : 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 3;
  // Box sits high in the panel so the DRIFTING / BOOST status line below it
  // never collides with the box or the item blurb.
  roundRect(ctx, 32, 720 - 96, 62, 56, 12);
  ctx.stroke();
  if (player.rouletteTime > 0) {
    // Roulette: icons cycle fast until the drawn item locks in.
    const cycle = ['chili', 'shield', 'coconut', 'seeker', 'star', 'magnet'];
    const shown = cycle[Math.floor(time * 14) % cycle.length];
    drawItemIcon(ctx, shown, 63, 720 - 68, 42);
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillText('ITEM ROULETTE', 106, 720 - 72);
    ctx.fillStyle = '#bdeaff';
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillText('drawing your item...', 106, 720 - 50);
  } else if (player.item) {
    const pulse = 1 + Math.sin(time * 6) * 0.05;
    drawItemIcon(ctx, player.item, 63, 720 - 68, 42 * pulse);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.fillText(ITEMS[player.item].name, 106, 720 - 72);
    ctx.fillStyle = '#bdeaff';
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillText(ITEMS[player.item].blurb, 106, 720 - 50);
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('?', 63, 720 - 58);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#bdeaff';
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillText('hit a ? crate', 106, 720 - 64);
  }
  // Speed gauge bar under the item blurb: green, amber, then red at boost.
  const kmh = Math.round(Math.abs(player.speed) * 0.42);
  const gaugeW = 130;
  const gaugeFill = Math.min(1, kmh / 260);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  roundRect(ctx, 106, 720 - 40, gaugeW, 12, 6);
  ctx.fill();
  ctx.fillStyle = kmh > 200 ? '#e63b2e' : kmh > 150 ? '#ffb347' : '#5ee08a';
  if (gaugeFill > 0.02) {
    roundRect(ctx, 106, 720 - 40, Math.max(12, gaugeW * gaugeFill), 12, 6);
    ctx.fill();
  }
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(String(kmh), 236, 720 - 108);
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillStyle = '#bdeaff';
  ctx.fillText('km/h', 236, 720 - 90);
  ctx.textAlign = 'left';
  if (player.drifting) {
    ctx.fillStyle = '#3fa9ff';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText('DRIFTING...', 32, 720 - 22);
  } else if (player.boostTime > 0) {
    ctx.fillStyle = '#ffb347';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText('BOOST!', 32, 720 - 22);
  }
}

function drawMinimap(ctx, race) {
  const { geo } = race;
  const w = 218;
  const h = 158;
  const x = 1280 - w - 16;
  const y = 720 - h - 16;
  panel(ctx, x, y, w, h, 0.72);
  const b = geo.bounds;
  const scale = Math.min((w - 44) / (b.maxX - b.minX), (h - 56) / (b.maxY - b.minY));
  const ox = x + w / 2 - (b.minX + b.maxX) / 2 * scale;
  const oy = y + h / 2 + 12 - (b.minY + b.maxY) / 2 * scale;
  const px = (p) => ox + p.x * scale;
  const py = (p) => oy + p.y * scale;
  ctx.strokeStyle = '#b08954';
  ctx.lineWidth = 4;
  ctx.beginPath();
  geo.branch.forEach((p, i) => {
    if (i === 0) ctx.moveTo(px(p), py(p)); else ctx.lineTo(px(p), py(p));
  });
  ctx.stroke();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 6;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  geo.samples.forEach((p, i) => {
    if (i === 0) ctx.moveTo(px(p), py(p)); else ctx.lineTo(px(p), py(p));
  });
  ctx.closePath();
  ctx.stroke();
  ctx.strokeStyle = '#3d4450';
  ctx.lineWidth = 3.4;
  ctx.stroke();
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('MAP - gold = shortcut', x + 12, y + 20);
  for (const kart of race.karts) {
    ctx.fillStyle = kart.color;
    ctx.beginPath();
    ctx.arc(px(kart), py(kart), kart.isPlayer ? 6.5 : 4.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = kart.isPlayer ? '#ffd23f' : '#ffffff';
    ctx.lineWidth = kart.isPlayer ? 2.6 : 1.4;
    ctx.stroke();
  }
}

export function drawCountdownLights(ctx, race) {
  const lit = race.countdownStep;
  panel(ctx, 640 - 118, 62, 236, 76, 0.85);
  for (let i = 0; i < 3; i += 1) {
    const x = 640 - 68 + i * 68;
    const on = lit > i;
    ctx.fillStyle = on ? (lit >= 3 ? '#21b573' : '#e63b2e') : '#2c3a48';
    ctx.beginPath();
    ctx.arc(x, 100, 25, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 3;
    ctx.stroke();
    if (on) {
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath();
      ctx.arc(x - 8, 92, 8, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(lit >= 3 ? 'GO!' : 'GET READY...', 640, 164);
}

export function menuButtons() {
  return [
    { id: 'track0', x: 150, y: 300, w: 300, h: 168, title: TRACKS[0].name, sub: 'beach - shortcut after start' },
    { id: 'track1', x: 490, y: 300, w: 300, h: 168, title: TRACKS[1].name, sub: 'volcano - lava shortcut' },
    { id: 'track2', x: 830, y: 300, w: 300, h: 168, title: TRACKS[2].name, sub: 'snow - frozen shortcut' },
    { id: 'cup', x: 390, y: 500, w: 500, h: 76, title: 'TIKI CUP - all 3 tracks, points add up', sub: '15-12-10-8-6-4-2-1 per race' },
    { id: 'difficulty', x: 440, y: 588, w: 400, h: 40, title: 'AI DIFFICULTY', sub: 'click or press D' },
  ];
}

export function drawMenu(ctx, race, time) {
  ctx.fillStyle = 'rgba(8,26,20,0.42)';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23f';
  ctx.strokeStyle = '#7c3a00';
  ctx.lineWidth = 8;
  ctx.font = 'bold 70px system-ui, sans-serif';
  ctx.strokeText('TURBO TIKI KART CUP DELUXE', 640, 108);
  ctx.fillText('TURBO TIKI KART CUP DELUXE', 640, 108);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 23px system-ui, sans-serif';
  ctx.fillText('8 karts - 3 laps - 3 tracks - shortcuts, drift mini-turbos and 6 comeback items', 640, 150);
  const icons = ['chili', 'shield', 'coconut', 'seeker', 'star', 'magnet'];
  icons.forEach((icon, i) => {
    const x = 415 + i * 90;
    const bob = Math.sin(time * 3 + i) * 4;
    ctx.fillStyle = 'rgba(10,26,40,0.78)';
    roundRect(ctx, x - 36, 176 + bob, 72, 72, 14);
    ctx.fill();
    drawItemIcon(ctx, icon, x, 212 + bob, 50);
  });
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillStyle = '#bdeaff';
  ctx.fillText('chili    shield    coconut    seeker    star    magnet', 640, 272);
  for (const button of menuButtons()) {
    const hot = race.menuHover === button.id;
    if (button.id === 'difficulty') {
      const name = DIFFICULTIES[race.difficultyIndex === undefined ? 1 : race.difficultyIndex].name;
      ctx.fillStyle = hot ? 'rgba(255,210,63,0.95)' : 'rgba(10,26,40,0.88)';
      roundRect(ctx, button.x, button.y, button.w, button.h, 14);
      ctx.fill();
      ctx.strokeStyle = '#ffd23f';
      ctx.lineWidth = hot ? 4 : 3;
      ctx.stroke();
      ctx.fillStyle = hot ? '#3b2d16' : '#ffffff';
      ctx.font = 'bold 20px system-ui, sans-serif';
      ctx.fillText('AI DIFFICULTY: ' + name.toUpperCase() + '  (D)', 640, button.y + 27);
      continue;
    }
    ctx.fillStyle = button.id === 'cup' ? (hot ? '#e63b2e' : '#b92c20') : (hot ? 'rgba(255,210,63,0.95)' : 'rgba(10,26,40,0.88)');
    roundRect(ctx, button.x, button.y, button.w, button.h, 18);
    ctx.fill();
    ctx.strokeStyle = '#ffd23f';
    ctx.lineWidth = hot ? 5 : 3;
    ctx.stroke();
    ctx.fillStyle = button.id === 'cup' || !hot ? '#ffffff' : '#3b2d16';
    ctx.font = 'bold ' + String(button.id === 'cup' ? 26 : 24) + 'px system-ui, sans-serif';
    wrapTitle(ctx, button.title, button.x + button.w / 2, button.y + (button.id === 'cup' ? 36 : 44), button.w - 28);
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillStyle = button.id === 'cup' || !hot ? '#ffe9a8' : '#7c5a00';
    ctx.fillText(button.sub, button.x + button.w / 2, button.y + button.h - 20);
    if (button.id !== 'cup') {
      const idx = Number(button.id.slice(5));
      drawMiniTrackShape(ctx, idx, button.x + button.w / 2, button.y + 104, hot);
    }
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText('Arrows / WASD drive - SPACE drift (release = mini-turbo) - E item - mouse hold = gas + steer', 640, 656);
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillStyle = '#bdeaff';
  ctx.fillText('Keys 1-3 pick a track, 4 = Cup, D = AI difficulty, Enter starts. P pause, M mute, R restart.', 640, 682);
}

function wrapTitle(ctx, title, cx, y, maxWidth) {
  const words = title.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const trial = line ? line + ' ' + word : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else line = trial;
  }
  if (line) lines.push(line);
  lines.forEach((text, i) => ctx.fillText(text, cx, y + i * 28));
}

function drawMiniTrackShape(ctx, trackIndex, cx, cy, hot) {
  const pts = TRACKS[trackIndex].points;
  let minX = 1e9; let minY = 1e9; let maxX = -1e9; let maxY = -1e9;
  for (const p of pts) {
    minX = Math.min(minX, p[0]); maxX = Math.max(maxX, p[0]);
    minY = Math.min(minY, p[1]); maxY = Math.max(maxY, p[1]);
  }
  const scale = Math.min(190 / (maxX - minX), 74 / (maxY - minY));
  ctx.strokeStyle = hot ? '#3b2d16' : '#ffd23f';
  ctx.lineWidth = 7;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  pts.forEach((p, i) => {
    const x = cx + (p[0] - (minX + maxX) / 2) * scale;
    const y = cy + (p[1] - (minY + maxY) / 2) * scale;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  });
  ctx.closePath();
  ctx.stroke();
}

export function drawPodium(ctx, race, time) {
  ctx.fillStyle = 'rgba(8,20,32,0.62)';
  ctx.fillRect(0, 0, 1280, 720);
  const results = race.results;
  const winner = results[0];
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23f';
  ctx.strokeStyle = '#7c3a00';
  ctx.lineWidth = 7;
  ctx.font = 'bold 56px system-ui, sans-serif';
  const title = winner.isPlayer ? 'YOU WIN!' : winner.name + ' WINS';
  ctx.strokeText(title, 430, 84);
  ctx.fillText(title, 430, 84);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText(race.geo.def.name + ' - ' + (race.mode === 'cup'
    ? 'Tiki Cup race ' + String(race.cupRace + 1) + ' of 3'
    : 'single race'), 430, 118);

  // Podium blocks 2 - 1 - 3 with the real karts parked on top.
  const blocks = [
    { place: 2, x: 205, top: 384, h: 150, color: '#c0c8d2' },
    { place: 1, x: 430, top: 312, h: 222, color: '#ffd23f' },
    { place: 3, x: 655, top: 446, h: 88, color: '#e08a4c' },
  ];
  for (const block of blocks) {
    const kart = results[block.place - 1];
    ctx.fillStyle = block.color;
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 3;
    roundRect(ctx, block.x - 104, block.top, 208, block.h, 10);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(block.x - 104, block.top, 208, 16);
    ctx.fillStyle = '#26303c';
    ctx.font = 'bold 74px system-ui, sans-serif';
    ctx.fillText(String(block.place), block.x, block.top + block.h - 26);
    // The actual kart, big, facing the crowd with a gentle victory bounce.
    // Kart parked squarely on its block, nose to the crowd, wheels on top.
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(block.x, block.top + 6, 52, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.translate(block.x, block.top - 34 + Math.sin(time * 4 + block.place) * 3);
    ctx.rotate(-Math.PI / 2);
    drawKartSprite(ctx, kart, time, 1.6);
    ctx.restore();
    if (block.place === 1) {
      drawItemIcon(ctx, 'star', block.x - 84, block.top - 118, 40);
      drawItemIcon(ctx, 'star', block.x + 84, block.top - 118, 40);
    }
    ctx.fillStyle = kart.isPlayer ? '#ffd23f' : '#ffffff';
    ctx.font = 'bold 25px system-ui, sans-serif';
    ctx.fillText(kart.name, block.x, block.top - 118);
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillStyle = '#bdeaff';
    ctx.fillText(formatRaceTime(kart.finishTime || race.raceTime), block.x, block.top - 94);
  }
  // Confetti.
  for (let i = 0; i < 70; i += 1) {
    const seedX = Math.sin(i * 127.1) * 43758.5453;
    const fx = (seedX - Math.floor(seedX)) * 860;
    const speed = 40 + (i % 5) * 17;
    const fy = ((time * speed + i * 53) % 560) + 40;
    ctx.fillStyle = ['#ffd23f', '#e63b2e', '#2e7de6', '#21b573', '#ff6fa5'][i % 5];
    ctx.save();
    ctx.translate(fx, fy);
    ctx.rotate(time * 3 + i);
    ctx.fillRect(-5, -3, 10, 6);
    ctx.restore();
  }

  // Full results table with cup points.
  const tx = 856;
  panel(ctx, tx, 66, 386, 470, 0.9);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 23px system-ui, sans-serif';
  ctx.fillText('RESULTS', tx + 22, 104);
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillStyle = '#bdeaff';
  ctx.fillText(race.mode === 'cup' ? 'race pts      cup total' : 'points', tx + 196, 104);
  results.forEach((kart, i) => {
    const y = 142 + i * 47;
    if (kart.isPlayer) {
      ctx.fillStyle = 'rgba(230,59,46,0.85)';
      roundRect(ctx, tx + 12, y - 27, 362, 40, 9);
      ctx.fill();
    }
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 21px system-ui, sans-serif';
    ctx.fillText(String(i + 1) + '.', tx + 24, y);
    ctx.fillStyle = kart.color;
    ctx.beginPath();
    ctx.arc(tx + 72, y - 7, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.fillText(kart.name, tx + 94, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffd23f';
    ctx.fillText('+' + String(CUP_POINTS[i]), tx + 262, y);
    if (race.mode === 'cup') ctx.fillText(String(race.cupPoints[kart.index]), tx + 352, y);
    ctx.textAlign = 'left';
  });
  ctx.fillStyle = '#bdeaff';
  ctx.font = 'bold 16px system-ui, sans-serif';
  const nextLabel = race.mode === 'cup' && race.cupRace < 2
    ? 'ENTER / click: next cup race'
    : race.mode === 'cup' ? 'ENTER / click: cup champion + menu' : 'ENTER / click: race again';
  ctx.fillText(nextLabel, tx + 22, 500);
  ctx.fillText('ESC: back to menu', tx + 22, 524);
}
