// Cup of three hand-built circuits: each track is a closed spline with a narrow
// shortcut branch that cuts one corner complex, plus boost pads, item-crate rows
// and coins placed by lap fraction. Geometry helpers map any world point back to
// race progress so laps, standings and the minimap all agree.

export const CUP_POINTS = [15, 12, 10, 8, 6, 4, 2, 1];
export const TOTAL_LAPS = 3;
export const TRACK_WIDTH = 168;
export const SHORTCUT_WIDTH = 92;

export const ROSTER = [
  { name: 'YOU',     color: '#e63b2e', dark: '#8f1d14', helmet: '#ffd23f', skill: 1.00 },
  { name: 'PIPPA',   color: '#2e7de6', dark: '#174a8f', helmet: '#ffffff', skill: 0.985 },
  { name: 'BANJO',   color: '#f2a007', dark: '#9c6503', helmet: '#3b2d16', skill: 0.975 },
  { name: 'MINTY',   color: '#21b573', dark: '#116b43', helmet: '#eafff3', skill: 0.99 },
  { name: 'VIOLET',  color: '#8b46c7', dark: '#552578', helmet: '#ffd6f2', skill: 0.97 },
  { name: 'COCO',    color: '#ff6fa5', dark: '#a63a63', helmet: '#fff3f8', skill: 0.98 },
  { name: 'SLATE',   color: '#5b6b7c', dark: '#333f4c', helmet: '#ffd23f', skill: 0.965 },
  { name: 'LIME',    color: '#9acd1e', dark: '#5d7d0e', helmet: '#20300a', skill: 0.972 },
];

// Control points are listed in driving order. shortcutFrom/shortcutTo are lap
// fractions; shortcutMid is the inside point the branch bends through, so the
// branch is visibly shorter than the road it replaces but much narrower.
export const TRACKS = [
  {
    id: 'palm-bay', name: 'Palm Bay Circuit', theme: 'beach',
    grass: '#2e9e57', grassDark: '#278a4b', road: '#3d4450', roadEdge: '#f4f1e6',
    water: '#2fb7c9', sand: '#f2dd9b', decor: 'palm',
    points: [
      [620, 1180], [430, 820], [560, 470], [980, 330], [1450, 360], [1880, 520],
      [2040, 900], [1860, 1240], [1400, 1400], [950, 1360],
    ],
    shortcutFrom: 0.055, shortcutTo: 0.315, shortcutMid: [1010, 640],
    boostPads: [0.965, 0.42, 0.68, 0.86],
    crateRows: [0.035, 0.38, 0.60, 0.80],
    coinArcs: [0.12, 0.50, 0.74, 0.92],
  },
  {
    id: 'cinder-cone', name: 'Cinder Cone Speedway', theme: 'volcano',
    grass: '#4a3b33', grassDark: '#3e312b', road: '#2c2c34', roadEdge: '#ffb347',
    water: '#e6531e', sand: '#6e5546', decor: 'rock',
    points: [
      [700, 1250], [420, 900], [520, 520], [950, 360], [1300, 560], [1650, 380],
      [2000, 620], [1980, 1050], [1600, 1330], [1100, 1420],
    ],
    shortcutFrom: 0.36, shortcutTo: 0.60, shortcutMid: [1500, 820],
    boostPads: [0.97, 0.22, 0.66, 0.85],
    crateRows: [0.04, 0.30, 0.72, 0.90],
    coinArcs: [0.15, 0.48, 0.78, 0.94],
  },
  {
    id: 'frostbite', name: 'Frostbite Falls GP', theme: 'snow',
    grass: '#cfe8f2', grassDark: '#b9d9e8', road: '#46586b', roadEdge: '#ffffff',
    water: '#7fc4de', sand: '#eef7fb', decor: 'pine',
    points: [
      [650, 1200], [400, 780], [700, 430], [1150, 300], [1520, 520], [1900, 430],
      [2080, 830], [1800, 1220], [1350, 1410], [920, 1330],
    ],
    shortcutFrom: 0.58, shortcutTo: 0.82, shortcutMid: [1480, 1010],
    boostPads: [0.965, 0.18, 0.45, 0.88],
    crateRows: [0.035, 0.26, 0.52, 0.93],
    coinArcs: [0.10, 0.34, 0.70, 0.90],
  },
];

