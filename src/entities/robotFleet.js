import * as THREE from 'three';
import {
  CHECKOUT,
  CLEANING_PATROL_WAYPOINTS,
  ELEVATOR_ZONE,
  RECEIVING_BAY,
  STORAGE_ROOM,
  computePath,
  getRackApproachPoint,
} from '../data/gameConfig.js';
import { CATEGORY_META } from '../data/productCatalog.js';
import { createBubbleSprite } from '../world/textures.js';
import { HUMAN_PERSONAS, buildRealisticHuman } from './humanBuilder.js';

const cyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 14);
const sph = new THREE.SphereGeometry(0.5, 12, 10);
const box = new THREE.BoxGeometry(1, 1, 1);
const ringGeo = new THREE.RingGeometry(0.42, 0.65, 22);

function lerpAngle(a, b, t) {
  const d = ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  return a + d * t;
}

function addPart(parent, geo, mat, x, y, z, sx, sy, sz) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.scale.set(sx, sy, sz);
  m.castShadow = true;
  parent.add(m);
  return m;
}

function buildCompactRobot(accentHex, bodyHex = '#f1f5f9', label = 'BOT', bg = '#0f172a', height = 1.4) {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: bodyHex, roughness: 0.28, metalness: 0.14 });
  const accentMat = new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.30, metalness: 0.24 });
  const visorMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.12 });
  const glowMat = new THREE.MeshBasicMaterial({ color: '#67e8f9' });

  addPart(g, cyl, accentMat, 0, 0.14, 0, 0.78, 0.26, 0.86);
  const torsoH = height * 0.52;
  addPart(g, box, bodyMat, 0, 0.26 + torsoH * 0.5, 0, 0.64, torsoH, 0.52);
  addPart(g, box, accentMat, 0, 0.26 + torsoH * 0.55, 0.27, 0.38, torsoH * 0.38, 0.06);

  const headY = 0.26 + torsoH + 0.22;
  const headPivot = new THREE.Group();
  headPivot.position.set(0, headY, 0);
  g.add(headPivot);
  addPart(headPivot, sph, bodyMat, 0, 0, 0, 0.52, 0.44, 0.48);
  addPart(headPivot, box, visorMat, 0, 0, 0.20, 0.38, 0.18, 0.08);
  addPart(headPivot, sph, glowMat, -0.09, 0.01, 0.25, 0.07, 0.07, 0.03);
  addPart(headPivot, sph, glowMat, 0.09, 0.01, 0.25, 0.07, 0.07, 0.03);

  const armL = addPart(g, cyl, accentMat, -0.40, 0.26 + torsoH * 0.68, 0.12, 0.11, 0.42, 0.11);
  const armR = addPart(g, cyl, accentMat, 0.40, 0.26 + torsoH * 0.68, 0.12, 0.11, 0.42, 0.11);
  armL.rotation.x = -0.5;
  armR.rotation.x = -0.5;

  const bubble = createBubbleSprite(label, bg, '#fde047', '#ffffff');
  bubble.position.set(0, headY + 0.68, 0);
  bubble.scale.set(1.9, 0.46, 1);
  g.add(bubble);

  return { group: g, headPivot, armL, armR, bubble, glowMat };
}

function stepAlongPath(obj, path, speed, dt) {
  if (!path.length) return true;
  const next = path[0];
  const dx = next.x - obj.position.x;
  const dz = next.z - obj.position.z;
  const dist = Math.hypot(dx, dz);
  if (dist <= 0.18) {
    obj.position.x = next.x;
    obj.position.z = next.z;
    path.shift();
    return path.length === 0;
  }
  const step = Math.min(dist, speed * dt);
  obj.position.x += (dx / dist) * step;
  obj.position.z += (dz / dist) * step;
  obj.rotation.y = lerpAngle(obj.rotation.y, Math.atan2(dx, dz), Math.min(1, dt * 7));
  return false;
}

