export const STORE_NAME = 'TIRO MART';
export const TOTAL_RACKS = 12;
export const ROWS_PER_SIDE = 4;
export const SIDES_PER_RACK = 2;
export const TOTAL_SHELF_ROWS = 96;
export const TOTAL_PRODUCTS = 80;
export const CUSTOMER_SPAWN_INTERVAL = 10;

export const EYE_HEIGHT = 1.4;
export const PLAYER_RADIUS = 0.42;
export const MAX_PLAYER_SUPPLY = 8;

export const LEVELS = [
  { level: 1, label: 'LEVEL 1', targetCustomers: 10, spawnInterval: 10, itemsMin: 2, itemsMax: 3, unlockLabel: 'Level 2 (Stocker Robot)' },
  { level: 2, label: 'LEVEL 2', targetCustomers: 15, spawnInterval: 10, itemsMin: 3, itemsMax: 4, unlockLabel: 'Level 3 (Auto-Biller)' },
  { level: 3, label: 'LEVEL 3', targetCustomers: 20, spawnInterval: 10, itemsMin: 3, itemsMax: 4, unlockLabel: 'Grand Champion' },
];

export const FLOOR = {
  width: 30,
  depth: 26,
  halfW: 15,
  halfD: 13,
  ceilingH: 4.6,
  backWallH: 4.6,
  sideWallH: 4.6,
  wallThickness: 0.45,
};

export const ENTRANCE = {
  centerX: -1.5,
  width: 6.4,
  spawn: { x: -0.2, z: -12.0 },
  exitTarget: { x: -2.8, z: -12.3 },
};

// Front-left Billing / Checkout Counter positioned flush against the left wall
// beside the Entrance with 4 spaced customer queue slots.
export const CHECKOUT = {
  x: -12.75,
  y: 0,
  z: -6.4,
  w: 4.2,
  h: 1.05,
  d: 7.2,
  queueSlots: [
    { x: -9.1, z: -8.2 },
    { x: -9.1, z: -6.4 },
    { x: -9.1, z: -4.6 },
    { x: -9.1, z: -2.8 },
  ],
  billerBotPos: { x: -12.4, z: -6.2 },
  billingStandZone: { x: -9.8, z: -6.4, radius: 3.5 },
};

// Connected physical supply stations shared across the store loop.
export const QUICK_SUPPLY_PAD = { x: -11.4, z: -11.3, radius: 1.45, label: 'Quick Supply' };
export const SUPPLY_DOCK = { x: -12.2, z: 9.8, radius: 1.8, label: 'Supply Dock' };

// Player Service Robot starts beside the Billing Counter, Quick Supply Pad, and Entrance.
export const PLAYER_START = {
  x: -8.6,
  y: EYE_HEIGHT,
  z: -10.2,
  yaw: -2.42,
  pitch: -0.04,
};

export const STOCKER_ROBOT_HOME = { x: -12.2, z: 9.8 };

export const AISLE_X = {
  left: -8.6,
  center: -0.5,
  produce: 7.6,
};

export const AISLE_Z = {
  back: -10.8,
  upperMid: -3.5,
  lowerMid: 3.5,
  front: 10.6,
};

export const PRODUCE_CROSS_Z = [-10.8, -7.2, -3.6, 0.0, 3.6, 7.2, 10.6];

export const RACK_LAYOUT = {
  F1: { id: 'F1', x: -4.5, z: -7.0, w: 5.0, h: 2.35, d: 2.2, isProduce: false, column: 0 },
  S1: { id: 'S1', x: -4.5, z: 0.0, w: 5.0, h: 2.35, d: 2.2, isProduce: false, column: 0 },
  K1: { id: 'K1', x: -4.5, z: 7.0, w: 5.0, h: 2.35, d: 2.2, isProduce: false, column: 0 },
  F2: { id: 'F2', x: 3.5, z: -7.0, w: 5.0, h: 2.35, d: 2.2, isProduce: false, column: 1 },
  D1: { id: 'D1', x: 3.5, z: 0.0, w: 5.0, h: 2.35, d: 2.2, isProduce: false, column: 1 },
  K2: { id: 'K2', x: 3.5, z: 7.0, w: 5.0, h: 2.35, d: 2.2, isProduce: false, column: 1 },
  V1: { id: 'V1', x: 11.6, z: -9.0, w: 4.8, h: 1.95, d: 1.6, isProduce: true, column: 2 },
  V2: { id: 'V2', x: 11.6, z: -5.4, w: 4.8, h: 1.95, d: 1.6, isProduce: true, column: 2 },
  V3: { id: 'V3', x: 11.6, z: -1.8, w: 4.8, h: 1.95, d: 1.6, isProduce: true, column: 2 },
  V4: { id: 'V4', x: 11.6, z: 1.8, w: 4.8, h: 1.95, d: 1.6, isProduce: true, column: 2 },
  V5: { id: 'V5', x: 11.6, z: 5.4, w: 4.8, h: 1.95, d: 1.6, isProduce: true, column: 2 },
  V6: { id: 'V6', x: 11.6, z: 9.0, w: 4.8, h: 1.95, d: 1.6, isProduce: true, column: 2 },
};

