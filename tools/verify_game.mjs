import assert from 'node:assert/strict';
import {
  CHECKOUT,
  CLEANING_PATROL_WAYPOINTS,
  CUSTOMER_SPAWN_INTERVAL,
  ENTRANCE,
  EYE_HEIGHT,
  FLOOR,
  LEVELS,
  MAX_PLAYER_SUPPLY,
  PLAYER_RADIUS,
  PLAYER_START,
  QUICK_SUPPLY_PAD,
  RACK_LAYOUT,
  SUPPLY_DOCK,
  computePath,
  getRackApproachPoint,
  getStaticColliders,
} from '../src/data/gameConfig.js';
import { PRODUCTS, RACK_ORDER, getTotalShelfRows } from '../src/data/productCatalog.js';
import { isPositionBlocked, resolveCircleCollisions } from '../src/physics/collision.js';

const EXPECTED_BY_RACK = {
  V1: ['Potato', 'Onion', 'Tomato', 'Garlic'],
  V2: ['Carrot', 'Beetroot', 'Radish', 'Ginger'],
  V3: ['Brinjal', 'Okra', 'Green beans'],
  V4: ['Cabbage', 'Cauliflower', 'Broccoli'],
  V5: ['Cucumber', 'Bottle gourd', 'Bitter gourd'],
  V6: ['Capsicum', 'Green chilli', 'Spinach'],
  F1: ['Apple', 'Banana', 'Orange', 'Mango', 'Guava', 'Papaya', 'Pineapple', 'Watermelon', 'Grapes', 'Pomegranate'],
  F2: ['Kiwi', 'Pear', 'Strawberry', 'Muskmelon', 'Chikoo', 'Dragon fruit', 'Peach', 'Plum', 'Lemon', 'Sweet lime'],
  S1: ['Chips', 'Popcorn', 'Biscuits', 'Cookies', 'Namkeen', 'Crackers', 'Chocolate', 'Wafers', 'Nuts', 'Murukku'],
  D1: ['Mineral water', 'Cola', 'Lemon soda', 'Orange juice', 'Mango juice', 'Apple juice', 'Milk', 'Cold coffee', 'Iced tea', 'Coconut water'],
  K1: ['Rice', 'Wheat flour', 'Maida', 'Rava', 'Sugar', 'Salt', 'Toor dal', 'Moong dal', 'Urad dal', 'Chana dal'],
  K2: ['Turmeric powder', 'Chilli powder', 'Coriander powder', 'Cumin', 'Black pepper', 'Garam masala', 'Mustard seeds', 'Cardamom', 'Cooking oil', 'Ghee'],
};

function pointToBoxDist(px, pz, b) {
  const dx = Math.max(b.x1 - px, 0, px - b.x2);
  const dz = Math.max(b.z1 - pz, 0, pz - b.z2);
  return Math.hypot(dx, dz);
}

// 1. Levels & first-person eye height
assert.equal(EYE_HEIGHT, 1.4, 'Robot eye height must be 1.4m');
assert.equal(LEVELS[0].targetCustomers, 10, 'Level 1 target must be 10');
assert.equal(LEVELS[1].targetCustomers, 15, 'Level 2 target must be 15');
assert.equal(LEVELS[2].targetCustomers, 20, 'Level 3 target must be 20');
assert.equal(CUSTOMER_SPAWN_INTERVAL, 10, 'Spawn interval must be 10s');

// 2. Exact 12 racks, 96 rows, 80 products
assert.equal(RACK_ORDER.length, 12, 'Must have 12 racks');
assert.equal(PRODUCTS.length, 80, 'Must have 80 unique products');
assert.equal(getTotalShelfRows(), 96, 'Must have 96 shelf rows');

