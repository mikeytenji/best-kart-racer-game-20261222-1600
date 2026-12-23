// Race director: menu and cup flow, difficulty tiers, countdown, the
// simulation loop, item roulette pickups, best-lap and split timing,
// wrong-way detection, standings, finish and podium, plus deterministic
// staging scenes for the entry screenshots (?shot=cover|grid|items|podium)
// that pose the real race on all three themed circuits.

import {
  TRACKS, ROSTER, CUP_POINTS, TOTAL_LAPS, buildTrackGeometry, makeDecorations,
  pointAtFraction, gridSlotPosition,
} from './cup-three-tracks.js';
import { createKart, updateKartPhysics, resolveKartCollisions } from './kart-physics-and-drift.js';
import { aiControlFor, rubberBandFactor, DIFFICULTIES } from './ai-rival-racers.js';
import { comebackItemForPosition, useItem, updateHazardsAndProjectiles } from './items-comeback-six.js';
import { drawWorld } from './render-track-and-karts.js';
import { drawHud, drawMenu, drawPodium, drawCountdownLights, menuButtons } from './hud-standings-minimap.js';
import { SynthEngine } from './audio-synth-engine.js';
import { InputState } from './input-keyboard-mouse.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = new InputState(canvas);
const synth = new SynthEngine();
const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const testRace = params.get('testrace') === '1';

const race = {
  phase: 'menu',
  mode: 'single',
  trackIndex: 0,
  cupRace: 0,
  cupPoints: ROSTER.map(() => 0),
  geo: null,
  decor: [],
  karts: [],
  standings: [],
  results: [],
  crates: [],
  coins: [],
  hazards: [],
  projectiles: [],
  raceTime: 0,
  totalLaps: TOTAL_LAPS,
  countdownTimer: 0,
  countdownStep: 0,
  banner: '',
  bannerTime: 0,
  paused: false,
  menuHover: null,
  champion: '',
  time: 0,
  staging: false,
  difficultyIndex: 1,
  bestLap: null,
  lastLap: null,
  splitDelta: null,
  lapStartedAt: 0,
};
const camera = { x: 1240, y: 860, zoom: 0.55 };
let prevKeys = new Set();

function setupRace(trackIndex, mode, cupRace, cupPoints) {
  race.trackIndex = trackIndex;
  race.mode = mode;
  race.cupRace = cupRace;
  race.cupPoints = cupPoints ? [...cupPoints] : ROSTER.map(() => 0);
  race.geo = buildTrackGeometry(TRACKS[trackIndex]);
  race.decor = makeDecorations(race.geo, trackIndex + 3);
  race.totalLaps = testRace ? 1 : TOTAL_LAPS;
  race.raceTime = 0;
  race.hazards = [];
  race.projectiles = [];
  race.results = [];
  race.banner = '';
  race.bannerTime = 0;
  race.paused = false;
  race.bestLap = null;
  race.lastLap = null;
  race.splitDelta = null;
  race.lapStartedAt = 0;
  // Grid order: rivals shuffled by skill, player starts 4th of 8.
  const slotOf = [3, 0, 5, 1, 6, 2, 7, 4];
  race.karts = ROSTER.map((entry, i) => {
    const pose = gridSlotPosition(race.geo, slotOf[i]);
    const kart = createKart(entry, i, pose);
    kart.frac = 1 - (Math.floor(slotOf[i] / 2) * 0.0135 + 0.019);
    // Slot tie-break so paired grid rows still rank pole-to-back (player 4th).
    kart.totalProgress = kart.frac - 1 - slotOf[i] * 0.00012;
    kart.position = slotOf[i] + 1;
    kart.magnetTime = 0;
    kart.padCooldown = 0;
    return kart;
  });
  race.crates = [];
  for (const frac of race.geo.def.crateRows) {
    for (const lateral of [-48, -16, 16, 48]) {
      const p = pointAtFraction(race.geo, frac, lateral);
      race.crates.push({ x: p.x, y: p.y, active: true, respawn: 0 });
    }
  }
  race.coins = [];
  for (const frac of race.geo.def.coinArcs) {
    for (let i = 0; i < 6; i += 1) {
      const p = pointAtFraction(race.geo, frac + i * 0.006, Math.sin(i * 1.1) * 42);
      race.coins.push({ x: p.x, y: p.y, taken: false });
    }
  }
  updateStandings();
  const player = race.karts[0];
  camera.x = player.x;
  camera.y = player.y;
  camera.zoom = 0.92;
}

