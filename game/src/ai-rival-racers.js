// Rival AI: follow a racing line with a personal lane offset, brake for sharp
// bends, drift through long corners, sometimes take the shortcut branch, and
// use comeback items. Light rubber-banding keeps the pack honest without
// teleporting anyone. Three difficulty tiers (Rookie / Pro / Legend, D in the
// menu) scale rival top speed, shortcut gambles and item aggression.

import { pointAtFraction, branchPointAt } from './cup-three-tracks.js';
import { useItem } from './items-comeback-six.js';

export const DIFFICULTIES = [
  { name: 'Rookie', aiSpeed: 0.94, itemDelay: 9, shortcutBoost: -0.18 },
  { name: 'Pro', aiSpeed: 1.0, itemDelay: 6, shortcutBoost: 0 },
  { name: 'Legend', aiSpeed: 1.045, itemDelay: 3.5, shortcutBoost: 0.18 },
];

export function rubberBandFactor(kart, playerProgress) {
  if (kart.isPlayer) return 1;
  const gap = kart.totalProgress - playerProgress;
  if (gap > 0.16) return 0.955;
  if (gap > 0.07) return 0.982;
  if (gap < -0.16) return 1.045;
  if (gap < -0.07) return 1.02;
  return 1;
}

export function takeShortcutBranch(kart, geo, random, difficulty) {
  // Decided once per lap as the fork approaches: bold rivals dive in, and a
  // rival who is behind gambles more often. Legend rivals gamble hardest.
  const nearFork = kart.frac > geo.fromFrac - 0.035 && kart.frac < geo.fromFrac + 0.01;
  if (!nearFork) return kart.aiShortcut;
  if (kart.shortcutLapDecided === kart.lap) return kart.aiShortcut;
  kart.shortcutLapDecided = kart.lap;
  const gamble = (kart.position >= 6 ? 0.62 : 0.34) + (difficulty ? difficulty.shortcutBoost : 0);
  kart.aiShortcut = (random ? random() : Math.random()) < gamble;
  return kart.aiShortcut;
}

function angleDelta(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export function aiControlFor(kart, geo, race, dt, events) {
  kart.aiLaneTimer -= dt;
  if (kart.aiLaneTimer <= 0) {
    kart.aiLaneTimer = 2.2 + Math.random() * 2.6;
    kart.aiLane = (Math.random() * 2 - 1) * 44;
  }
  const difficulty = DIFFICULTIES[race.difficultyIndex === undefined ? 1 : race.difficultyIndex];
  takeShortcutBranch(kart, geo, null, difficulty);
  const onBranch = kart.onShortcut && kart.aiShortcut;
  let target;
  if (onBranch) {
    const t = (kart.frac - geo.fromFrac) / Math.max(0.001, geo.toFrac - geo.fromFrac);
    target = branchPointAt(geo, Math.min(1, t + 0.16), kart.aiLane * 0.35);
  } else if (kart.aiShortcut && kart.frac > geo.fromFrac - 0.05 && kart.frac < geo.fromFrac + 0.02) {
    target = branchPointAt(geo, 0.1, 0);
  } else {
    const lookAhead = 0.014 + Math.abs(kart.speed) / geo.length * 0.55;
    target = pointAtFraction(geo, kart.frac + lookAhead, kart.aiLane);
  }
  const want = Math.atan2(target.y - kart.y, target.x - kart.x);
  const turn = angleDelta(want, kart.heading);
  const steer = Math.max(-1, Math.min(1, turn * 2.1));

  // Bend sharpness ahead decides throttle: full send on straights, lift and
  // drift through sweepers, brake only for the tightest turns.
  const aheadA = pointAtFraction(geo, kart.frac + 0.02, 0);
  const aheadB = pointAtFraction(geo, kart.frac + 0.055, 0);
  const bend = Math.abs(angleDelta(aheadB.heading, aheadA.heading));
  let throttle = 1;
  let brake = 0;
  if (bend > 1.05 && kart.speed > 285) { throttle = 0.25; brake = 0.7; }
  else if (bend > 0.72 && kart.speed > 330) throttle = 0.45;
  const drift = bend > 0.5 && bend < 1.25 && kart.speed > 250 && Math.abs(steer) > 0.4;

  kart.aiItemTimer -= dt;
  if (kart.item && kart.aiItemTimer <= 0 && race.phase === 'racing') {
    useItem(kart, race, events);
    kart.aiItemTimer = difficulty.itemDelay + Math.random() * 5;
  }
  return { throttle, brake, steer, drift };
}
