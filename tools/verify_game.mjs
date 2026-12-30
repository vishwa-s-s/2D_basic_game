import assert from 'node:assert/strict';
import {
  CHECKOUT,
  CLEANING_PATROL_WAYPOINTS,
  CUSTOMER_SPAWN_INTERVAL,
  ENTRANCE,
  EYE_HEIGHT,
  FLOOR,
  PLAYER_RADIUS,
  PLAYER_START,
  QUICK_SUPPLY_PAD,
  RACK_LAYOUT,
  RECEIVING_BAY,
  STORAGE_ROOM,
  SUPPLY_DOCK,
  WORLD_BOUNDS,
  computePath,
  getRackApproachPoint,
  getStaticColliders,
} from '../src/data/gameConfig.js';
import { PRODUCTS, RACK_ORDER, getProductsForLevel, getTotalShelfRows } from '../src/data/productCatalog.js';
import { LEVEL_PLAN, RACK_UNLOCKS, STAFF_ROSTER, STORE_UPGRADES } from '../src/data/progressionData.js';
import { isPositionBlocked, resolveCircleCollisions } from '../src/physics/collision.js';
import { isStoreOpenNow, validateWholesaleOrder } from '../src/systems/economy.js';
import {
  BACKUP_KEY,
  SAVE_KEY,
  clearSavedState,
  createDefaultSaveState,
  loadState,
  saveState,
} from '../src/systems/saveManager.js';

function pointToBoxDist(px, pz, b) {
  const dx = Math.max(b.x1 - px, 0, px - b.x2);
  const dz = Math.max(b.z1 - pz, 0, pz - b.z2);
  return Math.hypot(dx, dz);
}

// 1. Core invariants & 30-level unlock plan
assert.equal(EYE_HEIGHT, 1.4, 'Robot eye height must be 1.4m');
assert.equal(CUSTOMER_SPAWN_INTERVAL, 10, 'Spawn interval must be 10s');
assert.equal(LEVEL_PLAN.length, 30, 'Must have 30 levels');
for (let i = 1; i < LEVEL_PLAN.length; i++) {
  assert.ok(LEVEL_PLAN[i].xpRequired > LEVEL_PLAN[i - 1].xpRequired, `XP curve must strictly rise at L${i + 1}`);
}

const expectedStaffLevels = [
  ['human_biller', 3],
  ['cleaning_robot', 5],
  ['restocking_robot', 8],
  ['stock_scanner', 11],
  ['cargo_robot', 14],
  ['smart_cashier', 17],
  ['customer_assistant', 20],
  ['inventory_sorter', 23],
  ['multifloor_transport', 26],
  ['advanced_service', 29],
  ['supervisor_robot', 30],
];
assert.equal(STAFF_ROSTER.length, 11, 'Must have 11 hireable staff/robots');
for (const [id, lv] of expectedStaffLevels) {
  const def = STAFF_ROSTER.find((s) => s.id === id);
  assert.ok(def && def.minLevel === lv, `Staff ${id} must unlock at L${lv}`);
}

// 2. Exact 12 racks, 96 rows, 80 unique products & Level 1 starter 6
assert.equal(RACK_ORDER.length, 12, 'Must have 12 racks');
assert.equal(PRODUCTS.length, 80, 'Must have 80 unique products');
assert.equal(getTotalShelfRows(), 96, 'Must have 96 shelf rows');

const seen = new Set();
for (const p of PRODUCTS) {
  assert.ok(!seen.has(p.name), `Duplicate product: ${p.name}`);
  seen.add(p.name);
  assert.ok(p.unlockLevel >= 1 && p.unlockLevel <= 30, `Invalid unlockLevel for ${p.name}`);
  assert.ok(p.wholesaleCost > 0 && p.wholesaleCost < p.price, `Invalid wholesaleCost for ${p.name}`);
  assert.ok(p.unlockLevel >= RACK_UNLOCKS[p.rack].minLevel, `${p.name} unlocks before rack ${p.rack}`);
}
const l1Products = getProductsForLevel(1).map((p) => p.name).sort();
assert.deepEqual(
  l1Products,
  ['Biscuits', 'Mineral water', 'Rice', 'Salt', 'Sugar', 'Wheat flour'],
  'Level 1 must unlock strictly the 6 starter products'
);
assert.ok(STORE_UPGRADES.length >= 16, 'Must include progressive upgrades across 30 levels');