function catmullRomClosed(points, samplesPerSpan) {
  const out = [];
  const n = points.length;
  for (let i = 0; i < n; i += 1) {
    const p0 = points[(i - 1 + n) % n];
    const p1 = points[i];
    const p2 = points[(i + 1) % n];
    const p3 = points[(i + 2) % n];
    for (let s = 0; s < samplesPerSpan; s += 1) {
      const t = s / samplesPerSpan;
      const t2 = t * t;
      const t3 = t2 * t;
      const x = 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t
        + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2
        + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
      const y = 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t
        + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2
        + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
      out.push({ x, y });
    }
  }
  return out;
}

function withTangents(samples) {
  const n = samples.length;
  let length = 0;
  for (let i = 0; i < n; i += 1) {
    const a = samples[i];
    const b = samples[(i + 1) % n];
    const prev = samples[(i - 1 + n) % n];
    const dx = b.x - prev.x;
    const dy = b.y - prev.y;
    const m = Math.hypot(dx, dy) || 1;
    a.tx = dx / m;
    a.ty = dy / m;
    a.nx = -a.ty;
    a.ny = a.tx;
    a.seg = Math.hypot(b.x - a.x, b.y - a.y);
    a.dist = length;
    length += a.seg;
  }
  return length;
}

export function buildTrackGeometry(def) {
  const samples = catmullRomClosed(def.points, 44);
  const length = withTangents(samples);
  const fromIdx = Math.floor(def.shortcutFrom * samples.length);
  const toIdx = Math.floor(def.shortcutTo * samples.length);
  const a = samples[fromIdx];
  const b = samples[toIdx];
  const mid = { x: def.shortcutMid[0], y: def.shortcutMid[1] };
  const branch = [];
  const branchSteps = 60;
  for (let i = 0; i <= branchSteps; i += 1) {
    const t = i / branchSteps;
    const u = 1 - t;
    branch.push({
      x: u * u * a.x + 2 * u * t * mid.x + t * t * b.x,
      y: u * u * a.y + 2 * u * t * mid.y + t * t * b.y,
      t,
    });
  }
  for (let i = 0; i < branch.length; i += 1) {
    const p = branch[i];
    const q = branch[Math.min(i + 1, branch.length - 1)];
    const r = branch[Math.max(i - 1, 0)];
    const dx = q.x - r.x;
    const dy = q.y - r.y;
    const m = Math.hypot(dx, dy) || 1;
    p.tx = dx / m;
    p.ty = dy / m;
    p.nx = -p.ty;
    p.ny = p.tx;
  }
  const bounds = { minX: 1e9, minY: 1e9, maxX: -1e9, maxY: -1e9 };
  for (const p of samples) {
    bounds.minX = Math.min(bounds.minX, p.x);
    bounds.minY = Math.min(bounds.minY, p.y);
    bounds.maxX = Math.max(bounds.maxX, p.x);
    bounds.maxY = Math.max(bounds.maxY, p.y);
  }
  return {
    def, samples, length, branch, fromIdx, toIdx, bounds,
    fromFrac: def.shortcutFrom, toFrac: def.shortcutTo,
  };
}

export function pointAtFraction(geo, frac, lateral) {
  const n = geo.samples.length;
  const wrapped = ((frac % 1) + 1) % 1;
  const f = wrapped * n;
  const i = Math.floor(f) % n;
  const j = (i + 1) % n;
  const t = f - Math.floor(f);
  const a = geo.samples[i];
  const b = geo.samples[j];
  return {
    x: a.x + (b.x - a.x) * t + a.nx * (lateral || 0),
    y: a.y + (b.y - a.y) * t + a.ny * (lateral || 0),
    tx: a.tx, ty: a.ty, nx: a.nx, ny: a.ny,
    heading: Math.atan2(a.ty, a.tx),
  };
}