function updateStandings() {
  race.standings = [...race.karts].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.totalProgress - a.totalProgress;
  });
  race.standings.forEach((kart, i) => { kart.position = i + 1; });
}

function startCountdown() {
  race.phase = 'countdown';
  race.countdownTimer = 0;
  race.countdownStep = 0;
}

function beginMode(mode, trackIndex) {
  race.champion = '';
  if (mode === 'cup') {
    setupRace(0, 'cup', 0, null);
  } else {
    setupRace(trackIndex, 'single', 0, null);
  }
  startCountdown();
}

function finishRace() {
  updateStandings();
  race.results = [...race.standings];
  for (const kart of race.results) {
    if (!kart.finished) {
      const remaining = Math.max(0, race.totalLaps - 0.006 - kart.totalProgress);
      kart.finishTime = race.raceTime + remaining * race.geo.length / 360;
      kart.finished = true;
    }
  }
  race.results.forEach((kart, i) => {
    race.cupPoints[kart.index] += CUP_POINTS[i];
  });
  race.phase = 'podium';
  synth.play('finish');
}

function advanceFromPodium() {
  if (race.mode === 'cup' && race.cupRace < 2) {
    const points = [...race.cupPoints];
    setupRace(race.cupRace + 1, 'cup', race.cupRace + 1, points);
    startCountdown();
  } else {
    if (race.mode === 'cup') {
      let best = 0;
      race.cupPoints.forEach((pts, i) => { if (pts > race.cupPoints[best]) best = i; });
      race.champion = ROSTER[best].name + ' TAKES THE TIKI CUP!';
    }
    setupRace(race.trackIndex, 'single', 0, null);
    race.phase = 'menu';
    camera.x = 1240;
    camera.y = 860;
    camera.zoom = 0.52;
  }
}

function handleEvents(events) {
  for (const event of events) {
    if (event.type === 'banner') {
      race.banner = event.text;
      race.bannerTime = 1.7;
    } else if (event.type === 'sound' && event.kart && event.kart.isPlayer) {
      synth.play(event.name);
    }
  }
}

