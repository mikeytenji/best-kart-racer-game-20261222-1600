// Arcade kart physics: acceleration, steering that tightens with speed,
// off-road slowdown, kart-to-kart bumps, and the drift system — hold drift
// while steering to charge coloured sparks, release for a mini-turbo.

import { nearestRoadPoint, roadHalfWidthAt } from './cup-three-tracks.js';

export const KART_RADIUS = 21;
const BASE_TOP_SPEED = 392;
const ACCEL = 330;
const BRAKE = 460;
const REVERSE_TOP = -110;

export function createKart(rosterEntry, index, slotPose) {
  return {
    index,
    name: rosterEntry.name,
    color: rosterEntry.color,
    dark: rosterEntry.dark,
    helmet: rosterEntry.helmet,
    skill: rosterEntry.skill,
    isPlayer: index === 0,
    x: slotPose.x, y: slotPose.y,
    heading: slotPose.heading,
    speed: 0,
    steerVisual: 0,
    lap: 1,
    frac: 0.994,
    totalProgress: -0.006,
    position: index + 1,
    finished: false,
    finishTime: 0,
    item: null,
    pendingItem: null,
    rouletteTime: 0,
    wrongWay: false,
    itemCooldown: 0,
    boostTime: 0,
    boostPower: 0,
    shieldTime: 0,
    starTime: 0,
    magnetTime: 0,
    padCooldown: 0,
    lateral: 0,
    spinTime: 0,
    spinAngle: 0,
    drifting: false,
    driftDir: 0,
    driftCharge: 0,
    offRoad: false,
    onShortcut: false,
    coins: 0,
    aiLane: 0,
    aiLaneTimer: 0,
    aiItemTimer: 4 + index,
    aiShortcut: false,
    label: '',
    labelTime: 0,
    bumpCooldown: 0,
  };
}

export function topSpeedFor(kart, rubberBand) {
  let top = BASE_TOP_SPEED * (kart.isPlayer ? 1 : kart.skill) * (rubberBand || 1);
  if (kart.boostTime > 0) top += kart.boostPower;
  if (kart.starTime > 0) top += 105;
  if (kart.offRoad && kart.starTime <= 0) top = Math.min(top, 168);
  return top;
}

// Charge tiers are readable at a glance: pale sparks, then blue, then orange.
export function driftSparkTier(kart) {
  if (kart.driftCharge >= 1.15) return 3;
  if (kart.driftCharge >= 0.62) return 2;
  if (kart.driftCharge > 0.08) return 1;
  return 0;
}

export function releaseDriftMiniTurbo(kart, events) {
  const tier = driftSparkTier(kart);
  if (tier >= 2) {
    kart.boostTime = Math.max(kart.boostTime, tier === 3 ? 1.15 : 0.75);
    kart.boostPower = Math.max(kart.boostPower, tier === 3 ? 190 : 150);
    if (kart.isPlayer) events.push({ type: 'banner', text: 'MINI-TURBO!' });
    events.push({ type: 'sound', name: 'turbo', kart });
  } else if (tier === 1) {
    kart.boostTime = Math.max(kart.boostTime, 0.32);
    kart.boostPower = Math.max(kart.boostPower, 95);
  }
  kart.drifting = false;
  kart.driftCharge = 0;
  kart.driftDir = 0;
}

export function spinOutOnce(kart, events, cause) {
  if (kart.shieldTime > 0) {
    kart.shieldTime = 0;
    kart.label = 'SHIELD BLOCKED IT!';
    kart.labelTime = 1.4;
    events.push({ type: 'sound', name: 'shieldPop', kart });
    return false;
  }
  if (kart.starTime > 0 || kart.spinTime > 0) return false;
  kart.spinTime = 1.35;
  kart.spinAngle = 0;
  kart.speed *= 0.22;
  kart.drifting = false;
  kart.driftCharge = 0;
  kart.label = cause || 'SPIN OUT!';
  kart.labelTime = 1.5;
  events.push({ type: 'sound', name: 'spin', kart });
  return true;
}