export const CLEANING_PATROL_WAYPOINTS = [
  { x: 7.6, z: 10.6 },
  { x: 7.6, z: 3.5 },
  { x: 7.6, z: -3.5 },
  { x: 7.6, z: -10.8 },
  { x: -0.5, z: -10.8 },
  { x: -0.5, z: -3.5 },
  { x: -0.5, z: 3.5 },
  { x: -0.5, z: 10.6 },
  { x: -8.6, z: 10.6 },
  { x: -8.6, z: 3.5 },
  { x: -8.6, z: -3.5 },
  { x: -8.6, z: -10.8 },
  { x: -0.5, z: -10.8 },
  { x: -0.5, z: 10.6 },
];

export const SPILL_SPOTS = [
  { x: -8.6, z: 0.8 },
  { x: -8.6, z: 6.2 },
  { x: -0.5, z: -5.0 },
  { x: -0.5, z: 1.8 },
  { x: -0.5, z: 8.6 },
  { x: 7.6, z: -4.2 },
  { x: 7.6, z: 2.2 },
  { x: 7.6, z: 8.8 },
];

export const OVERHEAD_SIGNS = [
  { text: 'FRUIT', x: -4.5, y: 3.55, z: -7.0, w: 2.6, bg: '#47308f', accent: '#ffc72e' },
  { text: 'SNACKS', x: -4.5, y: 3.55, z: 0.0, w: 2.6, bg: '#383d94', accent: '#ff7a33' },
  { text: 'KITCHEN', x: -4.5, y: 3.55, z: 7.0, w: 2.6, bg: '#473385', accent: '#f5b842' },
  { text: 'FRUIT', x: 3.5, y: 3.55, z: -7.0, w: 2.6, bg: '#47308f', accent: '#ffc72e' },
  { text: 'DRINKS', x: 3.5, y: 3.55, z: 0.0, w: 2.6, bg: '#244da6', accent: '#47c7ff' },
  { text: 'SPICES & OIL', x: 3.5, y: 3.55, z: 7.0, w: 3.1, bg: '#473385', accent: '#f5b842' },
  { text: 'PRODUCE (V1–V6)', x: 11.6, y: 3.55, z: -3.6, w: 3.4, bg: '#24753d', accent: '#8ae657' },
];

export function getStaticColliders() {
  const list = [
    {
      id: 'CHECKOUT',
      x1: CHECKOUT.x - CHECKOUT.w * 0.5,
      x2: CHECKOUT.x + CHECKOUT.w * 0.5,
      z1: CHECKOUT.z - CHECKOUT.d * 0.5,
      z2: CHECKOUT.z + CHECKOUT.d * 0.5,
    },
  ];
  for (const r of Object.values(RACK_LAYOUT)) {
    list.push({
      id: r.id,
      x1: r.x - r.w * 0.5,
      x2: r.x + r.w * 0.5,
      z1: r.z - r.d * 0.5,
      z2: r.z + r.d * 0.5,
    });
  }
  return list;
}

export function getRackApproachPoint(rackId, side = 'A') {
  const r = RACK_LAYOUT[rackId];
  const dirZ = side === 'A' ? 1 : -1;
  const clearance = r.isProduce ? 1.0 : 1.25;
  const targetZ = Math.max(-FLOOR.halfD + 1.0, Math.min(FLOOR.halfD - 1.0, r.z + dirZ * (r.d * 0.5 + clearance)));
  return { x: r.x, z: targetZ };
}