function stepRace(dt) {
  const events = [];
  const player = race.karts[0];
  if (input.consumeItemPress() && race.phase === 'racing') {
    useItem(player, race, events);
  }
  for (const kart of race.karts) {
    let control;
    if (kart.finished) {
      control = aiControlFor(kart, race.geo, race, dt, events);
      control.throttle = 0.55;
    } else if (kart.isPlayer && !testRace) {
      control = input.drivingControl();
    } else {
      control = aiControlFor(kart, race.geo, race, dt, events);
    }
    const band = kart.isPlayer ? 1
      : rubberBandFactor(kart, player.totalProgress) * DIFFICULTIES[race.difficultyIndex].aiSpeed;
    // Item roulette: the crate draw spins for a beat before the item is live.
    if (kart.rouletteTime > 0) {
      kart.rouletteTime -= dt;
      if (kart.rouletteTime <= 0 && kart.pendingItem) {
        kart.item = kart.pendingItem;
        kart.pendingItem = null;
        if (kart.isPlayer) events.push({ type: 'sound', name: 'pickup', kart });
      }
    }
    updateKartPhysics(kart, control, race.geo, dt, events, band);
    if (kart.magnetTime > 0) kart.magnetTime -= dt;
    if (kart.padCooldown > 0) kart.padCooldown -= dt;
    checkBoostPad(kart, events);
    checkPickups(kart, events);
    if (!kart.finished && kart.totalProgress >= race.totalLaps - 0.006) {
      kart.finished = true;
      kart.finishTime = race.raceTime;
      if (kart.isPlayer) {
        race.banner = 'FINISH!';
        race.bannerTime = 2;
      }
    }
  }
  resolveKartCollisions(race.karts, events);
  updateHazardsAndProjectiles(race, dt, events);
  for (const crate of race.crates) {
    if (!crate.active) {
      crate.respawn -= dt;
      if (crate.respawn <= 0) crate.active = true;
    }
  }
  const prevLap = player.lap;
  updateStandings();
  // Wrong-way: heading against the road tangent at speed.
  const tangent = pointAtFraction(race.geo, player.frac, 0).heading;
  player.wrongWay = player.speed > 45
    && Math.cos(player.heading - tangent) < -0.35 && !player.finished;
  if (player.lap > prevLap && !player.finished) {
    // Split timing: completed lap vs best lap so far.
    const lapTime = race.raceTime - race.lapStartedAt;
    race.lastLap = lapTime;
    race.splitDelta = race.bestLap === null ? null : lapTime - race.bestLap;
    if (race.bestLap === null || lapTime < race.bestLap) race.bestLap = lapTime;
    race.lapStartedAt = race.raceTime;
    race.banner = player.lap >= race.totalLaps ? 'FINAL LAP!' : 'LAP ' + String(player.lap) + '!';
    race.bannerTime = 1.9;
    synth.play('lap');
  }
  handleEvents(events);
  if (player.finished || race.karts.every((k) => k.finished)) {
    finishRace();
  }
}

function checkBoostPad(kart, events) {
  if (kart.padCooldown > 0 || kart.spinTime > 0) return;
  for (const frac of race.geo.def.boostPads) {
    let delta = Math.abs(kart.frac - frac);
    if (delta > 0.5) delta = 1 - delta;
    if (delta < 0.0045 && Math.abs(kart.lateral || 0) < 56 && kart.speed > 60) {
      kart.boostTime = Math.max(kart.boostTime, 1.05);
      kart.boostPower = Math.max(kart.boostPower, 205);
      kart.padCooldown = 1.2;
      if (kart.isPlayer) events.push({ type: 'sound', name: 'boostPad', kart });
      return;
    }
  }
}

function checkPickups(kart, events) {
  if (!kart.item && !kart.pendingItem && kart.itemCooldown <= 0 && kart.spinTime <= 0) {
    for (const crate of race.crates) {
      if (crate.active && Math.hypot(kart.x - crate.x, kart.y - crate.y) < 36) {
        crate.active = false;
        crate.respawn = 6;
        // Roulette first: the draw spins, then the item goes live.
        kart.pendingItem = comebackItemForPosition(kart.position);
        kart.rouletteTime = kart.isPlayer ? 0.9 : 0.45;
        if (kart.isPlayer) events.push({ type: 'sound', name: 'coin', kart });
        break;
      }
    }
  }
  for (const coin of race.coins) {
    if (coin.taken) continue;
    const dist = Math.hypot(kart.x - coin.x, kart.y - coin.y);
    if (kart.magnetTime > 0 && dist < 200 && dist > 4) {
      coin.x += (kart.x - coin.x) / dist * 460 * (1 / 60);
      coin.y += (kart.y - coin.y) / dist * 460 * (1 / 60);
    }
    if (dist < 32) {
      coin.taken = true;
      kart.coins += 1;
      kart.boostTime = Math.max(kart.boostTime, 0.28);
      kart.boostPower = Math.max(kart.boostPower, 55);
      if (kart.isPlayer) events.push({ type: 'sound', name: 'coin', kart });
    }
  }
}

function keyPressed(name) {
  return input.keys.has(name) && !prevKeys.has(name);
}