// 3. Static colliders, walls, doorways & spawn clearance
const colliders = getStaticColliders();
assert.ok(!isPositionBlocked(PLAYER_START.x, PLAYER_START.z, PLAYER_RADIUS, colliders, WORLD_BOUNDS), 'PLAYER_START must be clear');
assert.ok(!isPositionBlocked(QUICK_SUPPLY_PAD.x, QUICK_SUPPLY_PAD.z, PLAYER_RADIUS, colliders, WORLD_BOUNDS), 'QUICK_SUPPLY_PAD must be clear');
assert.ok(!isPositionBlocked(SUPPLY_DOCK.x, SUPPLY_DOCK.z, PLAYER_RADIUS, colliders, WORLD_BOUNDS), 'SUPPLY_DOCK must be clear');
assert.ok(!isPositionBlocked(RECEIVING_BAY.x, RECEIVING_BAY.z, PLAYER_RADIUS, colliders, WORLD_BOUNDS), 'RECEIVING_BAY must be clear');
// Open entrance doorway & open storage doorway must be walkable!
assert.ok(!isPositionBlocked(ENTRANCE.centerX, -13.2, PLAYER_RADIUS, colliders, WORLD_BOUNDS), 'Entrance doorway must be walkable');
assert.ok(!isPositionBlocked(-9.8, STORAGE_ROOM.doorZ, PLAYER_RADIUS, colliders, WORLD_BOUNDS), 'Storage doorway must be walkable');
// Closed wall sections must block clipping
assert.ok(isPositionBlocked(-10.0, -13.2, PLAYER_RADIUS, colliders, WORLD_BOUNDS), 'Front wall must block clipping');
assert.ok(isPositionBlocked(15.2, 0.0, PLAYER_RADIUS, colliders, WORLD_BOUNDS), 'Right wall must block clipping');

for (let qi = 0; qi < CHECKOUT.queueSlots.length; qi++) {
  const qs = CHECKOUT.queueSlots[qi];
  assert.ok(!isPositionBlocked(qs.x, qs.z, PLAYER_RADIUS, colliders, WORLD_BOUNDS), `Queue slot ${qi} must be unobstructed`);
}

// Push-out tests
const pRack = { x: RACK_LAYOUT.F1.x, z: RACK_LAYOUT.F1.z };
resolveCircleCollisions(pRack, PLAYER_RADIUS, colliders, WORLD_BOUNDS);
assert.ok(!isPositionBlocked(pRack.x, pRack.z, PLAYER_RADIUS - 0.01, colliders, WORLD_BOUNDS), 'Rack push-out failed');

const pCheckout = { x: CHECKOUT.x, z: CHECKOUT.z };
resolveCircleCollisions(pCheckout, PLAYER_RADIUS, colliders, WORLD_BOUNDS);
assert.ok(!isPositionBlocked(pCheckout.x, pCheckout.z, PLAYER_RADIUS - 0.01, colliders, WORLD_BOUNDS), 'Checkout push-out failed');

// 4. Pathfinder routes from Outdoor Receiving Bay, Entrance, and Storage Room to every rack side
const starts = [ENTRANCE.outdoorSpawn, RECEIVING_BAY, STORAGE_ROOM.dropPoint];
let routeCount = 0;
for (const st of starts) {
  for (const rid of RACK_ORDER) {
    for (const side of ['A', 'B']) {
      const goal = getRackApproachPoint(rid, side);
      const path = computePath(st, goal);
      routeCount++;
      let prev = st;
      for (const wp of path) {
        const steps = Math.max(2, Math.ceil(Math.hypot(wp.x - prev.x, wp.z - prev.z) / 0.35));
        for (let s = 1; s < steps; s++) {
          const px = prev.x + (wp.x - prev.x) * (s / steps);
          const pz = prev.z + (wp.z - prev.z) * (s / steps);
          for (const ob of colliders) {
            assert.ok(pointToBoxDist(px, pz, ob) >= 0.1, `Path hit ${ob.id} from (${st.x},${st.z}) to ${rid}-${side} at (${px.toFixed(1)},${pz.toFixed(1)})`);
          }
        }
        prev = wp;
      }
    }
  }
}

// Also verify cleaning patrol waypoints stay clear
let minWpClear = Infinity;
for (const wp of CLEANING_PATROL_WAYPOINTS) {
  for (const ob of colliders) {
    const d = pointToBoxDist(wp.x, wp.z, ob);
    minWpClear = Math.min(minWpClear, d);
    assert.ok(d >= 0.5, `Cleaning waypoint (${wp.x},${wp.z}) too close to ${ob.id}: ${d.toFixed(2)}m`);
  }
}

// 5. Wholesale economy & operating hours checks
const prodMap = new Map(PRODUCTS.map((p) => [p.name, p]));
const badLocked = validateWholesaleOrder({
  cartItems: [{ productName: 'Dragon fruit', qty: 2 }],
  money: 5000, level: 1, storageCapacity: 40, usedStorage: 0, pendingUnits: 0, productsByName: prodMap,
});
assert.equal(badLocked.valid, false, 'Locked product order must fail');

const badMoney = validateWholesaleOrder({
  cartItems: [{ productName: 'Rice', qty: 4 }],
  money: 100, level: 1, storageCapacity: 40, usedStorage: 0, pendingUnits: 0, productsByName: prodMap,
});
assert.equal(badMoney.valid, false, 'Insufficient money order must fail');