export function updateKartPhysics(kart, control, geo, dt, events, rubberBand) {
  const near = nearestRoadPoint(geo, kart.x, kart.y, kart.frac);
  kart.lateral = near.lateral;
  kart.offRoad = Math.abs(near.lateral) > roadHalfWidthAt(geo, near) - 6;
  kart.onShortcut = near.onShortcut;
  updateRaceProgress(kart, near.frac);

  if (kart.boostTime > 0) kart.boostTime -= dt;
  if (kart.shieldTime > 0) kart.shieldTime -= dt;
  if (kart.starTime > 0) kart.starTime -= dt;
  if (kart.itemCooldown > 0) kart.itemCooldown -= dt;
  if (kart.labelTime > 0) kart.labelTime -= dt;
  if (kart.bumpCooldown > 0) kart.bumpCooldown -= dt;

  if (kart.spinTime > 0) {
    kart.spinTime -= dt;
    kart.spinAngle += dt * 11;
    kart.speed = approach(kart.speed, 0, 300 * dt);
    moveKart(kart, dt);
    return;
  }

  const top = topSpeedFor(kart, rubberBand);
  if (control.throttle > 0) {
    kart.speed += ACCEL * control.throttle * dt * (kart.speed < top ? 1 : 0.25);
  } else if (control.brake > 0) {
    kart.speed -= (kart.speed > 8 ? BRAKE : ACCEL * 0.55) * control.brake * dt;
  } else {
    kart.speed = approach(kart.speed, 0, 95 * dt);
  }
  const cap = kart.boostTime > 0 || kart.starTime > 0 ? top : Math.min(top, kart.speed);
  if (kart.speed > top) kart.speed = Math.max(top, kart.speed - 260 * dt);
  if (kart.speed < REVERSE_TOP) kart.speed = REVERSE_TOP;
  void cap;

  const speedFactor = Math.min(1, Math.abs(kart.speed) / 210);
  const wantDrift = control.drift && Math.abs(control.steer) > 0.25 && kart.speed > 175 && !kart.offRoad;
  if (wantDrift && !kart.drifting) {
    kart.drifting = true;
    kart.driftDir = Math.sign(control.steer);
    kart.driftCharge = 0;
  }
  if (kart.drifting) {
    if (!control.drift || kart.speed < 120) {
      releaseDriftMiniTurbo(kart, events);
    } else {
      kart.driftCharge += dt * (0.75 + Math.abs(control.steer) * 0.55);
      const driftSteer = kart.driftDir * (0.62 + Math.max(0, control.steer * kart.driftDir) * 0.75);
      kart.heading += driftSteer * 2.05 * speedFactor * dt * Math.sign(kart.speed || 1);
      kart.speed -= 26 * dt;
    }
  }
  if (!kart.drifting) {
    kart.heading += control.steer * 2.35 * speedFactor * dt * Math.sign(kart.speed || 1);
  }
  kart.steerVisual += ((control.steer || 0) - kart.steerVisual) * Math.min(1, dt * 10);
  moveKart(kart, dt);
}

function moveKart(kart, dt) {
  const driftSlip = kart.drifting ? kart.driftDir * 0.34 : 0;
  const moveHeading = kart.heading - driftSlip;
  kart.x += Math.cos(moveHeading) * kart.speed * dt;
  kart.y += Math.sin(moveHeading) * kart.speed * dt;
}

function approach(value, target, step) {
  if (value < target) return Math.min(target, value + step);
  return Math.max(target, value - step);
}

// Lap counting by unwrapping the lap fraction: crossing the line forwards adds
// a lap, reversing over it does not farm progress.
export function updateRaceProgress(kart, frac) {
  let delta = frac - kart.frac;
  if (delta < -0.5) delta += 1;
  if (delta > 0.5) delta -= 1;
  if (Math.abs(delta) < 0.25) kart.totalProgress += delta;
  kart.frac = frac;
  kart.lap = Math.max(1, Math.floor(kart.totalProgress) + 1);
}

export function resolveKartCollisions(karts, events) {
  for (let i = 0; i < karts.length; i += 1) {
    for (let j = i + 1; j < karts.length; j += 1) {
      const a = karts[i];
      const b = karts[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const minDist = KART_RADIUS * 2;
      if (dist === 0 || dist >= minDist) continue;
      const push = (minDist - dist) / 2;
      const ux = dx / dist;
      const uy = dy / dist;
      a.x -= ux * push;
      a.y -= uy * push;
      b.x += ux * push;
      b.y += uy * push;
      const aStar = a.starTime > 0;
      const bStar = b.starTime > 0;
      if (aStar && !bStar) spinOutOnce(b, events, 'STAR HIT!');
      else if (bStar && !aStar) spinOutOnce(a, events, 'STAR HIT!');
      else {
        const avg = (a.speed + b.speed) / 2;
        a.speed = avg - 14;
        b.speed = avg + 6;
        if ((a.isPlayer || b.isPlayer) && a.bumpCooldown <= 0) {
          events.push({ type: 'sound', name: 'bump', kart: a.isPlayer ? a : b });
          a.bumpCooldown = 0.4;
          b.bumpCooldown = 0.4;
        }
      }
    }
  }
}