function handleKeysAndClicks() {
  const click = input.consumeClick();
  if (input.anyGesture) synth.ensureStarted();
  if (keyPressed('m')) synth.toggleMute();
  if (race.phase === 'menu') {
    race.menuHover = null;
    for (const button of menuButtons()) {
      if (input.mouseX >= button.x && input.mouseX <= button.x + button.w
        && input.mouseY >= button.y && input.mouseY <= button.y + button.h) {
        race.menuHover = button.id;
        if (click) {
          if (button.id === 'cup') beginMode('cup', 0);
          else if (button.id === 'difficulty') {
            race.difficultyIndex = (race.difficultyIndex + 1) % DIFFICULTIES.length;
          } else beginMode('single', Number(button.id.slice(5)));
        }
      }
    }
    if (keyPressed('d')) race.difficultyIndex = (race.difficultyIndex + 1) % DIFFICULTIES.length;
    else if (keyPressed('1')) beginMode('single', 0);
    else if (keyPressed('2')) beginMode('single', 1);
    else if (keyPressed('3')) beginMode('single', 2);
    else if (keyPressed('4') || keyPressed('enter')) beginMode('cup', 0);
  } else if (race.phase === 'racing' || race.phase === 'countdown') {
    if (keyPressed('p')) race.paused = !race.paused;
    if (keyPressed('r')) {
      const points = race.mode === 'cup' ? race.cupPoints : null;
      setupRace(race.trackIndex, race.mode, race.cupRace, points);
      startCountdown();
    }
    if (keyPressed('escape')) {
      setupRace(race.trackIndex, 'single', 0, null);
      race.phase = 'menu';
      camera.x = 1240; camera.y = 860; camera.zoom = 0.52;
    }
  } else if (race.phase === 'podium') {
    if (keyPressed('enter') || click) advanceFromPodium();
    else if (keyPressed('escape')) {
      setupRace(race.trackIndex, 'single', 0, null);
      race.phase = 'menu';
      camera.x = 1240; camera.y = 860; camera.zoom = 0.52;
    }
  }
  prevKeys = new Set(input.keys);
}

// ---- Deterministic staging for screenshots: pose the real race, freeze it. ----
function placeKart(kart, frac, lateral, totalProgress, extras) {
  const pose = pointAtFraction(race.geo, frac, lateral);
  kart.x = pose.x;
  kart.y = pose.y;
  kart.heading = pose.heading + (extras && extras.headingOffset ? extras.headingOffset : 0);
  kart.frac = ((frac % 1) + 1) % 1;
  kart.totalProgress = totalProgress;
  kart.lap = Math.max(1, Math.floor(totalProgress) + 1);
  kart.speed = extras && extras.speed ? extras.speed : 380;
  if (extras) Object.assign(kart, extras.state || {});
}