const badCap = validateWholesaleOrder({
  cartItems: [{ productName: 'Rice', qty: 10 }],
  money: 99999, level: 1, storageCapacity: 40, usedStorage: 35, pendingUnits: 0, productsByName: prodMap,
});
assert.equal(badCap.valid, false, 'Storage overflow order must fail');

const goodOrd = validateWholesaleOrder({
  cartItems: [{ productName: 'Rice', qty: 2 }, { productName: 'Salt', qty: 4 }],
  money: 1000, level: 1, storageCapacity: 40, usedStorage: 10, pendingUnits: 0, productsByName: prodMap,
});
assert.equal(goodOrd.valid, true, 'Valid starter order must succeed');
assert.equal(goodOrd.totalUnits, 6);

assert.equal(isStoreOpenNow({ manualOverride: 'auto', openHour: 8, closeHour: 22, currentHour: 7.5 }), false);
assert.equal(isStoreOpenNow({ manualOverride: 'auto', openHour: 8, closeHour: 22, currentHour: 12 }), true);
assert.equal(isStoreOpenNow({ manualOverride: 'closed', openHour: 8, closeHour: 22, currentHour: 12 }), false);
assert.equal(isStoreOpenNow({ manualOverride: 'open', openHour: 8, closeHour: 22, currentHour: 2 }), true);

// 6. Save/Resume, 3 Consecutive Reloads, Backup Recovery & Explicit Clear
const mem = new Map();
const mockLS = {
  getItem: (k) => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => mem.set(k, String(v)),
  removeItem: (k) => mem.delete(k),
};
const hiState = createDefaultSaveState();
hiState.level = 12;
hiState.xp = 3100;
hiState.money = 4250;
hiState.storeSettings.storeName = 'VISHWA MART';
hiState.unlockedRacks.push('V1', 'F1', 'K2', 'V2');
hiState.staff.human_biller = { hired: true, tier: 2 };
hiState.staff.cleaning_robot = { hired: true, tier: 1 };
hiState.orders.push({ id: 7, status: 'in_transit', items: [{ productName: 'Rice', qty: 4, unitCost: 121 }], totalCost: 484, totalUnits: 4, remainingSec: 9, etaSec: 20, createdAt: Date.now(), boxIds: [] });

saveState(hiState, { localStorage: mockLS });
hiState.money = 4390;
saveState(hiState, { localStorage: mockLS }); // Promotes 4250 valid save into BACKUP_KEY!

for (let r = 0; r < 3; r++) {
  const loaded = loadState({ localStorage: mockLS });
  assert.equal(loaded.found, true, `Reload ${r + 1} must find save`);
  assert.equal(loaded.state.level, 12);
  assert.equal(loaded.state.money, 4390);
  assert.equal(loaded.state.storeSettings.storeName, 'VISHWA MART');
  assert.equal(loaded.state.staff.human_biller.tier, 2);
  assert.equal(loaded.state.orders[0].status, 'in_transit');
}

// Corrupt primary -> must recover seamlessly from backup!
mockLS.setItem(SAVE_KEY, '{corrupted_json');
const recovered = loadState({ localStorage: mockLS });
assert.equal(recovered.found, true);
assert.equal(recovered.recoveredFromBackup, true, 'Must recover from checksummed backup');
assert.equal(recovered.state.level, 12);
assert.equal(recovered.state.money, 4250);
assert.ok(mockLS.getItem(BACKUP_KEY));

clearSavedState({ localStorage: mockLS });
assert.equal(loadState({ localStorage: mockLS }).found, false, 'Cleared save must return fresh install');

console.log('TIRO MART v2.0 Complete Systems Verification');
console.log('--------------------------------------------');
console.log(`Eye height          : ${EYE_HEIGHT.toFixed(1)} m`);
console.log(`Levels / Staff      : ${LEVEL_PLAN.length} levels, ${STAFF_ROSTER.length} hireable roles, ${STORE_UPGRADES.length} upgrades`);
console.log(`Racks / Rows / SKUs : ${RACK_ORDER.length} racks / ${getTotalShelfRows()} rows / ${PRODUCTS.length} unique SKUs (L1=6)`);
console.log(`Min robot clearance : ${minWpClear.toFixed(2)} m (>= 0.50 m)`);
console.log(`Doorway & Collisions: Outdoor Entrance, Storage Doorway, Wall/Rack/Checkout PASSED`);
console.log(`Pathfinder checks   : ALL ${routeCount} outdoor/storage/rack routes clear`);
console.log(`Wholesale validator : Locked/Funds/Capacity/Valid checks PASSED`);
console.log(`Atomic Save/Resume  : 3 reloads + corrupt primary backup recovery + reset PASSED`);
console.log('ALL CHECKS PASSED');