const seen = new Set();
const byRack = {};
for (const p of PRODUCTS) {
  assert.ok(!seen.has(p.name), `Duplicate product: ${p.name}`);
  seen.add(p.name);
  (byRack[p.rack] ||= []).push(p.name);
}
for (const [rid, expected] of Object.entries(EXPECTED_BY_RACK)) {
  const act = new Set((byRack[rid] || []).map((x) => x.toLowerCase()));
  const exp = new Set(expected.map((x) => x.toLowerCase()));
  assert.deepEqual(act, exp, `Mismatch on rack ${rid}`);
}

// 3. Static colliders & spawn clearance
const colliders = getStaticColliders();
for (const c of colliders) {
  const padX = c.id === 'CHECKOUT' ? 0.05 : 0.2;
  assert.ok(c.x1 >= -FLOOR.halfW + padX && c.x2 <= FLOOR.halfW - 0.2, `${c.id} out of X bounds`);
  assert.ok(c.z1 >= -FLOOR.halfD + 0.2 && c.z2 <= FLOOR.halfD - 0.2, `${c.id} out of Z bounds`);
}
for (let i = 0; i < colliders.length; i++) {
  for (let j = i + 1; j < colliders.length; j++) {
    const a = colliders[i], b = colliders[j];
    const ox = Math.min(a.x2, b.x2) - Math.max(a.x1, b.x1);
    const oz = Math.min(a.z2, b.z2) - Math.max(a.z1, b.z1);
    assert.ok(!(ox > 0 && oz > 0), `Overlap between ${a.id} and ${b.id}`);
  }
}

assert.equal(MAX_PLAYER_SUPPLY, 8, 'Player cargo supply max must be 8');
assert.equal(CHECKOUT.queueSlots.length, 4, 'Must have 4 spaced checkout queue slots');
assert.ok(!isPositionBlocked(PLAYER_START.x, PLAYER_START.z, PLAYER_RADIUS, colliders, FLOOR.halfW, FLOOR.halfD), 'PLAYER_START must be unobstructed');
assert.ok(!isPositionBlocked(QUICK_SUPPLY_PAD.x, QUICK_SUPPLY_PAD.z, PLAYER_RADIUS, colliders, FLOOR.halfW, FLOOR.halfD), 'QUICK_SUPPLY_PAD must be unobstructed');
assert.ok(!isPositionBlocked(SUPPLY_DOCK.x, SUPPLY_DOCK.z, PLAYER_RADIUS, colliders, FLOOR.halfW, FLOOR.halfD), 'SUPPLY_DOCK must be unobstructed');
for (let qi = 0; qi < CHECKOUT.queueSlots.length; qi++) {
  const qs = CHECKOUT.queueSlots[qi];
  assert.ok(!isPositionBlocked(qs.x, qs.z, PLAYER_RADIUS, colliders, FLOOR.halfW, FLOOR.halfD), `Queue slot ${qi} must be unobstructed`);
}

// Verify player starts beside Billing Counter and Entrance
assert.ok(Math.hypot(PLAYER_START.x - CHECKOUT.x, PLAYER_START.z - CHECKOUT.z) < 6.0, 'Player must start beside Billing Counter');
assert.ok(Math.hypot(PLAYER_START.x - ENTRANCE.spawn.x, PLAYER_START.z - ENTRANCE.spawn.z) < 10.0, 'Player must start near Entrance');

// 4. Collision unit tests (cannot walk through racks, counter, or walls)
const pWall = { x: -20, z: -20 };
resolveCircleCollisions(pWall, PLAYER_RADIUS, colliders, FLOOR.halfW, FLOOR.halfD);
assert.ok(pWall.x >= -FLOOR.halfW + PLAYER_RADIUS - 0.001 && pWall.z >= -FLOOR.halfD + PLAYER_RADIUS - 0.001, 'Wall clamp failed');

const pRack = { x: RACK_LAYOUT.F1.x, z: RACK_LAYOUT.F1.z };
resolveCircleCollisions(pRack, PLAYER_RADIUS, colliders, FLOOR.halfW, FLOOR.halfD);
assert.ok(!isPositionBlocked(pRack.x, pRack.z, PLAYER_RADIUS - 0.01, colliders, FLOOR.halfW, FLOOR.halfD), 'Rack push-out failed');