function stageShot(name) {
  race.staging = true;
  race.time = 12.34;
  if (name === 'cover') {
    // Cup race 2 of 3 on the volcano circuit, Legend difficulty, lap 2:
    // points carried over from race 1 (a full 15-12-10-8-6-4-2-1
    // permutation), so the standings column reads real.
    race.difficultyIndex = 2;
    setupRace(1, 'cup', 1, [12, 15, 6, 10, 4, 8, 1, 2]);
    race.phase = 'racing';
    race.raceTime = 74.6;
    race.bestLap = 51.6;
    race.lastLap = 51.6;
    race.splitDelta = -0.8;
    const k = race.karts;
    // Pack spread along the road and across both lanes so every kart and
    // name plate stays separate at the closer cover zoom.
    placeKart(k[3], 0.980, 44, 1.980, { speed: 415, state: { boostTime: 1, boostPower: 180 } });
    placeKart(k[1], 0.968, -52, 1.968, { speed: 405 });
    placeKart(k[0], 0.955, -4, 1.955, {
      speed: 448, headingOffset: 0.16,
      state: {
        drifting: true, driftDir: 1, driftCharge: 1.35, steerVisual: 0.9,
        boostTime: 1, boostPower: 190, item: 'seeker', coins: 7,
      },
    });
    placeKart(k[5], 0.942, 52, 1.942, { speed: 398, state: { shieldTime: 6 } });
    placeKart(k[2], 0.929, -50, 1.929, { speed: 392 });
    placeKart(k[4], 0.916, 16, 1.916, { speed: 388, state: { drifting: true, driftDir: -1, driftCharge: 0.8, steerVisual: -0.8 } });
    placeKart(k[7], 0.903, -44, 1.903, { speed: 380 });
    placeKart(k[6], 0.890, 42, 1.890, { speed: 372 });
    race.banner = 'MINI-TURBO!';
    race.bannerTime = 1.6;
    updateStandings();
    // Close zoom (karts read large) framed north-east of the pack so the
    // gantry, item-crate row and SHORTCUT sign stay in shot clear of the
    // banner and corner HUD panels.
    const p = pointAtFraction(race.geo, 0.975, 0);
    camera.x = p.x + 124;
    camera.y = p.y - 47;
    camera.zoom = 1.5;
  } else if (name === 'grid') {
    // Snow circuit grid: eight karts, countdown lights, grandstand crowd.
    race.difficultyIndex = 2;
    setupRace(2, 'single', 0, null);
    race.phase = 'countdown';
    race.countdownStep = 2;
    race.karts[0].item = null;
    // Close zoom on the paired grid, framed so the gantry, the crate row
    // ahead and the SHORTCUT sign sit left of the countdown lights.
    const p = pointAtFraction(race.geo, 0.0, 0);
    camera.x = p.x + 105;
    camera.y = p.y - 25;
    camera.zoom = 1.32;
  } else if (name === 'items') {
    // Beach circuit item battle, spread wide so every kart and effect reads.
    race.difficultyIndex = 1;
    setupRace(0, 'single', 0, null);
    race.phase = 'racing';
    race.raceTime = 96.2;
    race.bestLap = 49.86;
    race.lastLap = 50.66;
    race.splitDelta = 0.8;
    const k = race.karts;
    placeKart(k[1], 0.474, -34, 1.474, { speed: 420, state: { label: 'CHILI BOOST!', labelTime: 1.4, boostTime: 1, boostPower: 215 } });
    placeKart(k[3], 0.461, 46, 1.461, { speed: 405, state: { starTime: 4 } });
    placeKart(k[0], 0.448, -8, 1.448, {
      speed: 412,
      state: { shieldTime: 7, pendingItem: 'star', rouletteTime: 0.7, coins: 5 },
    });
    placeKart(k[2], 0.435, -52, 1.435, { speed: 60, headingOffset: 0.8, state: { spinTime: 1.1, spinAngle: 2.4, label: 'COCONUT HIT!', labelTime: 1.5 } });
    placeKart(k[5], 0.423, 36, 1.423, { speed: 395, state: { item: 'seeker' } });
    placeKart(k[4], 0.411, -24, 1.411, { speed: 390 });
    placeKart(k[7], 0.399, 48, 1.399, { speed: 382 });
    placeKart(k[6], 0.387, -46, 1.387, { speed: 376 });
    const hazardPose = pointAtFraction(race.geo, 0.441, -42);
    race.hazards.push({ kind: 'coconut', x: hazardPose.x, y: hazardPose.y, owner: 0, armTime: 0, life: 20 });
    const shellPose = pointAtFraction(race.geo, 0.486, -18);
    race.projectiles.push({
      kind: 'seeker', x: shellPose.x, y: shellPose.y,
      heading: shellPose.heading, speed: 520, owner: 5, life: 5,
    });
    race.banner = 'LAP 2!';
    race.bannerTime = 1.6;
    updateStandings();
    const p = pointAtFraction(race.geo, 0.444, 0);
    camera.x = p.x;
    camera.y = p.y;
    camera.zoom = 1.24;
  } else if (name === 'podium') {
    // Cup race 3 of 3 on the snow circuit: cumulative cup points decide it.
    race.difficultyIndex = 2;
    setupRace(2, 'cup', 2, null);
    race.phase = 'podium';
    race.raceTime = 148.4;
    const order = [0, 3, 1, 5, 2, 4, 7, 6];
    const basePoints = [27, 22, 14, 25, 10, 16, 3, 8];
    race.results = order.map((kartIndex, i) => {
      const kart = race.karts[kartIndex];
      kart.finished = true;
      kart.finishTime = 148.4 + i * 2.35;
      kart.position = i + 1;
      kart.steerVisual = 0;
      return kart;
    });
    race.cupPoints = basePoints.map((pts, i) => pts + CUP_POINTS[order.indexOf(i)]);
    race.standings = [...race.results];
    camera.x = 1240;
    camera.y = 860;
    camera.zoom = 0.52;
  }
}