function nearestCorridorX(x) {
  const candidates = [AISLE_X.left, AISLE_X.center, AISLE_X.produce];
  let best = candidates[0];
  let bestD = Math.abs(x - best);
  for (const c of candidates) {
    const d = Math.abs(x - c);
    if (d < bestD) { bestD = d; best = c; }
  }
  return best;
}

function nearestCrossZ(z, isProduceZone) {
  const candidates = isProduceZone ? PRODUCE_CROSS_Z : [AISLE_Z.back, AISLE_Z.upperMid, AISLE_Z.lowerMid, AISLE_Z.front];
  let best = candidates[0];
  let bestD = Math.abs(z - best);
  for (const c of candidates) {
    const d = Math.abs(z - c);
    if (d < bestD) { bestD = d; best = c; }
  }
  return best;
}

function segmentClear(a, b, pad = 0.25) {
  const obs = getStaticColliders();
  const dist = Math.hypot(b.x - a.x, b.z - a.z);
  const steps = Math.max(2, Math.ceil(dist / 0.35));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const px = a.x + (b.x - a.x) * t;
    const pz = a.z + (b.z - a.z) * t;
    for (const o of obs) {
      if (px > o.x1 - pad && px < o.x2 + pad && pz > o.z1 - pad && pz < o.z2 + pad) {
        return false;
      }
    }
  }
  return true;
}

function dedupePath(startPos, pts) {
  const out = [];
  let prev = { x: startPos.x, z: startPos.z };
  for (const p of pts) {
    if (Math.hypot(p.x - prev.x, p.z - prev.z) > 0.18) {
      out.push({ x: p.x, z: p.z });
      prev = p;
    }
  }
  return out;
}

export function computePath(fromPos, toPos) {
  const start = { x: fromPos.x, z: fromPos.z };
  const goal = { x: toPos.x, z: toPos.z };

  if (segmentClear(start, goal, 0.32)) {
    return dedupePath(start, [goal]);
  }

  const startIsProd = start.x > 8.8;
  const goalIsProd = goal.x > 8.8;

  const startCrossZ = nearestCrossZ(start.z, startIsProd);
  const goalCrossZ = nearestCrossZ(goal.z, goalIsProd);

  const startCorridorX = startIsProd ? AISLE_X.produce : (start.x < -7.2 ? AISLE_X.left : nearestCorridorX(start.x));
  const goalCorridorX = goalIsProd ? AISLE_X.produce : (goal.x < -7.2 ? AISLE_X.left : nearestCorridorX(goal.x));

  const pts = [];
  if (Math.abs(start.x - startCorridorX) > 0.25 && !segmentClear(start, { x: startCorridorX, z: start.z }, 0.25)) {
    pts.push({ x: start.x, z: startCrossZ });
  }
  pts.push({ x: startCorridorX, z: pts.length ? startCrossZ : start.z });

  if (Math.abs(startCorridorX - goalCorridorX) > 0.25) {
    const candidateCross = [AISLE_Z.back, AISLE_Z.upperMid, AISLE_Z.lowerMid, AISLE_Z.front];
    let bestBridgeZ = candidateCross[0];
    let bestCost = Infinity;
    const curZ = pts[pts.length - 1].z;
    for (const bz of candidateCross) {
      if (segmentClear({ x: startCorridorX, z: bz }, { x: goalCorridorX, z: bz }, 0.25)) {
        const cost = Math.abs(curZ - bz) + Math.abs(goalCrossZ - bz);
        if (cost < bestCost) {
          bestCost = cost;
          bestBridgeZ = bz;
        }
      }
    }
    pts.push({ x: startCorridorX, z: bestBridgeZ });
    pts.push({ x: goalCorridorX, z: bestBridgeZ });
  }

  const goalApproachZ = segmentClear({ x: goalCorridorX, z: goal.z }, goal, 0.25) ? goal.z : goalCrossZ;
  pts.push({ x: goalCorridorX, z: goalApproachZ });
  if (Math.abs(goalApproachZ - goal.z) > 0.2) {
    pts.push({ x: goal.x, z: goalApproachZ });
  }
  pts.push(goal);

  return dedupePath(start, pts);
}