/**
 * Manages all 11 hireable staff & specialized robots (Req 8):
 * human_biller (L3), cleaning_robot (L5), restocking_robot (L8), stock_scanner (L11),
 * cargo_robot (L14), smart_cashier (L17), customer_assistant (L20), inventory_sorter (L23),
 * multifloor_transport (L26), advanced_service (L29), supervisor_robot (L30).
 */
export function createRobotFleet(scene) {
  const staffState = {};
  const units = {};

  // 1. Human Biller (L3) — realistic uniformed cashier behind billing counter
  const billerHuman = buildRealisticHuman(HUMAN_PERSONAS[6], {
    shirt: '#4c1d95',
    apronColor: '#7c3aed',
    expression: 'happy',
  });
  billerHuman.root.position.set(CHECKOUT.billerBotPos.x - 1.05, 0, CHECKOUT.billerBotPos.z - 0.8);
  billerHuman.root.rotation.y = Math.PI / 2;
  billerHuman.root.visible = false;
  const billerBubble = createBubbleSprite('CASHIER', '#5b21b6', '#fde047');
  billerBubble.position.set(0, 2.25, 0);
  billerBubble.scale.set(1.8, 0.44, 1);
  billerHuman.root.add(billerBubble);
  scene.add(billerHuman.root);
  units.human_biller = { group: billerHuman.root, human: billerHuman, bubble: billerBubble, timer: 0 };

  // 2. Cleaning Robot (L5)
  const cleanGrp = new THREE.Group();
  cleanGrp.position.set(CLEANING_PATROL_WAYPOINTS[0].x, 0, CLEANING_PATROL_WAYPOINTS[0].z);
  cleanGrp.visible = false;
  const tealMat = new THREE.MeshStandardMaterial({ color: '#0284c7', roughness: 0.3 });
  addPart(cleanGrp, cyl, tealMat, 0, 0.11, 0, 0.96, 0.18, 1.06);
  addPart(cleanGrp, sph, new THREE.MeshStandardMaterial({ color: '#f0f9ff', roughness: 0.22 }), 0, 0.28, 0, 0.90, 0.48, 0.98);
  const brushL = addPart(cleanGrp, cyl, new THREE.MeshStandardMaterial({ color: '#38bdf8' }), -0.40, 0.04, 0.36, 0.28, 0.05, 0.28);
  const brushR = addPart(cleanGrp, cyl, new THREE.MeshStandardMaterial({ color: '#38bdf8' }), 0.40, 0.04, 0.36, 0.28, 0.05, 0.28);
  const scrubRing = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: '#67e8f9', transparent: true, opacity: 0.7 }));
  scrubRing.rotation.x = -Math.PI / 2;
  scrubRing.position.y = 0.035;
  scrubRing.visible = false;
  cleanGrp.add(scrubRing);
  const cleanBubble = createBubbleSprite('CLEAN BOT', '#0f766e', '#5eead4');
  cleanBubble.position.set(0, 1.15, 0);
  cleanBubble.scale.set(1.75, 0.44, 1);
  cleanGrp.add(cleanBubble);
  scene.add(cleanGrp);
  units.cleaning_robot = { group: cleanGrp, bubble: cleanBubble, wpIdx: 1, path: [], scrubTimer: 0, onClean: null };

  // 3. Restocking Robot (L8) — takes real stock from Storage Room to shelves
  const stockBot = buildCompactRobot('#ea580c', '#fff7ed', 'RESTOCK BOT', '#c2410c', 1.3);
  stockBot.group.position.set(STORAGE_ROOM.dropPoint.x, 0, STORAGE_ROOM.dropPoint.z);
  stockBot.group.visible = false;
  const stockCrateMat = new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.6 });
  const stockCrate = addPart(stockBot.group, box, stockCrateMat, 0, 0.90, 0.50, 0.46, 0.30, 0.34);
  stockCrate.visible = false;
  scene.add(stockBot.group);
  units.restocking_robot = { ...stockBot, crate: stockCrate, crateMat: stockCrateMat, phase: 'idle', path: [], timer: 0, targetRack: null, targetSlot: null };

  // 4. Stock Scanner Robot (L11)
  const scanBot = buildCompactRobot('#eab308', '#f8fafc', 'SCANNER BOT', '#854d0e', 1.25);
  scanBot.group.position.set(CLEANING_PATROL_WAYPOINTS[4].x, 0, CLEANING_PATROL_WAYPOINTS[4].z);
  scanBot.group.visible = false;
  const laserSweep = addPart(scanBot.group, box, new THREE.MeshBasicMaterial({ color: '#22d3ee', transparent: true, opacity: 0.55 }), 0, 0.72, 0.65, 0.9, 0.04, 0.9);
  scene.add(scanBot.group);
  units.stock_scanner = { ...scanBot, laser: laserSweep, wpIdx: 5 };

  // 5. Cargo Robot (L14) — drives outside to Receiving Bay & hauls boxes into Storage Room
  const cargoGrp = new THREE.Group();
  cargoGrp.position.set(STORAGE_ROOM.doorOut.x, 0, STORAGE_ROOM.doorOut.z + 1.4);
  cargoGrp.visible = false;
  const slateMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.4, metalness: 0.35 });
  addPart(cargoGrp, box, slateMat, 0, 0.20, 0, 0.95, 0.24, 1.25);
  addPart(cargoGrp, box, new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.45 }), 0, 0.56, -0.35, 0.85, 0.52, 0.42);
  addPart(cargoGrp, box, new THREE.MeshBasicMaterial({ color: '#38bdf8' }), 0, 0.70, -0.10, 0.52, 0.14, 0.08);
  const cargoBox = addPart(cargoGrp, box, new THREE.MeshStandardMaterial({ color: '#c89b6e', roughness: 0.7 }), 0, 0.56, 0.26, 0.60, 0.48, 0.56);
  cargoBox.visible = false;
  const cargoBubble = createBubbleSprite('CARGO BOT', '#334155', '#fde047');
  cargoBubble.position.set(0, 1.42, 0);
  cargoBubble.scale.set(1.85, 0.46, 1);
  cargoGrp.add(cargoBubble);
  scene.add(cargoGrp);
  units.cargo_robot = { group: cargoGrp, box: cargoBox, bubble: cargoBubble, phase: 'idle', path: [], carrying: null };

  // 6. Smart Cashier Robot (L17)
  const smartBot = buildCompactRobot('#7c3aed', '#f5f3ff', 'SMART CASHIER', '#5b21b6', 1.45);
  smartBot.group.position.set(CHECKOUT.billerBotPos.x - 1.05, 0, CHECKOUT.billerBotPos.z + 1.4);
  smartBot.group.rotation.y = Math.PI / 2;
  smartBot.group.visible = false;
  scene.add(smartBot.group);
  units.smart_cashier = { ...smartBot, timer: 0 };

  // 7. Customer Assistant Robot (L20)
  const assistBot = buildCompactRobot('#0ea5e9', '#f0f9ff', 'ASSISTANT', '#0369a1', 1.42);
  assistBot.group.position.set(-0.5, 0, -6.5);
  assistBot.group.visible = false;
  scene.add(assistBot.group);
  units.customer_assistant = { ...assistBot, path: [], targetCustomerId: null };

  // 8. Inventory Sorting Robot (L23)
  const sortBot = buildCompactRobot('#10b981', '#ecfdf5', 'SORTER BOT', '#047857', 1.32);
  sortBot.group.position.set(-13.3, 0, 10.9);
  sortBot.group.rotation.y = Math.PI / 2;
  sortBot.group.visible = false;
  scene.add(sortBot.group);
  units.inventory_sorter = { ...sortBot };

  // 9. Multi-Floor Transport Robot (L26)
  const mfBot = buildCompactRobot('#06b6d4', '#ecfeff', 'LIFT BOT', '#0e7490', 1.6);
  mfBot.group.position.set(ELEVATOR_ZONE.x, 0, ELEVATOR_ZONE.z - 0.1);
  mfBot.group.visible = false;
  scene.add(mfBot.group);
  units.multifloor_transport = { ...mfBot, earnTimer: 0 };

  // 10. Advanced Service Robot (L29)
  const advBot = buildCompactRobot('#f59e0b', '#fffbeb', 'ELITE BOT', '#b45309', 1.5);
  advBot.group.position.set(-0.5, 0, -1.5);
  advBot.group.visible = false;
  scene.add(advBot.group);
  units.advanced_service = { ...advBot, path: [], timer: 0, task: null };

  // 11. Supervisor Robot (L30)
  const supBot = buildCompactRobot('#1e3a8a', '#fef3c7', 'SUPERVISOR', '#1e3a8a', 1.62);
  const halo = new THREE.Mesh(
    new THREE.TorusGeometry(0.45, 0.04, 8, 24),
    new THREE.MeshBasicMaterial({ color: '#fde047' })
  );
  halo.rotation.x = Math.PI / 2;
  halo.position.y = 1.9;
  supBot.group.add(halo);
  supBot.group.position.set(-0.5, 0, 0.5);
  supBot.group.visible = false;
  scene.add(supBot.group);
  units.supervisor_robot = { ...supBot, halo, wpIdx: 4 };

  const tierOf = (id) => (staffState[id]?.hired ? staffState[id].tier : 0);

  function syncFromState(savedStaff = {}) {
    for (const id of Object.keys(units)) {
      const st = savedStaff[id];
      staffState[id] = st && st.hired ? { hired: true, tier: Math.max(1, Math.min(3, st.tier || 1)) } : { hired: false, tier: 0 };
      units[id].group.visible = staffState[id].hired;
    }
  }

  function speedMultFor(baseTier = 1) {
    const supTier = tierOf('supervisor_robot');
    const supBonus = supTier > 0 ? 1 + 0.1 + supTier * 0.15 : 1.0;
    return (1 + (baseTier - 1) * 0.22) * supBonus;
  }

  return {
    syncFromState,
    getUnitPositions() {
      const out = {};
      for (const [id, u] of Object.entries(units)) {
        out[id] = staffState[id]?.hired ? { x: u.group.position.x, z: u.group.position.z, tier: staffState[id].tier } : null;
      }
      return out;
    },
    getHiredList() {
      return Object.entries(staffState).filter(([, s]) => s.hired).map(([id, s]) => ({ id, tier: s.tier }));
    },
    getAvoidPoints() {
      return Object.entries(units)
        .filter(([id]) => staffState[id]?.hired && id !== 'human_biller' && id !== 'smart_cashier' && id !== 'inventory_sorter')
        .map(([, u]) => ({ x: u.group.position.x, z: u.group.position.z }));
    },
    getTier: tierOf,
    getDeliveryEtaMultiplier() {
      const t = tierOf('inventory_sorter');
      return t > 0 ? Math.max(0.55, 1 - 0.15 - t * 0.08) : 1.0;
    },
    getXpBonusMultiplier() {
      return tierOf('supervisor_robot') > 0 ? 1.2 : 1.0;
    },
    getStorageBonus() {
      return tierOf('inventory_sorter') * 20;
    },
    update(dt, animT, ctx) {
      // 1. Human Biller (L3)
      const hbTier = tierOf('human_biller');
      if (hbTier > 0) {
        const u = units.human_biller;
        const speedBoost = ctx.fasterCheckout ? 0.65 : 1.0;
        const interval = (hbTier === 3 ? 1.0 : hbTier === 2 ? 1.4 : 2.0) * speedBoost;
        if (ctx.queuedCount > 0) {
          u.human.animate(dt, 'cashierScan', animT, 1);
          u.bubble.userData.updateBubble('Scanning…', '#5b21b6', '#4ade80');
          u.timer += dt;
          if (u.timer >= interval) {
            u.timer = 0;
            ctx.onBillNext?.('Human Biller', 0);
          }
        } else {
          u.timer = 0;
          u.human.animate(dt, 'idle', animT, 1);
          u.bubble.userData.updateBubble('CASHIER', '#5b21b6', '#fde047');
        }
      }

      // 6. Smart Cashier Robot (L17)
      const scTier = tierOf('smart_cashier');
      if (scTier > 0) {
        const u = units.smart_cashier;
        const speedBoost = ctx.fasterCheckout ? 0.65 : 1.0;
        const interval = (scTier === 3 ? 0.5 : scTier === 2 ? 0.75 : 1.1) * speedBoost;
        if (ctx.queuedCount > 0) {
          u.headPivot.rotation.y = Math.sin(animT * 5) * 0.28;
          u.armR.rotation.x = -1.2 + Math.sin(animT * 9) * 0.3;
          u.bubble.userData.updateBubble('AUTO-SCAN!', '#5b21b6', '#4ade80');
          u.timer += dt;
          if (u.timer >= interval) {
            u.timer = 0;
            ctx.onBillNext?.('Smart Cashier Bot', 0.05);
          }
        } else {
          u.timer = 0;
          u.armR.rotation.x = -0.5;
          u.bubble.userData.updateBubble('SMART CASHIER', '#5b21b6', '#fde047');
        }
      }

      // 2. Cleaning Robot (L5)
      const clTier = tierOf('cleaning_robot');
      if (clTier > 0) {
        const u = units.cleaning_robot;
        const spd = 2.4 * speedMultFor(clTier);
        if (u.scrubTimer > 0) {
          u.scrubTimer -= dt;
          scrubRing.visible = true;
          scrubRing.scale.setScalar(0.9 + Math.sin(animT * 14) * 0.14);
          brushL.rotation.y += dt * 16;
          brushR.rotation.y -= dt * 16;
          if (u.scrubTimer <= 0) {
            scrubRing.visible = false;
            const cb = u.onClean;
            u.onClean = null;
            u.bubble.userData.updateBubble('CLEAN ✓', '#0f766e', '#5eead4');
            cb?.();
          }
        } else {
          if (u.path.length === 0 && ctx.spills.length > 0) {
            const sp = ctx.spills[0];
            u.path = computePath({ x: u.group.position.x, z: u.group.position.z }, { x: sp.x, z: sp.z });
            u.onClean = () => ctx.onCleanSpill?.(sp.id, 'Cleaning Bot');
            u.bubble.userData.updateBubble('OMW TO SPILL', '#0e7490', '#fde047');
          }
          if (u.path.length > 0) {
            if (stepAlongPath(u.group, u.path, spd * 1.35, dt)) {
              u.scrubTimer = 0.9;
              u.bubble.userData.updateBubble('SCRUBBING…', '#0e7490', '#67e8f9');
            }
          } else {
            const wp = CLEANING_PATROL_WAYPOINTS[u.wpIdx];
            const tmp = [wp];
            if (stepAlongPath(u.group, tmp, spd, dt)) {
              u.wpIdx = (u.wpIdx + 1) % CLEANING_PATROL_WAYPOINTS.length;
            }
          }
          brushL.rotation.y += dt * 10;
          brushR.rotation.y -= dt * 10;
        }
      }

      // 3. Restocking Robot (L8) — uses REAL storageStock!
      const rsTier = tierOf('restocking_robot');
      if (rsTier > 0) {
        const u = units.restocking_robot;
        const spd = 3.0 * speedMultFor(rsTier) * (ctx.fasterRestock ? 1.25 : 1.0);
        if (u.phase === 'loading') {
          u.timer -= dt;
          if (u.timer <= 0 && u.targetRack && u.targetSlot) {
            const avail = ctx.getStorageQty(u.targetSlot.productName);
            if (avail > 0) {
              u.crateMat.color.set(CATEGORY_META[u.targetRack.category]?.color || '#f59e0b');
              u.crate.visible = true;
              u.path = computePath(u.group.position, getRackApproachPoint(u.targetRack.rackId, u.targetSlot.side));
              u.phase = 'to_rack';
              u.bubble.userData.updateBubble(`→ ${u.targetRack.rackId}`, '#c2410c', '#fde047');
            } else {
              u.phase = 'idle';
              u.targetRack = null;
              u.targetSlot = null;
            }
          }
        } else if (u.phase === 'refilling') {
          u.timer -= dt;
          u.armL.rotation.x = -1.5;
          u.armR.rotation.x = -1.5;
          if (u.timer <= 0 && u.targetRack && u.targetSlot) {
            ctx.onRobotRefillSlot?.(u.targetRack.rackId, u.targetSlot.slotKey, u.targetSlot.productName);
            u.crate.visible = false;
            u.armL.rotation.x = -0.5;
            u.armR.rotation.x = -0.5;
            u.bubble.userData.updateBubble('REFILLED!', '#15803d', '#86efac');
            u.phase = 'idle';
            u.targetRack = null;
            u.targetSlot = null;
          }
        } else if (u.path.length > 0) {
          if (stepAlongPath(u.group, u.path, spd, dt)) {
            if (u.phase === 'to_dock') {
              u.phase = 'loading';
              u.timer = 0.5;
              u.bubble.userData.updateBubble('Loading…', '#0e7490', '#67e8f9');
            } else if (u.phase === 'to_rack') {
              u.phase = 'refilling';
              u.timer = 0.7;
              u.bubble.userData.updateBubble('Refilling…', '#c2410c', '#fde047');
            }
          }
        } else {
          const candidate = ctx.findLowestStockedSlot?.();
          if (candidate) {
            u.targetRack = candidate.rack;
            u.targetSlot = candidate.slot;
            const dDock = Math.hypot(u.group.position.x - STORAGE_ROOM.dropPoint.x, u.group.position.z - STORAGE_ROOM.dropPoint.z);
            if (dDock <= 1.6) {
              u.phase = 'loading';
              u.timer = 0.5;
            } else {
              u.phase = 'to_dock';
              u.path = computePath(u.group.position, STORAGE_ROOM.dropPoint);
              u.bubble.userData.updateBubble('To Storage', '#0e7490', '#67e8f9');
            }
          } else {
            u.bubble.userData.updateBubble('RESTOCK IDLE', '#c2410c', '#fde047');
          }
        }
      }

      // 4. Stock Scanner Robot (L11)
      const skTier = tierOf('stock_scanner');
      if (skTier > 0) {
        const u = units.stock_scanner;
        const wp = CLEANING_PATROL_WAYPOINTS[u.wpIdx];
        const tmp = [wp];
        if (stepAlongPath(u.group, tmp, 2.5 * speedMultFor(skTier), dt)) {
          u.wpIdx = (u.wpIdx - 1 + CLEANING_PATROL_WAYPOINTS.length) % CLEANING_PATROL_WAYPOINTS.length;
        }
        u.laser.scale.x = 0.8 + Math.sin(animT * 6) * 0.25;
      }

      // 5. Cargo Robot (L14) — drives outdoors to Receiving Bay & hauls delivered boxes into Storage
      const cgTier = tierOf('cargo_robot');
      if (cgTier > 0) {
        const u = units.cargo_robot;
        const spd = 3.2 * speedMultFor(cgTier);
        if (u.path.length > 0) {
          if (stepAlongPath(u.group, u.path, spd, dt)) {
            if (u.phase === 'to_bay' && u.carrying) {
              u.box.visible = true;
              u.phase = 'to_storage';
              u.path = computePath(u.group.position, STORAGE_ROOM.dropPoint);
              u.bubble.userData.updateBubble('Hauling Box', '#0e7490', '#fde047');
            } else if (u.phase === 'to_storage' && u.carrying) {
              ctx.onCargoDeliverBox?.(u.carrying.boxId);
              u.carrying = null;
              u.box.visible = false;
              u.phase = 'idle';
              u.bubble.userData.updateBubble('STORED!', '#15803d', '#86efac');
            }
          }
        } else if (u.phase === 'idle') {
          const boxItem = ctx.getNextDeliveredBox?.();
          if (boxItem) {
            u.carrying = boxItem;
            u.phase = 'to_bay';
            u.path = computePath(u.group.position, { x: RECEIVING_BAY.x, z: RECEIVING_BAY.z });
            u.bubble.userData.updateBubble('To Receiving', '#b45309', '#fde047');
          }
        }
      }

      // 7. Customer Assistant Robot (L20)
      const caTier = tierOf('customer_assistant');
      if (caTier > 0) {
        const u = units.customer_assistant;
        const spd = 3.1 * speedMultFor(caTier);
        if (u.path.length > 0) {
          if (stepAlongPath(u.group, u.path, spd, dt)) {
            ctx.onGuideCustomer?.(u.targetCustomerId, 'Assistant Bot');
            u.targetCustomerId = null;
          }
        } else {
          const needy = ctx.getNeedyCustomer?.();
          if (needy) {
            u.targetCustomerId = needy.id;
            u.path = computePath(u.group.position, { x: needy.x, z: needy.z });
            u.bubble.userData.updateBubble('Helping!', '#0369a1', '#fde047');
          } else {
            u.headPivot.rotation.y = Math.sin(animT * 2.0) * 0.35;
            u.bubble.userData.updateBubble('ASSISTANT', '#0369a1', '#67e8f9');
          }
        }
      }

      // 8. Inventory Sorting Robot (L23)
      const srTier = tierOf('inventory_sorter');
      if (srTier > 0) {
        const u = units.inventory_sorter;
        u.armL.rotation.x = -0.8 + Math.sin(animT * 4.5) * 0.45;
        u.armR.rotation.x = -0.8 - Math.sin(animT * 4.5) * 0.45;
        u.headPivot.rotation.y = Math.sin(animT * 2.2) * 0.3;
      }

      // 9. Multi-Floor Transport Robot (L26)
      const mfTier = tierOf('multifloor_transport');
      if (mfTier > 0) {
        const u = units.multifloor_transport;
        const topH = ctx.floor2Unlocked ? 9.2 : ctx.floor1Unlocked ? 4.6 : 0;
        u.group.position.y = topH > 0 ? (Math.sin(animT * 0.6) * 0.5 + 0.5) * topH : 0;
        if (topH > 0) {
          u.earnTimer += dt;
          if (u.earnTimer >= 22) {
            u.earnTimer = 0;
            ctx.onMultiFloorEarn?.(35 * mfTier);
          }
        }
      }

      // 10. Advanced Service Robot (L29)
      const avTier = tierOf('advanced_service');
      if (avTier > 0) {
        const u = units.advanced_service;
        u.headPivot.rotation.y = Math.sin(animT * 3.0) * 0.3;
        u.timer += dt;
        if (u.timer >= 6.0) {
          u.timer = 0;
          const needy = ctx.getNeedyCustomer?.();
          if (needy) ctx.onGuideCustomer?.(needy.id, 'Elite Bot');
          else if (ctx.spills.length > 0) ctx.onCleanSpill?.(ctx.spills[0].id, 'Elite Bot');
        }
      }

      // 11. Supervisor Robot (L30)
      const svTier = tierOf('supervisor_robot');
      if (svTier > 0) {
        const u = units.supervisor_robot;
        u.halo.rotation.z += dt * 2.5;
        const wp = CLEANING_PATROL_WAYPOINTS[u.wpIdx];
        const tmp = [wp];
        if (stepAlongPath(u.group, tmp, 2.8, dt)) {
          u.wpIdx = (u.wpIdx + 1) % CLEANING_PATROL_WAYPOINTS.length;
        }
      }
    },
  };
}