function render() {
  drawWorld(ctx, race, camera, race.time);
  if (race.phase === 'menu') {
    drawMenu(ctx, race, race.time);
    if (race.champion) {
      ctx.fillStyle = 'rgba(10,26,40,0.9)';
      ctx.fillRect(340, 676, 600, 36);
      ctx.fillStyle = '#ffd23f';
      ctx.font = 'bold 22px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(race.champion, 640, 701);
    }
  } else if (race.phase === 'podium') {
    drawPodium(ctx, race, race.time);
  } else {
    drawHud(ctx, race, race.time);
    if (race.phase === 'countdown') drawCountdownLights(ctx, race);
  }
}

let lastTimestamp = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.05, (now - lastTimestamp) / 1000);
  lastTimestamp = now;
  if (race.staging) {
    render();
    return;
  }
  race.time += dt;
  handleKeysAndClicks();
  if (race.bannerTime > 0) race.bannerTime -= dt;
  if (race.phase === 'countdown' && !race.paused) {
    race.countdownTimer += dt;
    const step = Math.min(3, Math.floor(race.countdownTimer / 0.85));
    if (step !== race.countdownStep) {
      race.countdownStep = step;
      synth.play(step >= 3 ? 'go' : 'count');
    }
    if (race.countdownTimer >= 2.55) {
      race.phase = 'racing';
      race.banner = 'GO!';
      race.bannerTime = 1.2;
    }
  } else if (race.phase === 'racing' && !race.paused) {
    race.raceTime += dt;
    const steps = testRace ? 3 : 1;
    for (let i = 0; i < steps; i += 1) {
      if (race.phase !== 'racing') break;
      stepRace(dt);
    }
  }
  // Camera follows the player with a speed look-ahead; menu/podium overview.
  if (race.phase === 'racing' || race.phase === 'countdown') {
    const player = race.karts[0];
    const lookX = player.x + Math.cos(player.heading) * Math.min(150, player.speed * 0.32);
    const lookY = player.y + Math.sin(player.heading) * Math.min(150, player.speed * 0.32);
    const ease = 1 - Math.pow(0.0015, dt);
    camera.x += (lookX - camera.x) * ease;
    camera.y += (lookY - camera.y) * ease;
    camera.zoom += (0.92 - camera.zoom) * ease;
  }
  synth.setEngine(race.karts[0] ? race.karts[0].speed / 420 : 0, race.phase === 'racing');
  render();
}

setupRace(0, 'single', 0, null);
race.phase = 'menu';
camera.x = 1240;
camera.y = 860;
camera.zoom = 0.52;
if (shotName) stageShot(shotName);
else if (testRace) beginMode('single', 0);
requestAnimationFrame(frame);

// Test hook: lets the local Playwright check read race state without pixels.
window.__kart = {
  state() {
    const player = race.karts[0];
    return {
      phase: race.phase,
      mode: race.mode,
      track: race.geo.def.name,
      playerPosition: player.position,
      playerLap: player.lap,
      playerSpeed: Math.round(player.speed),
      playerProgress: Number(player.totalProgress.toFixed(4)),
      playerItem: player.item,
      playerRoulette: player.rouletteTime > 0,
      playerWrongWay: player.wrongWay,
      difficulty: DIFFICULTIES[race.difficultyIndex].name,
      bestLap: race.bestLap,
      splitDelta: race.splitDelta,
      raceTime: Number(race.raceTime.toFixed(2)),
      results: race.results.map((k) => k.name),
      cupPoints: [...race.cupPoints],
    };
  },
};