const pCheckout = { x: CHECKOUT.x, z: CHECKOUT.z };
resolveCircleCollisions(pCheckout, PLAYER_RADIUS, colliders, FLOOR.halfW, FLOOR.halfD);
assert.ok(!isPositionBlocked(pCheckout.x, pCheckout.z, PLAYER_RADIUS - 0.01, colliders, FLOOR.halfW, FLOOR.halfD), 'Checkout push-out failed');

// 5. Aisles >= 1.8m & robot waypoint clearance >= 0.5m
let minAisle = Infinity;
for (const [rid, r] of Object.entries(RACK_LAYOUT)) {
  const b = colliders.find((c) => c.id === rid);
  let frontGap = FLOOR.halfD - b.z2;
  let backGap = b.z1 + FLOOR.halfD;
  for (const ob of colliders) {
    if (ob.id === rid) continue;
    if (Math.min(b.x2, ob.x2) - Math.max(b.x1, ob.x1) > 0.05) {
      if (ob.z1 >= b.z2) frontGap = Math.min(frontGap, ob.z1 - b.z2);
      if (ob.z2 <= b.z1) backGap = Math.min(backGap, b.z1 - ob.z2);
    }
  }
  minAisle = Math.min(minAisle, frontGap, backGap);
  assert.ok(frontGap >= 1.8 && backGap >= 1.8, `Rack ${rid} aisle too narrow`);
}

let minWpClear = Infinity;
for (const wp of CLEANING_PATROL_WAYPOINTS) {
  for (const ob of colliders) {
    const d = pointToBoxDist(wp.x, wp.z, ob);
    minWpClear = Math.min(minWpClear, d);
    assert.ok(d >= 0.5, `Cleaning waypoint (${wp.x},${wp.z}) too close to ${ob.id}: ${d.toFixed(2)}m`);
  }
}

// 6. All pathfinder routes clear from Entrance & Supply Dock to every rack side
const starts = [ENTRANCE.spawn, SUPPLY_DOCK];
let routeCount = 0;
for (const st of starts) {
  for (const rid of RACK_ORDER) {
    for (const side of ['A', 'B']) {
      const path = computePath(st, getRackApproachPoint(rid, side));
      routeCount++;
      let prev = st;
      for (const wp of path) {
        const steps = Math.max(2, Math.ceil(Math.hypot(wp.x - prev.x, wp.z - prev.z) / 0.35));
        for (let s = 1; s < steps; s++) {
          const px = prev.x + (wp.x - prev.x) * (s / steps);
          const pz = prev.z + (wp.z - prev.z) * (s / steps);
          for (const ob of colliders) {
            assert.ok(pointToBoxDist(px, pz, ob) >= 0.15, `Path hit ${ob.id} on way to ${rid}-${side}`);
          }
        }
        prev = wp;
      }
    }
  }
}

console.log('TIRO MART Connected Systems Verification');
console.log('----------------------------------------');
console.log(`Eye height          : ${EYE_HEIGHT.toFixed(1)} m`);
console.log(`Racks verified      : ${RACK_ORDER.length} / 12`);
console.log(`Shelf rows verified : ${getTotalShelfRows()} / 96`);
console.log(`Products verified   : ${PRODUCTS.length} / 80 (exact match)`);
console.log(`Levels verified     : L1=10, L2=15 (Stocker), L3=20 (Auto-Biller), spawn=10s`);
console.log(`Supply chain        : Cargo=${MAX_PLAYER_SUPPLY}, Quick Pad & Supply Dock clear, 4 queue slots clear`);
console.log(`Minimum rack aisle  : ${minAisle.toFixed(2)} m (>= 1.80 m)`);
console.log(`Min robot clearance : ${minWpClear.toFixed(2)} m (>= 0.50 m)`);
console.log(`Collision tests     : Wall, Rack & Checkout push-out PASSED`);
console.log(`Pathfinder checks   : ALL ${routeCount} routes clear`);
console.log('ALL CHECKS PASSED');