export function branchPointAt(geo, t, lateral) {
  const f = Math.max(0, Math.min(1, t)) * (geo.branch.length - 1);
  const i = Math.min(Math.floor(f), geo.branch.length - 2);
  const u = f - i;
  const a = geo.branch[i];
  const b = geo.branch[i + 1];
  return {
    x: a.x + (b.x - a.x) * u + a.nx * (lateral || 0),
    y: a.y + (b.y - a.y) * u + a.ny * (lateral || 0),
    tx: a.tx, ty: a.ty, nx: a.nx, ny: a.ny,
    heading: Math.atan2(a.ty, a.tx),
  };
}

// Nearest point on the road network. Returns lap fraction, lateral offset and
// whether the kart is on the shortcut branch (whose progress is interpolated
// between the branch entry and exit fractions).
export function nearestRoadPoint(geo, x, y, hintFrac) {
  const n = geo.samples.length;
  let best = null;
  const consider = (idx) => {
    const p = geo.samples[((idx % n) + n) % n];
    const dx = x - p.x;
    const dy = y - p.y;
    const d2 = dx * dx + dy * dy;
    if (!best || d2 < best.d2) {
      best = { d2, frac: (((idx % n) + n) % n) / n, lateral: dx * p.nx + dy * p.ny, onShortcut: false };
    }
  };
  if (typeof hintFrac === 'number') {
    const center = Math.round(hintFrac * n);
    for (let k = -70; k <= 70; k += 2) consider(center + k);
    for (let k = -4; k <= 4; k += 1) consider(Math.round(best.frac * n) + k);
  } else {
    for (let i = 0; i < n; i += 2) consider(i);
  }
  let branchBest = null;
  for (let i = 0; i < geo.branch.length; i += 1) {
    const p = geo.branch[i];
    const dx = x - p.x;
    const dy = y - p.y;
    const d2 = dx * dx + dy * dy;
    if (!branchBest || d2 < branchBest.d2) {
      branchBest = {
        d2,
        frac: geo.fromFrac + (geo.toFrac - geo.fromFrac) * p.t,
        lateral: dx * p.nx + dy * p.ny,
        onShortcut: true,
        branchT: p.t,
      };
    }
  }
  // Prefer the branch only when clearly closer, so the main road wins ties at
  // the merge points and progress never jumps backwards at the fork.
  if (branchBest && branchBest.d2 < best.d2 * 0.82) return branchBest;
  return best;
}

export function roadHalfWidthAt(geo, near) {
  return near && near.onShortcut ? SHORTCUT_WIDTH / 2 : TRACK_WIDTH / 2;
}

export function makeDecorations(geo, seed) {
  let s = seed * 7919 + 13;
  const rand = () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
  const decor = [];
  const { bounds } = geo;
  for (let tries = 0; tries < 900 && decor.length < 150; tries += 1) {
    const x = bounds.minX - 260 + rand() * (bounds.maxX - bounds.minX + 520);
    const y = bounds.minY - 260 + rand() * (bounds.maxY - bounds.minY + 520);
    const near = nearestRoadPoint(geo, x, y);
    if (Math.sqrt(near.d2) < TRACK_WIDTH / 2 + 46) continue;
    decor.push({ x, y, kind: rand(), size: 0.75 + rand() * 0.8, rot: rand() * Math.PI * 2 });
  }
  return decor;
}

export function gridSlotPosition(geo, slot) {
  // Two columns behind the start line; slot 0 is pole, player starts 4th.
  const row = Math.floor(slot / 2);
  const col = slot % 2;
  const frac = 1 - (row * 0.0135 + 0.019);
  return pointAtFraction(geo, frac, col === 0 ? -38 : 38);
}
